// Sinf guruhlariga qiziqtiradigan tayyor xabar yuborish: turini tanlash, guruhda qanday ko'rinishi va yuborish.
import { useState, type ReactNode } from "react";
import { useMutation, useQuery } from "@tanstack/react-query";
import { CheckCircle2, Loader2, Send } from "lucide-react";
import { bolimRasmi } from "@/components/bolim-sarlavha";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { toast } from "@/hooks/use-toast";
import { API_BASE, api } from "@/lib/face";
import { tasdiqla } from "@/lib/tasdiq";

type Tur = "kundalik" | "qoldirgan" | "bellashuv" | "savol" | "tanga" | "sertifikat" | "oquvchi" | "ustoz";
interface Guruhlar { sinflar: { id: string; nom: string; maktab: string; guruh: number; kundalik: boolean }[]; ustozlar: number }
export interface Namuna { sinf?: string; matn?: string; fayl?: Tur; rasm?: string | null; savol?: { matn: string; variantlar: string[]; togri: number } }

const KUNDALIK: Tur[] = ["kundalik", "qoldirgan"];
const TURLAR: { tur: Tur; nom: string; rasm: string }[] = [
  { tur: "kundalik", nom: "Ballar tahlili", rasm: "emaktab" },
  { tur: "qoldirgan", nom: "Nechta dars qoldirdingiz?", rasm: "video" },
  { tur: "bellashuv", nom: "Sinflar bellashuvi", rasm: "olimpiada" },
  { tur: "savol", nom: "Kun savoli", rasm: "oyinlar" },
  { tur: "tanga", nom: "Tanga ishlang, Pro oling", rasm: "tanga" },
  { tur: "sertifikat", nom: "Sertifikat oling", rasm: "sertifikat" },
  { tur: "oquvchi", nom: "Taklif videosi", rasm: "video" },
  { tur: "ustoz", nom: "Ustozlarga video", rasm: "xodim" },
];

/** Telegram matnidagi <b> va <blockquote> ni ko'rsatadi, boshqa hech narsa HTML sifatida o'qilmaydi */
function TgMatn({ matn }: { matn: string }) {
  const och = (x: string) => x.replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&quot;/g, '"').replace(/&amp;/g, "&");
  const qalin = (x: string): ReactNode[] => x.split(/<b>([\s\S]*?)<\/b>/).map((q, i) => (i % 2 ? <b key={i}>{och(q)}</b> : och(q)));
  return (
    <div className="whitespace-pre-wrap break-words text-sm leading-relaxed">
      {matn.split(/<blockquote>([\s\S]*?)<\/blockquote>/).map((q, i) => (i % 2
        ? <div key={i} className="rounded-md border-l-[3px] border-primary bg-primary/10 px-2.5 py-1.5">{qalin(q)}</div>
        : <span key={i}>{qalin(i ? q.replace(/^\n/, "") : q)}</span>))}
    </div>
  );
}

