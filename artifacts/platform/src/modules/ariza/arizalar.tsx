// Sinf rahbari va rahbariyat: ota-onalardan kelgan arizalar. Bosh sahifada faqat kutayotganlari soni chiqadi.
import { useRef, useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { Check, ChevronRight, ExternalLink, FileText, Image as Rasm, Loader2, X } from "lucide-react";
import { Link } from "wouter";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { useToast } from "@/hooks/use-toast";
import { API_BASE, api, authHeaders } from "@/lib/face";
import { matnSora } from "@/lib/tasdiq";
import { holati, kunlar, pdfOl, type Ariza } from "./shared";

/** huquq: yakun — o'zi hal qiladi, otkaz — rahbariyatga o'tkazadi, tekshir — chek bilan o'zi ochilgan, ko'rib chiqish kerak */
type Qator = Ariza & { ism: string; sinf: string; qaror_kim: string; sinf_kim: string; qr: string; rasm: boolean; huquq: "yakun" | "otkaz" | "tekshir" | null };
const YOPIQ = "Hujjatda tashxis bor, uni ota-onasi va rahbariyat ko'radi. Shubha bo'lsa, rahbariyatga ayting.";
const TEKSHIRUV: Record<Ariza["tekshiruv"], string> = {
  "": "", chek: "Chekdagi sana mos. Chekning o'zini soliq saytida ko'ring.", takror: "Diqqat: bu chek boshqa o'quvchida ham ishlatilgan.",
  qr: YOPIQ, rasm: "Suratdagi chek o'qilmadi. Tashxis bo'lishi mumkin, uni rahbariyat ko'radi. Shubha bo'lsa, rahbariyatga ayting.",
  dmed: YOPIQ,
};
const KEY = ["arizalar"];
/** Javobimni kutayotgan arizalar soni */
export const useKutayotgan = () => useArizalar().data?.arizalar.filter((a) => a.holat === "kutilmoqda" && a.huquq).length ?? 0;
const useArizalar = () => useQuery<{ arizalar: Qator[] }, Error>({ queryKey: KEY, queryFn: () => api("/arizalar"), refetchInterval: 2 * 60_000, retry: false });

export function ArizalarKartasi() {
  const soni = useKutayotgan();
  if (!soni) return null;
  return <Link href="/faceid/sorov" className="flex min-h-14 items-center justify-between gap-3 rounded-2xl border border-amber-500/50 bg-amber-500/15 px-4 py-3 font-semibold"><span>{soni} ta kelmaslik arizasi javobingizni kutyapti</span><ChevronRight className="h-5 w-5 shrink-0" /></Link>;
}

/** Chek yoki ma'lumotnoma surati. Kalit bilan olinadi, manzili ochiq emas */
function HujjatOyna({ a, yop }: { a: Qator; yop: () => void }) {
  const { data, error } = useQuery<string, Error>({
    queryKey: ["ariza-rasm", a.id], retry: false, gcTime: 0,
    queryFn: async () => {
      const r = await fetch(`${API_BASE}/arizalar/${a.id}/rasm`, { headers: authHeaders() });
      if (!r.ok) throw new Error("Rasm ochilmadi");
      const b = await r.blob();
      return new Promise((ok, yoq) => { const f = new FileReader(); f.onload = () => ok(String(f.result)); f.onerror = () => yoq(new Error("Rasm ochilmadi")); f.readAsDataURL(b); });
    },
  });
  return (
    <Dialog open onOpenChange={(o) => { if (!o) yop(); }}>
      <DialogContent className="max-h-[92dvh] max-w-lg overflow-y-auto">
        <DialogHeader><DialogTitle>Kasallik hujjati</DialogTitle><DialogDescription>{a.ism}, {a.sinf}</DialogDescription></DialogHeader>
        {error ? <p role="alert" className="text-destructive">{error.message}</p> : data ? <img src={data} alt="Chek yoki ma'lumotnoma" className="w-full rounded-xl" /> : <Loader2 className="mx-auto my-10 h-7 w-7 animate-spin" />}
      </DialogContent>
    </Dialog>
  );
}

export function Arizalar() {
  const qc = useQueryClient();
  const { toast } = useToast();
  const { data, error } = useArizalar();
  const [band, setBand] = useState("");
  const [hammasi, setHammasi] = useState(false);
  const [ochiq, setOchiq] = useState<Qator | null>(null);
  async function qaror(a: Qator, tasdiq: boolean) {
    const javob = tasdiq ? "" : await matnSora({ savol: a.huquq === "tekshir" ? `${a.ism}: kasallik bekor qilinsinmi?` : `${a.ism}: ariza rad etilsinmi?`, matn: "Kelmasa, sababsiz hisoblanadi. Ota-onaga nima deb yozamiz? Bo'sh qoldirsa ham bo'ladi.", tugma: a.huquq === "tekshir" ? "Bekor qilish" : "Rad etish" });
    if (javob === null) return;
    setBand(a.id);
    try { await api(`/arizalar/${a.id}/qaror`, { method: "POST", body: JSON.stringify({ tasdiq, javob }) }); toast({ title: !tasdiq ? "Rad etildi, kelmasa sababsiz bo'ladi" : a.huquq === "otkaz" ? "Rahbariyatga yuborildi" : "Tasdiqlandi, davomatda sababli bo'ladi" }); }
    catch (e) { toast({ variant: "destructive", title: "Bo'lmadi", description: (e as Error).message }); }
    finally { setBand(""); await qc.invalidateQueries({ queryKey: KEY }); }
  }
  const pdf = useRef<HTMLInputElement>(null);
  async function dmed(f?: File) {
    if (!f) return;
    setBand("dmed");
    try {
      const j = await api<{ ism: string; sinf: string; boshi: string; oxiri: string }>("/arizalar/dmed", { method: "POST", body: JSON.stringify({ pdf: await pdfOl(f) }) });
      toast({ title: `${j.ism}, ${j.sinf}`, description: `${kunlar(j)}: davomatda sababli bo'ladi.` });
    } catch (e) { toast({ variant: "destructive", title: "Ma'lumotnoma olinmadi", description: (e as Error).message }); }
    finally { setBand(""); if (pdf.current) pdf.current.value = ""; await qc.invalidateQueries({ queryKey: KEY }); }
  }
  const hamma = data?.arizalar ?? [], ish = hamma.filter((a) => a.huquq), kutadi = hamma.filter((a) => !a.huquq && a.holat === "kutilmoqda"), korilgan = hamma.filter((a) => !a.huquq && a.holat !== "kutilmoqda");
  return (
    <section className="overflow-hidden rounded-2xl border bg-card shadow-sm">
      {!data && !error && <Loader2 className="mx-auto my-10 h-7 w-7 animate-spin text-primary" />}
      {error && <p role="alert" className="p-4 text-destructive">{error.message}</p>}
      {data && !ish.length && !kutadi.length && <p className="px-4 py-8 text-center text-muted-foreground">Kutayotgan ariza yo'q</p>}
      <ul className="divide-y">
        {[...ish, ...kutadi, ...(hammasi ? korilgan : [])].map((a) => (
          <li key={a.id} className="p-4">
            <div className="flex items-baseline justify-between gap-3"><b className="min-w-0 break-words font-semibold leading-snug">{a.ism}</b><span className="shrink-0 text-sm text-muted-foreground">{a.sinf}</span></div>
            <p className="mt-0.5 break-words text-sm"><span>{kunlar(a)}</span><span className="block text-muted-foreground">{a.sabab}</span></p>
            {a.sinf_kim && a.holat === "kutilmoqda" && <p className="text-sm text-muted-foreground">Sinf rahbari tasdiqlagan: {a.sinf_kim}</p>}
            {a.huquq === "tekshir" && <p className="mt-1 text-sm font-semibold text-emerald-700 dark:text-emerald-300">{a.tekshiruv === "dmed" ? "DMED ma'lumotnomasi bilan ochildi" : "Chek bilan avtomatik ochildi"}</p>}
            {a.huquq && a.tekshiruv && <p className={`text-sm ${a.tekshiruv === "takror" ? "font-semibold text-rose-700 dark:text-rose-300" : "text-muted-foreground"}`}>{(a.rasm || a.qr) && ["qr", "rasm", "dmed"].includes(a.tekshiruv) ? "Hujjatni ochib, ismi va kunlarini solishtiring." : TEKSHIRUV[a.tekshiruv]}</p>}
            {(a.rasm || a.qr) && (
              <div className="mt-2 flex flex-wrap gap-2">
                {a.rasm && <Button variant="outline" className="h-11" onClick={() => setOchiq(a)}><Rasm className="h-4 w-4" /> Rasmi</Button>}
                {a.qr && <Button asChild variant="outline" className="h-11"><a href={a.qr} target="_blank" rel="noopener noreferrer"><ExternalLink className="h-4 w-4" /> {a.tekshiruv === "dmed" ? "DMED asl hujjati" : a.tekshiruv === "qr" ? "QR havolasi" : "Soliq saytida"}</a></Button>}
              </div>
            )}
            {a.huquq ? (
              <div className="mt-3 grid grid-cols-2 gap-2">
                <Button className="h-11 rounded-xl px-2" disabled={band === a.id} onClick={() => void qaror(a, true)}><Check className="h-4 w-4" /> {a.huquq === "otkaz" ? "Rahbariyatga" : a.huquq === "tekshir" ? (a.tekshiruv === "dmed" ? "To'g'ri" : "Chek to'g'ri") : "Tasdiqlash"}</Button>
                <Button variant="outline" className="h-11 rounded-xl px-2" disabled={band === a.id} onClick={() => void qaror(a, false)}><X className="h-4 w-4" /> {a.huquq === "tekshir" ? "Bekor qilish" : "Rad etish"}</Button>
              </div>
            ) : <p className={`text-sm font-semibold ${holati(a).rang}`}>{holati(a).nom}{a.qaror_kim && `, ${a.qaror_kim}`}</p>}
          </li>
        ))}
      </ul>
      <div className="flex divide-x border-t">
        <button type="button" disabled={!!band} onClick={() => pdf.current?.click()} className="flex min-h-12 flex-1 items-center justify-center gap-2 px-2 py-2 text-sm font-semibold text-primary hover:bg-muted/50">{band === "dmed" ? <Loader2 className="h-4 w-4 animate-spin" /> : <FileText className="h-4 w-4 shrink-0" />} <span>DMED ma'lumotnomasi</span></button>
        {korilgan.length > 0 && <button type="button" onClick={() => setHammasi(!hammasi)} className="min-h-12 flex-1 px-2 py-2 text-sm font-semibold text-muted-foreground hover:bg-muted/50">{hammasi ? "Yig'ish" : `Ko'rib chiqilgan: ${korilgan.length}`}</button>}
      </div>
      <input ref={pdf} type="file" accept="application/pdf,.pdf" className="hidden" aria-label="DMED ma'lumotnomasi" onChange={(e) => void dmed(e.target.files?.[0])} />
      {ochiq && <HujjatOyna a={ochiq} yop={() => setOchiq(null)} />}
    </section>
  );
}
