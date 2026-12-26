// O'quvchi va ota-ona ko'radigan natija: har fanda 100 ballning qanchasi yig'ilgani
import { useState } from "react";
import { ChevronDown } from "lucide-react";
import { uzKun } from "@/lib/uz-date";

export type Tur = "fb" | "bsb" | "loyiha" | "chsb";
export const TUR: Record<Tur, string> = { fb: "Kundalik", bsb: "BSB", loyiha: "Loyiha ishi", chsb: "CHSB" };
export interface Natija { fb: number | null; bsb: number | null; bsb_max: number; chsb: number | null; jami: number; mumkin: number; foiz: number | null; baho: number | null; /** eMaktab jurnalidagi qoldirilgan darslar */ qoldirgan?: { sababsiz: number; sababli: number; kech: number; boshqa: number } | null }
export interface FanNatija extends Natija { fan: string; ishlar: { tur: Tur; max: number; ball: number; sana: string; ustoz: string }[] }

export const QOIDA = "Kundalik baholar o'rtachasi 10 ball, BSB 50 ball, CHSB 40 ball, hammasi 100 ball. 86 balldan 5 baho, 66 balldan 4 baho, 30 balldan 3 baho.";
export const RIM = ["", "I", "II", "III", "IV"];
/** O'zlashtirish darajasi: 86, 66 va 30 foiz chegaralari (100 ballik shkalaniki) */
export const daraja = (foiz: number) => (foiz >= 86 ? "bg-emerald-500" : foiz >= 66 ? "bg-sky-500" : foiz >= 30 ? "bg-amber-500" : "bg-rose-500");
const TUS = (foiz: number) => (foiz >= 86 ? "bg-emerald-500/20 text-emerald-800 dark:text-emerald-300" : foiz >= 66 ? "bg-sky-500/20 text-sky-800 dark:text-sky-300" : foiz >= 30 ? "bg-amber-500/20 text-amber-800 dark:text-amber-300" : "bg-rose-500/20 text-rose-800 dark:text-rose-300");
/** Darajasi rangida turadigan ball yoki foiz. Matn berilmasa foizning o'zi, qiymat bo'lmasa chiziqcha */
export const Belgi = ({ foiz, matn }: { foiz: number | null; matn?: string | number }) => (foiz === null ? <span className="text-muted-foreground">–</span> : <span className={`inline-grid min-h-8 min-w-9 place-items-center rounded-lg px-1.5 font-bold tabular-nums ${TUS(foiz)}`}>{matn ?? `${foiz}%`}</span>);
/** Ranglar nimani bildirishi */
export const Shkala = () => <ul aria-label="Ranglar" className="flex flex-wrap gap-x-4 gap-y-1 text-sm tabular-nums text-muted-foreground">{([[86, "86–100%"], [66, "66–85%"], [30, "30–65%"], [0, "0–29%"]] as const).map(([f, m]) => <li key={f} className="flex items-center gap-1.5"><span aria-hidden className={`h-3 w-3 rounded ${daraja(f)}`} />{m}</li>)}</ul>;
export const orta = (l: (number | null | undefined)[]): number | null => { const b = l.filter((x): x is number => x != null); return b.length ? Math.round(b.reduce((a, x) => a + x, 0) / b.length) : null; };
export const Chiziq = ({ foiz, qalin }: { foiz: number; qalin?: boolean }) => <span aria-hidden className={`block overflow-hidden rounded-full bg-foreground/10 ${qalin ? "h-2.5" : "h-1.5"}`}><span className={`block h-full rounded-full ${daraja(foiz)}`} style={{ width: `${Math.min(100, foiz)}%` }} /></span>;

export const qoldirganMatni = (q: NonNullable<Natija["qoldirgan"]>): string => [q.sababsiz && `sababsiz ${q.sababsiz}`, q.sababli && `sababli ${q.sababli}`, q.boshqa && `boshqa ${q.boshqa}`, q.kech && `kechikkan ${q.kech}`].filter(Boolean).join(", ");
const Qoldirgan = ({ q }: { q: NonNullable<Natija["qoldirgan"]> }) => <span className={q.sababsiz ? "text-rose-700 dark:text-rose-300" : ""}><span>Qoldirgan dars:</span> <span className="tabular-nums">{qoldirganMatni(q)}</span></span>;

/** Kundalik, BSB va CHSB yonma-yon: olingan ball, eng yuqori ball va chiziq */
export function Qismlar({ n }: { n: Pick<Natija, "fb" | "bsb" | "bsb_max" | "chsb"> }) {
  return (
    <span className="grid grid-cols-3 gap-3">
      {([["Kundalik", n.fb, 10], ["BSB", n.bsb, n.bsb_max], ["CHSB", n.chsb, 40]] as const).map(([nom, v, max]) => (
        <span key={nom} className="min-w-0 space-y-1">
          <span className="flex flex-col justify-between gap-x-1 sm:flex-row sm:items-baseline"><span className="text-xs text-muted-foreground">{nom}</span> <span className="whitespace-nowrap text-sm tabular-nums">{v === null ? <span className="text-muted-foreground">–</span> : <><b>{v}</b><span className="text-xs text-muted-foreground">/{max}</span></>}</span></span>
          <Chiziq foiz={v === null || !max ? 0 : (v / max) * 100} />
        </span>
      ))}
    </span>
  );
}

const summativBor = (l: FanNatija[]) => l.some((f) => f.bsb !== null || f.chsb !== null);

