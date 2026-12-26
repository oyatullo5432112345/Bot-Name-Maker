// Baholarni eMaktab'dan olish: jurnal fayli tanlanadi, nima qo'shilishi ko'rsatiladi, keyin saqlanadi
import { useRef, useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { FileUp, Loader2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Select, SelectContent, SelectGroup, SelectItem, SelectLabel, SelectTrigger, SelectValue } from "@/components/ui/select";
import { useToast } from "@/hooks/use-toast";
import { api } from "@/lib/face";
import type { EmaktabJurnal, Oqilgan } from "./emaktab-fayl";
import { TUR, type Tur } from "./fan-natija";

interface Hisobot { sinf: string; fan: string; chorak: number; ballar: number; baholar: number; qoldirgan: number; oquvchilar: number; ismlar: { kalit: string; ism: string; id: string; soni: number }[]; otkazildi: Tur[]; xato: string | null }
interface Javob { yoqilgan: boolean; jurnallar: Hisobot[]; sinflar: Record<string, { id: string; ism: string; bahosiz: boolean }[]> }
const BOLAK = 30, YOQ = "yoq";
/** Shundan kam bali bor topilmagan ism odatda maktabdan ketgan yoki yangi kelgan bola */
const KAM = 40;

function guruhla<T>(l: T[], kalit: (x: T) => string): Map<string, T[]> {
  const m = new Map<string, T[]>();
  for (const x of l) m.set(kalit(x), [...(m.get(kalit(x)) ?? []), x]);
  return m;
}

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

// Qo'lda tanlangan ismlar shu qurilmada eslab qolinadi: keyingi safar qaytadan tanlanmaydi
const XOTIRA = "talim_emaktab_ismlar";
const eslangan = (): Record<string, string> => { try { return Object.fromEntries(Object.entries(JSON.parse(localStorage.getItem(XOTIRA) ?? "{}") as Record<string, string>).filter(([, id]) => id)); } catch { return {}; } };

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
    setBand(0); setJavob(null); setMos(eslangan());
    try {
      const { emaktabOqi } = await import("./emaktab-fayl"), o = await emaktabOqi(l, setBand);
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
      const r = await yubor(oqilgan.jurnallar, true, { ...Object.fromEntries(ismlar.filter((i) => i.id).map((i) => [i.kalit, i.id])), ...mos }, setBand), n = r.jurnallar.reduce((a, j) => a + (j.xato ? 0 : j.ballar + j.baholar), 0);
      toast({ title: `${n} ta baho saqlandi` });
      localStorage.setItem(XOTIRA, JSON.stringify(mos));
      const ikki = [...new Set(r.jurnallar.filter((j, i) => j.xato && !javob.jurnallar[i]?.xato).map((j) => j.sinf))];
      if (ikki.length) toast({ variant: "destructive", title: `Saqlanmadi: ${ikki.join(", ")}`, description: "Bitta o'quvchi ikki marta tanlangan" });
      else setOchiq(false);
    } catch (e) { xato(e); }
    await Promise.all(["mezon-holat", "mezon-jurnal", "mezon-fanlar", "mezon-sinf", "mezon-umumiy"].map((k) => qc.invalidateQueries({ queryKey: [k] })));
    setBand(null);
  }

  const yaxshi = javob?.jurnallar.filter((j) => !j.xato) ?? [], jami = yaxshi.reduce((a, j) => a + j.ballar + j.baholar + j.qoldirgan, 0), sinflar = guruhla(yaxshi, (j) => j.sinf);
  const xatolar = [...guruhla([...(javob?.jurnallar.filter((j) => j.xato).map((j) => ({ nom: `${j.sinf} ${j.fan}`, sabab: j.xato! })) ?? []), ...(oqilgan?.xatolar ?? [])], (x) => x.sabab)]
    .map(([sabab, l]) => ({ sabab, nomlar: [...new Set(l.map((x) => x.nom))] }));
  // Bir ism ko'p varaqda uchraydi. Guruh varag'ida ikkilanilgan bo'lsa ham, to'liq varaqda topilgani olinadi. Ko'p ballisi tepada
  const ismlar = [...guruhla(yaxshi.flatMap((j) => j.ismlar.map((i) => ({ ...i, sinf: j.sinf }))), (i) => i.kalit).values()]
    .map((l) => ({ ...l[0]!, id: l.find((i) => i.id)?.id ?? "", soni: l.reduce((a, i) => a + i.soni, 0) })).sort((a, b) => b.soni - a.soni);
  const qator = (i: (typeof ismlar)[number]) => {
      const q = mos[i.kalit] ?? i.id;
      return (
        <li key={i.kalit} className="space-y-1"><p className="flex items-baseline justify-between gap-3 text-sm"><span className="min-w-0 break-words font-medium">{i.ism}</span> <span className="shrink-0 text-muted-foreground">{`${i.sinf}, ${i.soni} ta ball`}</span></p>
          <Select value={q || YOQ} onValueChange={(v) => setMos({ ...mos, [i.kalit]: v === YOQ ? "" : v })}>
            <SelectTrigger className={`h-11 ${q ? "" : "text-muted-foreground"}`} aria-label={i.ism}><SelectValue /></SelectTrigger>
            <SelectContent><SelectItem value={YOQ}>O'tkazib yuborish</SelectItem>
              {([["Bahosi yo'qlar", true], ["Boshqalar", false]] as const).map(([g, b]) => { const r = (javob?.sinflar[i.sinf] ?? []).filter((o) => o.bahosiz === b); return r.length > 0 && <SelectGroup key={g}><SelectLabel>{g}</SelectLabel>{r.map((o) => <SelectItem key={o.id} value={o.id}>{o.ism}</SelectItem>)}</SelectGroup>; })}</SelectContent>
          </Select></li>
      );
  };
  const kiritish = <input ref={fayl} type="file" multiple accept=".xls,.xlsx,.zip,application/vnd.ms-excel,application/zip" className="hidden" aria-label="eMaktab jurnali" onChange={(e) => { const l = [...(e.target.files ?? [])]; e.target.value = ""; void tanla(l); }} />;
  return (
    <>
      <button type="button" onClick={() => { setOqilgan(null); setJavob(null); setOchiq(true); }} className="flex h-11 items-center gap-2 whitespace-nowrap rounded-xl bg-white px-4 font-bold text-[#0f2a66] shadow-md transition active:scale-[.98]">
        <FileUp className="h-5 w-5 shrink-0" /> <span data-ru="Загрузить">Fayl yuklash</span>
      </button>
      <Dialog open={ochiq} onOpenChange={(o) => { if (band === null) setOchiq(o); }}>
        <DialogContent className="flex max-h-[92dvh] max-w-md flex-col gap-4 overflow-hidden">
          <DialogHeader><DialogTitle>eMaktab faylini yuklash</DialogTitle><DialogDescription>{javob ? "Tekshiring, keyin qo'shing. O'quvchilarga xabar bormaydi." : "eMaktab'dan olingan jurnal faylini tanlang."}</DialogDescription></DialogHeader>
          {kiritish}
          <div className="-mx-2 min-h-0 flex-1 space-y-4 overflow-y-auto px-2">
            {band !== null ? <p className="flex items-center gap-2 py-6 text-muted-foreground"><Loader2 className="h-5 w-5 animate-spin" /> <span>{`Kuting, ${band}%`}</span></p> : <>
              {!oqilgan && (
                <div className="space-y-4 text-sm">
                  <section><h3 className="font-semibold">BSB va CHSB ballari</h3><p className="mt-1">eMaktab'da fan jurnalini va chorakni oching, tepadagi yashil Excel belgisini bosing. Har fan alohida fayl bo'ladi, hammasini birdan tanlasa bo'ladi.</p></section>
                  <section><h3 className="font-semibold">Hamma fanning kundalik bahosi va davomati</h3><p className="mt-1">Ta'lim, Jurnallar, "Yuklab olish"ni bosing va sinflarni tanlang. Bu arxivda BSB va CHSB bo'lmaydi.</p></section>
                </div>
              )}
              {javob && !javob.yoqilgan && yoqaOladi && yaxshi.length > 0 && <p role="alert" className="rounded-xl bg-sky-500/15 p-3 text-sm">Maktabingiz hozir 5 ballik tizimda. Fayl 100 ballik, shuning uchun 5–11-sinflar BSB va CHSB tizimiga o'tadi. Eski baholar o'chmaydi.</p>}
              {javob && !javob.yoqilgan && !yoqaOladi && <p role="alert" className="rounded-xl bg-amber-500/15 p-3 text-sm">Maktabingiz hali 5 ballik tizimda. Avval direktor yoki zavuch BSB va CHSB tizimini yoqsin.</p>}
              {yaxshi.length > 0 && !oqilgan?.jurnallar.some((j) => j.ishlar.some((i) => i.tur !== "fb")) && <p className="rounded-xl bg-sky-500/15 p-3 text-sm">Bu faylda BSB va CHSB ballari yo'q. Ular fan jurnali faylida bo'ladi.</p>}
              {yaxshi.length > 0 && (
                <ul className="divide-y rounded-2xl border px-4">
                  {[...sinflar].map(([sinf, l]) => {
                    const fanlar = [...new Set(l.map((j) => j.fan))], yig = (k: "ballar" | "baholar" | "qoldirgan") => l.reduce((a, j) => a + j[k], 0), band50 = l.filter((j) => j.otkazildi.length);
                    return (
                      <li key={sinf} className="py-2.5">
                        <p className="flex items-baseline justify-between gap-3"><b className="font-semibold">{fanlar.length > 1 ? sinf : `${sinf}, ${fanlar[0]}`}</b> <span className="shrink-0 text-sm text-muted-foreground">{fanlar.length > 1 ? `${fanlar.length} ta fan` : `${l[0]!.chorak}-chorak`}</span></p>
                        <p className="flex flex-wrap gap-x-4 text-sm text-muted-foreground">
                          <span>{`${yig("ballar")} ta ball`}</span>{yig("baholar") > 0 && <span>{`${yig("baholar")} ta chorak bahosi`}</span>}{yig("qoldirgan") > 0 && <span>{`${yig("qoldirgan")} ta qoldirilgan dars`}</span>}</p>
                        {band50.length > 0 && <p className="text-sm text-amber-700 dark:text-amber-300">{`${TUR[band50[0]!.otkazildi[0]!]} qo'shilmaydi: 50 ball band`}</p>}
                      </li>
                    );
                  })}
                </ul>
              )}
              {([["Ismi boshqacha yozilgan", "Tepada eMaktab'dagi, pastda saytdagi ism. Bitta odam ekanini tekshiring.", ismlar.filter((i) => i.id)],
                ["Saytda topilmadi", "Saytda bo'lsa, ro'yxatdan tanlang. Bo'lmasa baholari qo'shilmaydi.", ismlar.filter((i) => !i.id)]] as const).map(([nom, izoh, l]) => l.length > 0 && (
                <section key={nom} className="space-y-2">
                  <h3 className="flex items-baseline justify-between gap-3 font-semibold"><span>{nom}</span> <span className="tabular-nums text-muted-foreground">{l.length}</span></h3>
                  <p className="text-sm text-muted-foreground">{izoh}</p>
                  <ul className="space-y-3">{l.filter((i) => i.id || i.soni >= KAM).map(qator)}</ul>
                  {!l[0]!.id && l.some((i) => i.soni < KAM) && <details className="rounded-xl border px-3"><summary className="flex min-h-11 cursor-pointer items-center text-sm font-medium">{`Kam baho olganlar, ketgan bo'lishi mumkin (${l.filter((i) => i.soni < KAM).length})`}</summary><ul className="space-y-3 pb-3">{l.filter((i) => i.soni < KAM).map(qator)}</ul></details>}
                </section>
              ))}
              {xatolar.length > 0 && (
                <section className="space-y-1 rounded-xl bg-amber-500/15 p-3 text-sm"><h3 className="font-semibold">Qo'shilmaydi</h3>
                  <ul className="space-y-1">{xatolar.map((x) => <li key={x.sabab}><span className="font-medium">{x.sabab}</span>: <span>{x.nomlar.slice(0, 6).join(", ")}</span>{x.nomlar.length > 6 && <span>{` va yana ${x.nomlar.length - 6} ta`}</span>}</li>)}</ul></section>
              )}
            </>}
          </div>
          {band === null && (jami > 0
            ? <Button className="h-12 w-full text-base" disabled={!javob!.yoqilgan && !yoqaOladi} onClick={() => void saqla()}>{javob!.yoqilgan ? "Hammasini qo'shish" : "Tizimni yoqib, qo'shish"}</Button>
            : <Button className="h-12 w-full text-base" onClick={() => fayl.current?.click()}>{oqilgan ? "Boshqa fayl tanlash" : "Faylni tanlash"}</Button>)}
        </DialogContent>
      </Dialog>
    </>
  );
}