export function Korinish({ n }: { n: Namuna }) {
  const fayl = n.fayl && `${API_BASE}/announcements/tayyor/fayl/${n.fayl}`;
  return (
    <div className="space-y-2.5 rounded-2xl rounded-bl-md border bg-muted/50 p-3">
      {fayl && (n.fayl === "tanga" || n.fayl === "kundalik" ? <img src={fayl} alt={n.fayl === "tanga" ? "Tanga ishlang, Pro oling" : "Ballar tahlili"} width={1080} height={1350} className="mx-auto h-auto max-h-96 w-auto max-w-full rounded-lg" />
        : n.fayl === "sertifikat"
        ? <img src={fayl} alt="Sertifikat namunasi" width={1400} height={991} className="h-auto w-full rounded-lg" />
        : <video key={fayl} src={fayl} controls playsInline preload="metadata" className={`mx-auto max-h-72 ${n.fayl === "qoldirgan" ? "aspect-[9/16]" : "aspect-[4/5]"} rounded-lg bg-black`} />)}
      {n.rasm && <img src={n.rasm} alt="Sinflar reytingi" className="h-auto w-full rounded-lg" />}
      {n.matn && <TgMatn matn={n.matn} />}
      {n.savol && (
        <>
          <p className="whitespace-pre-wrap text-sm font-semibold">{`🧠 Kun savoli, ${n.sinf}\n\n${n.savol.matn}`}</p>
          <ul className="space-y-1.5">
            {n.savol.variantlar.map((v, i) => (
              <li key={i} className="flex items-center gap-2 text-sm">
                {i === n.savol!.togri ? <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-500" aria-label="To'g'ri javob" /> : <span className="h-4 w-4 shrink-0 rounded-full border-2 border-muted-foreground/40" />}
                {v}
              </li>
            ))}
          </ul>
          <p className="text-xs text-muted-foreground">To'g'ri javob faqat sizga ko'rinyapti, o'quvchilar javob bergandan keyin biladi.</p>
        </>
      )}
    </div>
  );
}

export function TayyorXabar() {
  const [ochiq, setOchiq] = useState(false);
  const [tur, setTur] = useState<Tur>("bellashuv");
  const [sinf, setSinf] = useState("all");
  const { data: g, isError, refetch } = useQuery<Guruhlar>({ queryKey: ["tayyor-guruhlar"], queryFn: () => api("/announcements/tayyor"), enabled: ochiq });
  const q = `tur=${tur}${sinf !== "all" && tur !== "ustoz" ? `&sinf=${sinf}` : ""}`;
  const bor = !!g && g.sinflar.length + g.ustozlar > 0;
  const namuna = useQuery<Namuna>({ queryKey: ["tayyor-namuna", q], queryFn: () => api(`/announcements/tayyor/namuna?${q}`), enabled: ochiq && bor });
  const turlar = TURLAR.filter((t) => (t.tur === "ustoz" ? !!g?.ustozlar : KUNDALIK.includes(t.tur) ? g?.sinflar.some((s) => s.kundalik) : !!g?.sinflar.length));
  const sinflar = (g?.sinflar ?? []).filter((s) => s.kundalik || !KUNDALIK.includes(tur));
  const kopMaktab = new Set(sinflar.map((s) => s.maktab)).size > 1;
  const tanlangan = sinflar.find((s) => s.id === sinf);
  const soni = !g ? 0 : tur === "ustoz" ? g.ustozlar : tanlangan ? tanlangan.guruh : sinflar.reduce((a, s) => a + s.guruh, 0);
  const kimga = tur === "ustoz" ? `Ustozlar guruhlari: ${soni} ta` : tanlangan ? `${tanlangan.nom} sinf guruhi${kopMaktab ? `, ${tanlangan.maktab}` : ""}`
    : `${kopMaktab ? "Barcha maktablarning sinf guruhlari" : "Sinf guruhlari"}: ${soni} ta`;

  const yubor = useMutation({
    mutationFn: () => api<{ ketdi: number; jami: number; ketmadi: string[] }>("/announcements/tayyor", { method: "POST", body: JSON.stringify({ tur, sinf: sinf === "all" ? undefined : sinf }) }),
    onSuccess: (r) => {
      toast({ title: `✅ ${r.ketdi} ta guruhga yuborildi`, description: r.ketmadi.length ? `Yetib bormadi: ${r.ketmadi.join(", ")}. Bot shu guruhda turganini tekshiring.` : undefined });
      setOchiq(false);
    },
    onError: (e: Error) => toast({ variant: "destructive", title: "Yuborilmadi", description: e.message }),
  });

  return (
    <Dialog open={ochiq} onOpenChange={setOchiq}>
      <DialogTrigger asChild><Button variant="outline"><Send className="mr-2 h-4 w-4" />Tayyor xabar</Button></DialogTrigger>
      <DialogContent className="flex max-h-[92dvh] max-w-md flex-col gap-3 p-4 sm:p-6">
        <DialogHeader className="pr-6 text-left">
          <DialogTitle>Sinf guruhlariga tayyor xabar</DialogTitle>
          <DialogDescription>Platformaga qiziqtiradigan xabar. Bot guruhga yozadi.</DialogDescription>
        </DialogHeader>
        {isError ? <div className="space-y-3 py-6 text-center text-sm">Guruhlar yuklanmadi.<br /><Button variant="outline" onClick={() => void refetch()}>Qayta urinish</Button></div>
          : !g ? <Loader2 className="mx-auto my-10 h-7 w-7 animate-spin text-primary" />
          : !bor ? <p className="py-6 text-center text-sm text-muted-foreground">Botga ulangan sinf guruhi hali yo'q. Avval botni sinf guruhiga qo'shib, sinfga ulang.</p>
          : (
            <>
              <div className="-mr-2 min-h-0 flex-1 space-y-3 overflow-y-auto pr-2">
                <div role="radiogroup" aria-label="Xabar turi" className="grid grid-cols-2 gap-2">
                  {turlar.map((t) => (
                    <button key={t.tur} type="button" role="radio" aria-checked={tur === t.tur} onClick={() => { setTur(t.tur); if (KUNDALIK.includes(t.tur) && !g.sinflar.find((s) => s.id === sinf)?.kundalik) setSinf("all"); }}
                      className={`flex min-h-12 items-center gap-2 rounded-xl border px-2.5 py-1.5 text-left text-sm font-medium leading-tight transition-colors ${tur === t.tur ? "border-primary bg-primary/10" : "hover:bg-muted"}`}>
                      <img src={bolimRasmi(t.rasm)} alt="" width={28} height={28} className="h-7 w-7 shrink-0 object-contain" />{t.nom}
                    </button>
                  ))}
                </div>
                {tur !== "ustoz" && sinflar.length > 1 && (
                  <Select value={sinf} onValueChange={setSinf}>
                    <SelectTrigger aria-label="Kimga"><SelectValue /></SelectTrigger>
                    <SelectContent className="max-h-72">
                      <SelectItem value="all">Hamma sinflar</SelectItem>
                      {sinflar.map((s) => <SelectItem key={s.id} value={s.id}>{s.nom}{kopMaktab ? `, ${s.maktab}` : ""}</SelectItem>)}
                    </SelectContent>
                  </Select>
                )}
                {namuna.isError ? <p className="py-4 text-center text-sm text-destructive">{namuna.error.message}</p>
                  : !namuna.data ? <Loader2 className="mx-auto my-8 h-6 w-6 animate-spin text-primary" /> : <Korinish n={namuna.data} />}
                {namuna.data?.sinf && !tanlangan && soni > 1 && <p className="text-xs text-muted-foreground">Bu {namuna.data.sinf} sinfniki. Har guruhga o'z sinfiniki boradi.</p>}
              </div>
              <Button disabled={!namuna.data || yubor.isPending} onClick={async () => {
                if (await tasdiqla({ savol: `«${TURLAR.find((t) => t.tur === tur)!.nom}» yuborilsinmi?`, matn: `${kimga}.\nYuborilgan xabarni saytdan qaytarib bo'lmaydi.`, tugma: "Yuborish", xavfsiz: true })) yubor.mutate();
              }}>
                {yubor.isPending ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <Send className="mr-2 h-4 w-4" />}
                {yubor.isPending ? "Yuborilmoqda" : `Yuborish: ${soni} ta guruh`}
              </Button>
            </>
          )}
      </DialogContent>
    </Dialog>
  );
}
