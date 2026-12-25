// Hujjatlarni ochish oynasi: kamera orqali yuz tekshiriladi (bosh adminda parol). Surat saqlanmaydi, faqat yuz izi solishtiriladi.
import { useEffect, useRef, useState } from "react";
import { Loader2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { api, detectFace, distance, loadFaceApi } from "@/lib/face";
import { ochqichSaqla, type Ochqich } from "./ochqich";

const MUDDAT_MS = 25_000, ORALIQ_MS = 250;
const HARAKAT = 0.14; // kadrlar orasidagi farq: jonli odam boshini burganda oshadi

const ochish = async (body: object) => ochqichSaqla(await api<Ochqich>("/varaqa/ochish", { method: "POST", body: JSON.stringify(body) }));

/** Bir-biridan eng uzoq ikki kadr va oxirgisi. Farq yetarli bo'lmasa null */
function tanla(ds: Float32Array[]): number[][] | null {
  let eng = 0, juft: [number, number] = [0, 0];
  ds.forEach((a, i) => ds.slice(i + 1).forEach((b, j) => { const d = distance(a, b); if (d > eng) { eng = d; juft = [i, i + 1 + j]; } }));
  if (ds.length < 4 || eng < HARAKAT) return null;
  return [...new Set([0, 1, ...juft])].map((i) => Array.from(ds[i]!));
}

function Kamera({ tayyor }: { tayyor: () => void }) {
  const video = useRef<HTMLVideoElement>(null);
  const tayyorRef = useRef(tayyor);
  tayyorRef.current = tayyor;
  const [urinish, setUrinish] = useState(0);
  const [holat, setHolat] = useState("");
  const [xato, setXato] = useState("");

  useEffect(() => {
    let toxta = false, oqim: MediaStream | null = null;
    const kut = (ms: number) => new Promise((r) => setTimeout(r, ms));
    setXato(""); setHolat("Kamera ochilmoqda…");
    void (async () => {
      try {
        oqim = await navigator.mediaDevices.getUserMedia({ video: { facingMode: "user", width: 640, height: 480 } });
        const v = video.current;
        if (!v || toxta) { oqim.getTracks().forEach((t) => t.stop()); return; }
        v.srcObject = oqim;
        await v.play();
        setHolat("Yuklanmoqda…");
        const faceapi = await loadFaceApi();
        const kadrlar: Float32Array[] = [];
        setHolat("Yuzingizni doiraga keltiring");
        for (const oxiri = Date.now() + MUDDAT_MS; !toxta && Date.now() < oxiri; await kut(ORALIQ_MS)) {
          const f = await detectFace(faceapi, v);
          if (toxta) return;
          if (!f) continue;
          kadrlar.push(f.descriptor);
          setHolat("Boshingizni sekin chapga va o'ngga buring");
          const t = tanla(kadrlar.slice(-12));
          if (!t) continue;
          setHolat("Tekshirilmoqda…");
          await ochish({ kadrlar: t });
          if (!toxta) tayyorRef.current();
          return;
        }
        if (!toxta) setXato(kadrlar.length ? "Harakat sezilmadi. Boshingizni sekin buring" : "Yuz ko'rinmadi. Yorug'roq joyda urinib ko'ring");
      } catch (e) {
        if (toxta) return;
        const { name, message } = e as Error & { status?: number };
        setXato(name === "NotAllowedError" ? "Kameraga ruxsat yo'q. Brauzer sozlamalarida ruxsat bering" : name === "NotFoundError" ? "Bu qurilmada kamera yo'q. Telefondan oching"
          : (e as { status?: number }).status ? message : "Kamera ochilmadi. Qayta urinib ko'ring");
      }
    })();
    return () => { toxta = true; oqim?.getTracks().forEach((t) => t.stop()); };
  }, [urinish]);

  return (
    <>
      <div className={`relative mx-auto aspect-square w-full max-w-64 overflow-hidden rounded-full border-4 border-primary/60 bg-black ${xato ? "hidden" : ""}`}>
        <video ref={video} muted playsInline className="h-full w-full -scale-x-100 object-cover" />
      </div>
      {xato
        ? <><p role="alert" className="text-center font-medium text-destructive">{xato}</p><Button className="h-11" onClick={() => setUrinish((u) => u + 1)}>Qayta urinish</Button></>
        : <p role="status" className="min-h-6 text-center font-medium">{holat}</p>}
    </>
  );
}

function Parol({ tayyor }: { tayyor: () => void }) {
  const [parol, setParol] = useState("");
  const [xato, setXato] = useState("");
  const [band, setBand] = useState(false);
  return (
    <form className="space-y-3" onSubmit={async (e) => {
      e.preventDefault(); setBand(true); setXato("");
      try { await ochish({ parol }); tayyor(); } catch (x) { setXato((x as Error).message); setBand(false); }
    }}>
      <Input type="password" autoComplete="current-password" autoFocus required value={parol} onChange={(e) => setParol(e.target.value)} aria-label="Admin paroli" placeholder="Admin paroli" className="h-11" />
      {xato && <p role="alert" className="text-sm font-medium text-destructive">{xato}</p>}
      <Button className="h-11 w-full" disabled={band || !parol}>{band && <Loader2 className="h-4 w-4 animate-spin" />}Ochish</Button>
    </form>
  );
}

export function YuzOynasi({ usul, izoh, tayyor, yop }: { usul: "yuz" | "parol"; izoh: string; tayyor: () => void; yop: () => void }) {
  return (
    <Dialog open onOpenChange={(o) => !o && yop()}>
      <DialogContent className="flex max-h-[92dvh] max-w-sm flex-col gap-4 overflow-y-auto p-5">
        <DialogHeader className="pr-6 text-left">
          <DialogTitle>{usul === "yuz" ? "Face ID" : "Parolni tasdiqlang"}</DialogTitle>
          <DialogDescription>{izoh}</DialogDescription>
        </DialogHeader>
        {usul === "yuz" ? <Kamera tayyor={tayyor} /> : <Parol tayyor={tayyor} />}
      </DialogContent>
    </Dialog>
  );
}