/** Hamma fan bo'yicha: umumiy o'zlashtirish, qismlar o'rtachasi, eng kuchli va eng past fan */
export function UmumiyNatija({ fanlar, ichki }: { fanlar: FanNatija[]; /** Boshqa karta ichida: o'z ramkasi yo'q */ ichki?: boolean }) {
  const bor = fanlar.filter((f) => f.foiz !== null).sort((a, b) => b.foiz! - a.foiz!), umumiy = orta(bor.map((f) => f.foiz));
  if (umumiy === null) return null;
  const fb = fanlar.flatMap((f) => f.fb ?? []), bsb = orta(fanlar.map((f) => (f.bsb !== null && f.bsb_max ? (f.bsb / f.bsb_max) * 100 : null))), chsb = orta(fanlar.map((f) => (f.chsb !== null ? (f.chsb / 40) * 100 : null)));
  const qoldirgan = fanlar.reduce((a, f) => a + (f.qoldirgan ? f.qoldirgan.sababsiz + f.qoldirgan.sababli + f.qoldirgan.boshqa : 0), 0);
  const kor: [string, string][] = [["Kundalik", fb.length ? `${(fb.reduce((a, b) => a + b, 0) / fb.length).toFixed(1)} / 10` : "–"], ["BSB", bsb === null ? "–" : `${bsb}%`], ["CHSB", chsb === null ? "–" : `${chsb}%`], ["Qoldirgan", String(qoldirgan)]];
  return (
    <section className={ichki ? "border-b pb-4" : "rounded-2xl border bg-card p-4"}>
      <div className="flex items-end justify-between gap-4"><h2 className="font-semibold leading-snug">Umumiy o'zlashtirish<span className="block text-sm font-normal text-muted-foreground">{`${bor.length} ta fan`}</span></h2><b className="text-4xl leading-none tabular-nums">{`${umumiy}%`}</b></div>
      <div className="mt-3"><Chiziq foiz={umumiy} qalin /></div>
      <dl className="mt-3 grid grid-cols-4 divide-x text-center">{kor.map(([k, v]) => <div key={k} className="flex flex-col-reverse px-1"><dt className="text-xs text-muted-foreground">{k}</dt><dd className="whitespace-nowrap font-bold tabular-nums">{v}</dd></div>)}</dl>
      {bor.length > 2 && bor[0]!.foiz! > bor[bor.length - 1]!.foiz! && (
        <dl className="mt-3 grid gap-x-6 gap-y-1 border-t pt-3 text-sm sm:grid-cols-2">
          {([["Eng yaxshi fan", bor[0]!], ["Ko'proq ishlash kerak", bor[bor.length - 1]!]] as const).map(([k, f]) => <div key={k} className="flex items-baseline justify-between gap-3"><dt className="text-muted-foreground">{k}</dt><dd className="text-right font-semibold"><span>{f.fan}</span> <span className="tabular-nums">{`${f.foiz}%`}</span></dd></div>)}
        </dl>
      )}
    </section>
  );
}

export function FanNatijalar({ fanlar }: { fanlar: FanNatija[] }) {
  const [ochiq, setOchiq] = useState(""), summativ = summativBor(fanlar);
  return (
    <ul className="divide-y">
      {fanlar.map((f) => {
        const katta = f.ishlar.filter((i) => i.tur !== "fb"), kundalik = f.ishlar.filter((i) => i.tur === "fb");
        return (
          <li key={f.fan}>
            <button type="button" aria-expanded={ochiq === f.fan} className="block w-full space-y-2 py-3 text-left" onClick={() => setOchiq(ochiq === f.fan ? "" : f.fan)}>
              <span className="flex items-center gap-3">
                <span className="min-w-0 flex-1 break-words font-semibold leading-snug">{f.fan}</span>
                {!summativ && f.fb !== null && <span className="shrink-0 text-sm tabular-nums text-muted-foreground">{`${f.fb} / 10`}</span>}
                <span className="shrink-0 text-lg"><Belgi foiz={f.foiz} /></span>
                <ChevronDown aria-hidden className={`h-5 w-5 shrink-0 text-muted-foreground transition-transform ${ochiq === f.fan ? "rotate-180" : ""}`} />
              </span>
              {summativ ? <Qismlar n={f} /> : <Chiziq foiz={f.foiz ?? 0} />}
              {f.qoldirgan && <span className="block text-sm"><Qoldirgan q={f.qoldirgan} /></span>}
            </button>
            {ochiq === f.fan && (
              <div className="mb-3 space-y-3 rounded-xl bg-muted/50 p-3 text-sm">
                {katta.length > 0 && <ul className="space-y-1.5">{katta.map((i, k) => <li key={k} className="flex items-baseline justify-between gap-3"><span className="min-w-0"><span className="font-medium">{TUR[i.tur]}</span> <span className="text-muted-foreground">{uzKun(i.sana)}</span></span><Belgi foiz={(i.ball / i.max) * 100} matn={`${i.ball} / ${i.max}`} /></li>)}</ul>}
                {kundalik.length > 0 && <div><p className="font-medium">Kundalik baholar</p><ul className="mt-1.5 flex flex-wrap gap-1.5">{kundalik.map((i, k) => <li key={k} className="w-12 text-center"><span className="block text-base"><Belgi foiz={(i.ball / i.max) * 100} matn={i.ball} /></span><span className="block text-xs tabular-nums text-muted-foreground">{`${i.sana.slice(8)}.${i.sana.slice(5, 7)}`}</span></li>)}</ul></div>}
                {f.baho !== null && <p className="text-muted-foreground">{`eMaktab'dagi chorak bahosi: ${f.baho}`}</p>}
                {!f.ishlar.length && f.baho === null && <p className="text-muted-foreground">Hali baho qo'yilmagan</p>}
              </div>
            )}
          </li>
        );
      })}
    </ul>
  );
}
