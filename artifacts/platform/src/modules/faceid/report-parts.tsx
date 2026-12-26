// Hisobotning umumiy bo'laklari: holat belgisi, sanoq kataklari (bosilsa ro'yxat saralanadi), qidiruv va xabarlar.
import { CalendarOff, Loader2, Search } from "lucide-react";
import { Input } from "@/components/ui/input";

export type Rang = "yashil" | "sariq" | "qizil" | "kulrang";
const NUQTA: Record<Rang, string> = { yashil: "bg-emerald-500", sariq: "bg-amber-500", qizil: "bg-rose-500", kulrang: "bg-muted-foreground/50" };
const MATN: Record<Rang, string> = { yashil: "text-emerald-700 dark:text-emerald-400", sariq: "text-amber-700 dark:text-amber-400", qizil: "text-rose-700 dark:text-rose-400", kulrang: "text-muted-foreground" };

export const Holat = ({ nom, rang }: { nom: string; rang: Rang }) => (
  <span className={`inline-flex items-center gap-1.5 font-medium ${MATN[rang]}`}><span aria-hidden className={`h-2 w-2 shrink-0 rounded-full ${NUQTA[rang]}`} />{nom}</span>
);

export const Chiziq = ({ jami, bolaklar }: { jami: number; bolaklar: [Rang, number][] }) => (
  <div aria-hidden className="flex h-2.5 gap-0.5 overflow-hidden rounded-full bg-muted">
    {bolaklar.map(([rang, n]) => n > 0 && jami > 0 && <span key={rang} className={NUQTA[rang]} style={{ width: `${(n / jami) * 100}%` }} />)}
  </div>
);

export type Katak<K extends string> = [kalit: K, nom: string, soni: number, rang?: Rang];
export interface Otish { vaqt: string; tur: string }
/** Kelgan va ketgan vaqtdan tashqari o'tishlar ham bo'lsa, hammasi bir qatorda */
export const Otishlar = ({ l }: { l: Otish[] }) => l.length < 2 ? null : (
  <span className="mt-0.5 block text-[13px] leading-snug tabular-nums text-muted-foreground"><span>{`${l.length} marta o'tdi`}</span>: {l.map((o) => o.vaqt).join(", ")}</span>
);
/** Kelgan yoki ketgan vaqt ustuni */
export const VaqtUstuni = ({ vaqt, rang }: { vaqt: string | null; rang?: Rang }) => (
  <span className={`w-12 shrink-0 text-center text-[15px] font-semibold tabular-nums ${vaqt ? rang ? MATN[rang] : "" : "text-muted-foreground/60"}`}>{vaqt ?? "—"}</span>
);

/** Uch ustunli sanoq. tanla berilmasa, faqat ko'rsatadi */
export function Kataklar<K extends string>({ qator, tanlangan, tanla }: { qator: Katak<K>[]; tanlangan?: K; tanla?: (k: K) => void }) {
  return (
    <div className="grid grid-cols-3 gap-1">
      {qator.map(([k, nom, n, rang]) => {
        const ichi = (
          <>
            <span className="block text-xl font-extrabold tabular-nums">{n}</span>
            <span className={`mt-0.5 block text-[13px] leading-tight ${tanlangan === k ? "" : "text-muted-foreground"}`}>{rang && <span aria-hidden className={`mr-1.5 inline-block h-2 w-2 rounded-full ${NUQTA[rang]}`} />}<span>{nom}</span></span>
          </>
        );
        return tanla
          ? <button key={k} type="button" aria-pressed={tanlangan === k} onClick={() => tanla(k)} className={`min-w-0 touch-manipulation rounded-xl px-1 py-2 text-center transition-colors ${tanlangan === k ? "bg-primary/15 ring-1 ring-inset ring-primary" : "hover:bg-muted"}`}>{ichi}</button>
          : <div key={k} className="min-w-0 px-1 py-2 text-center">{ichi}</div>;
      })}
    </div>
  );
}

export const Qidiruv = ({ qiymat, yoz, nom = "Ism bo'yicha qidirish" }: { qiymat: string; yoz: (v: string) => void; nom?: string }) => (
  <label className="relative block">
    <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
    <Input value={qiymat} onChange={(e) => yoz(e.target.value)} placeholder={nom} className="h-11 rounded-xl pl-9" />
  </label>
);

export const HukmsizKun = ({ nom, izoh }: { nom: string; izoh: string }) => (
  <div role="status" className="flex items-center gap-3 rounded-xl bg-amber-500/15 px-3 py-2.5 text-sm text-amber-900 dark:text-amber-200">
    <CalendarOff className="h-5 w-5 shrink-0" /><p><b>{nom}.</b> <span>{izoh}</span></p>
  </div>
);

export const Kutish = () => <div className="flex justify-center py-12"><Loader2 className="h-7 w-7 animate-spin text-primary" /></div>;
export const Xato = ({ matn }: { matn: string }) => <p role="alert" className="rounded-2xl border border-destructive/40 p-4 text-sm text-destructive">{matn}</p>;
export const KARTA = "overflow-hidden rounded-2xl border bg-card shadow-sm";
