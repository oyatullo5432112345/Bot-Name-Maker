// O'quvchi va ota-ona ko'radigan natija: har fanda 100 ballning qanchasi yig'ilgani
import { useState } from "react";
import { ChevronDown } from "lucide-react";
import { uzKun } from "@/lib/uz-date";

export type Tur = "fb" | "bsb" | "loyiha" | "chsb";
export const TUR: Record<Tur, string> = { fb: "Kundalik", bsb: "BSB", loyiha: "Loyiha ishi", chsb: "CHSB" };
export interface Natija { fb: number | null; bsb: number | null; bsb_max: number; chsb: number | null; jami: number; mumkin: number; baho: number | null; /** eMaktab jurnalidagi qoldirilgan darslar */ qoldirgan?: { sababsiz: number; sababli: number; kech: number; boshqa: number } | null }
export interface FanNatija extends Natija { fan: string; ishlar: { tur: Tur; max: number; ball: number; sana: string; ustoz: string }[] }

export const QOIDA = "Kundalik baholar o'rtachasi 10 ball, BSB 50 ball, CHSB 40 ball, hammasi 100 ball. 86 balldan 5 baho, 66 balldan 4 baho, 30 balldan 3 baho.";
export const RIM = ["", "I", "II", "III", "IV"];
const RANG: Record<number, string> = { 5: "bg-emerald-600", 4: "bg-blue-600", 3: "bg-amber-600", 2: "bg-rose-600" };
export const BahoKatak = ({ baho }: { baho: number }) => <b aria-label={`Baho ${baho}`} className={`grid h-9 w-9 shrink-0 place-items-center rounded-xl text-lg text-white ${RANG[baho]}`}>{baho}</b>;

export const qoldirganMatni = (q: NonNullable<Natija["qoldirgan"]>): string => [q.sababsiz && `sababsiz ${q.sababsiz}`, q.sababli && `sababli ${q.sababli}`, q.boshqa && `boshqa ${q.boshqa}`, q.kech && `kechikkan ${q.kech}`].filter(Boolean).join(", ");
const Qoldirgan = ({ q }: { q: NonNullable<Natija["qoldirgan"]> }) => <span className={q.sababsiz ? "text-rose-700 dark:text-rose-300" : ""}><span>Qoldirgan dars:</span> <span className="tabular-nums">{qoldirganMatni(q)}</span></span>;

/** "Kundalik 8 / 10", "BSB 42 / 50", "CHSB 34 / 40" */
export function Qismlar({ n }: { n: Natija }) {
  const q = ([["Kundalik", n.fb, 10], ["BSB", n.bsb, n.bsb_max], ["CHSB", n.chsb, 40]] as const).filter(([, v]) => v !== null);
  return <span className="flex flex-wrap gap-x-4 gap-y-0.5 text-sm text-muted-foreground">{q.map(([nom, v, max]) => <span key={nom} className="whitespace-nowrap"><span>{nom}</span> <span className="tabular-nums">{`${v} / ${max}`}</span></span>)}{n.qoldirgan && <Qoldirgan q={n.qoldirgan} />}</span>;
}

// Faqat kundalik baho bo'lsa, u katta raqamning o'zi: pastda takrorlanmaydi
const faqatKundalik = (n: Natija) => n.fb !== null && n.bsb === null && n.chsb === null;

export function FanNatijalar({ fanlar }: { fanlar: FanNatija[] }) {
  const [ochiq, setOchiq] = useState("");
  return (
    <ul className="divide-y">
      {fanlar.map((f) => (
        <li key={f.fan}>
          <button type="button" aria-expanded={ochiq === f.fan} className="block w-full py-3 text-left" onClick={() => setOchiq(ochiq === f.fan ? "" : f.fan)}>
            <span className="flex items-center gap-3">
              <span className="min-w-0 flex-1 break-words font-semibold leading-snug">{f.fan}</span>
              <span className="shrink-0 tabular-nums">{f.mumkin > 0 && <><b className="text-2xl leading-none">{faqatKundalik(f) ? f.fb : f.jami}</b> <span className="text-sm text-muted-foreground">{`/ ${f.mumkin}`}</span></>}</span>
              {f.baho !== null && <BahoKatak baho={f.baho} />}
              <ChevronDown className={`h-5 w-5 shrink-0 text-muted-foreground transition-transform ${ochiq === f.fan ? "rotate-180" : ""}`} />
            </span>
            {f.mumkin > 0 && <span className="my-2 block h-2 overflow-hidden rounded-full bg-muted"><span className="block h-full rounded-full bg-primary" style={{ width: `${f.mumkin ? Math.round((f.jami / f.mumkin) * 100) : 0}%` }} /></span>}
            <Qismlar n={faqatKundalik(f) ? { ...f, fb: null } : f} />
          </button>
          {ochiq === f.fan && (
            <ul className="mb-3 space-y-1.5 rounded-xl bg-muted/50 p-3 text-sm">
              {f.ishlar.map((i, k) => <li key={k} className="flex items-baseline justify-between gap-3"><span className="min-w-0"><span className="font-medium">{TUR[i.tur]}</span> <span className="text-muted-foreground">{uzKun(i.sana)}</span></span><b className="shrink-0 tabular-nums">{`${i.ball} / ${i.max}`}</b></li>)}
            </ul>
          )}
        </li>
      ))}
    </ul>
  );
}
