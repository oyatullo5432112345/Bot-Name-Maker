// Baholarni eMaktab'dan olish: jurnal fayli tanlanadi, nima qo'shilishi ko'rsatiladi, keyin saqlanadi
import { useRef, useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { FileDown, Loader2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { useToast } from "@/hooks/use-toast";
import { api } from "@/lib/face";
import type { EmaktabJurnal, Oqilgan } from "./emaktab-fayl";
import { RIM, TUR, type Tur } from "./fan-natija";

interface Hisobot { sinf: string; fan: string; chorak: number; ballar: number; oquvchilar: number; ismlar: { kalit: string; ism: string; id: string }[]; otkazildi: Tur[]; xato: string | null }
interface Javob { yoqilgan: boolean; jurnallar: Hisobot[]; sinflar: Record<string, { id: string; ism: string }[]> }
const BOLAK = 15, YOQ = "yoq";

/** Butun maktab arxivi ham sig'ishi uchun bo'lib yuboriladi */
async function yubor(jurnallar: EmaktabJurnal[], saqla: boolean, mosliklar: Record<string, string>, qadam: (n: number) => void): Promise<Javob> {
  const jami: Javob = { yoqilgan: true, jurnallar: [], sinflar: {} };
  for (let n = 0; n < jurnallar.length; n += BOLAK) {
    const r = await api<Javob>("/mezon/emaktab", { method: "POST", body: JSON.stringify({ saqla, mosliklar, jurnallar: jurnallar.slice(n, n + BOLAK) }) });
    jami.yoqilgan = r.yoqilgan; jami.jurnallar.push(...r.jurnallar); Object.assign(jami.sinflar, r.sinflar);
    qadam(Math.min(100, Math.round(((n + BOLAK) / jurnallar.length) * 100)));
  }
  return jami;
}

export function EmaktabYuklash({ yoqaOladi }: { yoqaOladi: boolean }) {
  const qc = useQueryClient(), { toast } = useToast(), fayl = useRef<HTMLInputElement>(null);
  const [ochiq, setOchiq] = useState(false);
  const [band, setBand] = useState<number | null>(null);
  const [oqilgan, setOqilgan] = useState<Oqilgan | null>(null);
  const [javob, setJavob] = useState<Javob | null>(null);
  const [mos, setMos] = useState<Record<string, string>>({});
  const xato = (e: unknown) => toast({ variant: "destructive", title: "Yuklanmadi", description: (e as Error).message });

  async function tanla(l: File[]) {
    if (!l.length) return;
    setBand(0); setJavob(null); setMos({});
    try {
      const { emaktabOqi } = await import("./emaktab-fayl"), o = await emaktabOqi(l);
      setOqilgan(o);
      if (o.jurnallar.length) setJavob(await yubor(o.jurnallar, false, {}, setBand));
    } catch (e) { setOqilgan(null); xato(e); }
    setBand(null);
  }
  async function saqla() {
    if (!oqilgan || !javob) return;
    setBand(0);
    try {
      if (!javob.yoqilgan) await api("/mezon/sozlama", { method: "PATCH", body: JSON.stringify({ dan: 5 }) });
      const r = await yubor(oqilgan.jurnallar, true, mos, setBand), n = r.jurnallar.reduce((a, j) => a + (j.xato ? 0 : j.ballar), 0);
      toast({ title: `${n} ta ball saqlandi` });
      setOchiq(false);
    } catch (e) { xato(e); }
    await Promise.all(["mezon-holat", "mezon-jurnal", "mezon-fanlar"].map((k) => qc.invalidateQueries({ queryKey: [k] })));
    setBand(null);
  }

  const yaxshi = javob?.jurnallar.filter((j) => !j.xato) ?? [], jami = yaxshi.reduce((a, j) => a + j.ballar, 0);
  const xatolar = [...(javob?.jurnallar.filter((j) => j.xato).map((j) => ({ nom: `${j.sinf}, ${j.fan}`, sabab: j.xato! })) ?? []), ...(oqilgan?.xatolar ?? [])];
  const ismlar = [...new Map(yaxshi.flatMap((j) => j.ismlar.map((i) => [i.kalit, { ...i, sinf: j.sinf }] as const))).values()];
  const kiritish = <input ref={fayl} type="file" multiple accept=".xls,.xlsx,.zip,application/vnd.ms-excel,application/zip" className="hidden" aria-label="eMaktab jurnali" onChange={(e) => { const l = [...(e.target.files ?? [])]; e.target.value = ""; void tanla(l); }} />;
  return (
    <>
      <button type="button" onClick={() => { setOqilgan(null); setJavob(null); setOchiq(true); }} className="flex min-h-14 w-full items-center gap-3 rounded-2xl border bg-card px-4 py-2 text-left">
        <FileDown className="h-5 w-5 shrink-0 text-muted-foreground" />
        <span className="min-w-0 flex-1"><span className="block font-semibold">eMaktab'dan baholarni olish</span><span className="block text-sm text-muted-foreground">Jurnal fayli yoki arxivi</span></span>
        <span className="shrink-0 text-sm font-medium text-primary">Boshlash</span>
      </button>
      <Dialog open={ochiq} onOpenChange={(o) => { if (band === null) setOchiq(o); }}>
        <DialogContent className="flex max-h-[92dvh] max-w-md flex-col gap-4 overflow-hidden">
          <DialogHeader><DialogTitle>eMaktab'dan baholarni olish</DialogTitle><DialogDescription>{javob ? "Tekshiring, keyin qo'shing. O'quvchilarga xabar bormaydi." : "eMaktab'dan olingan jurnal faylini tanlang."}</DialogDescription></DialogHeader>
          {kiritish}
          <div className="-mx-2 min-h-0 flex-1 space-y-4 overflow-y-auto px-2">
            {band !== null ? <p className="flex items-center gap-2 py-6 text-muted-foreground"><Loader2 className="h-5 w-5 animate-spin" /> <span>{`Kuting, ${band}%`}</span></p> : <>
              {!oqilgan && (
                <ol className="list-decimal space-y-1.5 pl-5 text-sm">
                  <li>Kompyuterda eMaktab.uz ga o'z loginingiz bilan kiring.</li>
                  <li>Ta'lim, keyin Jurnallar bo'limini oching.</li>
                  <li>"Yuklab olish"ni bosib, chorak va sinflarni tanlang.</li>
                  <li>Tushgan faylni shu yerga yuklang. Haftada bir marta qilsangiz yetadi.</li>
                </ol>
              )}
              {javob && !javob.yoqilgan && yaxshi.length > 0 && <p role="alert" className="rounded-xl bg-sky-500/15 p-3 text-sm">Maktabingiz hozir 5 ballik tizimda. Fayl 100 ballik, shuning uchun 5–11-sinflar BSB va CHSB tizimiga o'tadi. Eski baholar o'chmaydi.</p>}
              {yaxshi.length > 0 && (
                <ul className="divide-y rounded-2xl border px-4">
                  {yaxshi.map((j, n) => (
                    <li key={n} className="flex items-center gap-3 py-2.5">
                      <span className="min-w-0 flex-1"><span className="block font-semibold leading-snug">{`${j.sinf}, ${j.fan}`}</span><span className="block text-sm text-muted-foreground">{`${RIM[j.chorak]} chorak, ${j.oquvchilar} o'quvchi`}</span>
                        {j.otkazildi.length > 0 && <span className="block text-sm text-amber-700 dark:text-amber-300">{`${TUR[j.otkazildi[0]!]} qo'shilmaydi: 50 ball band`}</span>}</span>
                      <span className="shrink-0 text-sm font-semibold tabular-nums">{`${j.ballar} ball`}</span>
                    </li>
                  ))}
                </ul>
              )}
              {ismlar.length > 0 && (
                <section className="space-y-2">
                  <h3 className="font-semibold">Ismi boshqacha yozilgan</h3>
                  <p className="text-sm text-muted-foreground">Tepada eMaktab'dagi, pastda saytdagi ism. Bitta odam ekanini tekshiring.</p>
                  <ul className="space-y-3">
                    {ismlar.map((i) => (
                      <li key={i.kalit} className="space-y-1"><p className="text-sm font-medium">{i.ism}</p>
                        <Select value={(mos[i.kalit] ?? i.id) || YOQ} onValueChange={(v) => setMos({ ...mos, [i.kalit]: v === YOQ ? "" : v })}>
                          <SelectTrigger className={`h-11 ${(mos[i.kalit] ?? i.id) ? "" : "border-amber-500"}`} aria-label={i.ism}><SelectValue /></SelectTrigger>
                          <SelectContent><SelectItem value={YOQ}>Saytda yo'q, o'tkazib yuborish</SelectItem>{(javob?.sinflar[i.sinf] ?? []).map((o) => <SelectItem key={o.id} value={o.id}>{o.ism}</SelectItem>)}</SelectContent>
                        </Select></li>
                    ))}
                  </ul>
                </section>
              )}
              {xatolar.length > 0 && (
                <section className="space-y-1 rounded-xl bg-amber-500/15 p-3 text-sm"><h3 className="font-semibold">Qo'shilmaydi</h3>
                  <ul className="space-y-0.5">{xatolar.map((x, n) => <li key={n}><span>{x.nom}</span>: <span>{x.sabab}</span></li>)}</ul></section>
              )}
            </>}
          </div>
          {band === null && (jami > 0
            ? <Button className="h-12 w-full text-base" disabled={!javob!.yoqilgan && !yoqaOladi} onClick={() => void saqla()}>{javob!.yoqilgan ? `${jami} ta ballni qo'shish` : "Tizimni yoqib, qo'shish"}</Button>
            : <Button className="h-12 w-full text-base" onClick={() => fayl.current?.click()}>{oqilgan ? "Boshqa fayl tanlash" : "Faylni tanlash"}</Button>)}
        </DialogContent>
      </Dialog>
    </>
  );
}
