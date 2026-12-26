// Kameralar devoridagi bitta oyna: faqat jonli tasvir. Bosilsa, katta ekranda ochiladi (watch-view.tsx)
import { useEffect, useRef, useState } from "react";
import { Loader2, Maximize2, Move, Pencil, ScanFace, VideoOff } from "lucide-react";
import { openLink, openPeer, type Peer } from "./link";
import type { Kamera } from "./kuzatuv-types";

const ULANISH_MS = 20_000, QAYTA_MS = 5_000;
const YOPIQ = "Face ID kamerasi yopiq";
const XATO: Record<string, string> = { parol: "Kamera paroli noto'g'ri", kodek: "Video turi H.264 emas", ulanmadi: "Kamera javob bermayapti" };

export function KameraOyna({ maktab, kamera, och, nomla }: { maktab: number; kamera: Kamera; och: () => void; nomla?: () => void }) {
  const video = useRef<HTMLVideoElement>(null);
  const [jonli, setJonli] = useState(false);
  const [xato, setXato] = useState("");
  const [urinish, setUrinish] = useState(0);
  const { id, ulangan } = kamera, yuz = !!kamera.faceid;

  useEffect(() => {
    if (!ulangan) return;
    let peer: Peer | null = null, yopiq = false;
    let sekin: ReturnType<typeof setTimeout>, qayta: ReturnType<typeof setTimeout>;
    setJonli(false); setXato("");
    const tugat = () => { clearTimeout(sekin); peer?.close(); peer = null; setJonli(false); };
    const link = openLink(() => ({ t: "kor", maktab_id: maktab, kiosk: id }), (m) => {
      if (m.t === "ulandi") {
        yopiq = yuz && !m.kamera;
        if (yopiq) setXato(YOPIQ);
        const p = peer = openPeer(m.ice, (x) => link.send(x));
        p.pc.ontrack = (e) => { if (e.track.kind === "video" && video.current) video.current.srcObject = new MediaStream([e.track]); };
        const otmadi = () => { setXato("Tarmoq jonli tasvirni o'tkazmayapti"); setJonli(false); };
        sekin = setTimeout(otmadi, ULANISH_MS);
        p.pc.onconnectionstatechange = () => {
          if (p.pc.connectionState === "connected") { clearTimeout(sekin); setXato(yopiq ? YOPIQ : ""); setJonli(true); }
          if (p.pc.connectionState === "failed") otmadi();
        };
      }
      if (m.t === "signal") peer?.receive(m.data);
      if (m.t === "holat") { yopiq = yuz && !m.kamera; if (!m.kamera && !yuz) clearTimeout(sekin); setXato(m.kamera ? "" : yuz ? YOPIQ : XATO[m.sabab ?? ""] ?? XATO["ulanmadi"]!); }
      if (m.t === "xato") { setXato(m.matn); tugat(); }
    }, () => { // server sababini aytib yopgan bo'lsa (xato), o'zi qayta ulanmaydi
      tugat();
      setXato((x) => { if (!x) qayta = setTimeout(() => setUrinish((n) => n + 1), QAYTA_MS); return x; });
    });
    return () => { clearTimeout(qayta); link.close(); tugat(); };
  }, [maktab, id, ulangan, urinish, yuz]);

  const korinadi = jonli && !xato;
  return (
    <article className="min-w-0 overflow-hidden rounded-xl border bg-card sm:rounded-2xl">
      <button type="button" onClick={och} disabled={!ulangan} aria-label={`${kamera.nom}: katta ekranda ochish`} className="group relative grid aspect-video w-full place-items-center overflow-hidden bg-black text-white">
        <video ref={video} autoPlay playsInline muted className={`h-full w-full object-contain ${korinadi ? "" : "invisible absolute"}`} />
        {!korinadi && (
          <span className="grid justify-items-center gap-1.5 px-2 text-center text-xs leading-tight sm:text-sm">
            {xato || !ulangan ? <VideoOff className="h-6 w-6 opacity-70" /> : <Loader2 className="h-6 w-6 animate-spin opacity-70" />}
            {!ulangan ? "Ulanmagan" : xato}
          </span>
        )}
        {korinadi && <Maximize2 aria-hidden className="absolute bottom-1.5 right-1.5 h-7 w-7 rounded-lg bg-black/50 p-1.5" />}
      </button>
      <div className="flex min-h-11 items-center gap-1.5 pl-2.5 sm:pl-4">
        {yuz && <ScanFace aria-label="Face ID" className="h-4 w-4 shrink-0 text-primary" />}
        <h2 className="line-clamp-2 min-w-0 flex-1 break-words text-sm font-semibold leading-tight sm:text-base">{kamera.nom}</h2>
        {kamera.ptz && <Move aria-label="Buriladigan kamera" className="h-3.5 w-3.5 shrink-0 text-muted-foreground" />}
        {nomla ? <button type="button" onClick={nomla} aria-label={`${kamera.nom}: nomini o'zgartirish`} className="grid h-11 w-10 shrink-0 place-items-center text-muted-foreground hover:text-primary"><Pencil className="h-4 w-4" /></button> : <span className="w-2" />}
      </div>
    </article>
  );
}
