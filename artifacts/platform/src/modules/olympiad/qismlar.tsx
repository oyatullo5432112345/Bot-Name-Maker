// Olimpiada bo'limidagi oynalar uchun umumiy ko'rinishlar
import type { ReactNode } from "react";
import { Search, type LucideIcon } from "lucide-react";
import { Input } from "@/components/ui/input";
import { MEDAL } from "./olympiad-api";

/** Oynalardagi tanlash maydoni */
export const TANLA = "h-9 w-full min-w-0 rounded-md border bg-background px-3 text-sm";

/** Son maydonidagi yuqori/past tugmachalari yozuvni kesib qo'yadi */
export const SON = "[appearance:textfield] [&::-webkit-inner-spin-button]:appearance-none [&::-webkit-outer-spin-button]:appearance-none";

export function Filtr({ nom, qiymat, tanla, variantlar }: {
  nom: string; qiymat: string; tanla: (v: string) => void; variantlar: (string | number | [string, string])[];
}) {
  return (
    <select aria-label={nom} value={qiymat} onChange={(e) => tanla(e.target.value)}
      className={`h-11 w-full min-w-0 truncate rounded-xl border bg-card px-2.5 text-sm ${qiymat ? "border-primary font-semibold" : "text-muted-foreground"}`}>
      <option value="">{nom}</option>
      {variantlar.map((v) => Array.isArray(v) ? <option key={v[0]} value={v[0]}>{v[1]}</option> : <option key={v} value={v}>{v}</option>)}
    </select>
  );
}

export function Qidiruv({ matn, qiymat, yoz }: { matn: string; qiymat: string; yoz: (v: string) => void }) {
  return (
    <div className="relative min-w-0 flex-1">
      <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
      <Input className="h-11 rounded-xl bg-card pl-9" placeholder={matn} value={qiymat} onChange={(e) => yoz(e.target.value)} />
    </div>
  );
}

const RANG = {
  yashil: "bg-emerald-500/15 text-emerald-700 dark:text-emerald-300",
  sariq: "bg-amber-500/15 text-amber-700 dark:text-amber-300",
  kok: "bg-blue-500/15 text-blue-700 dark:text-blue-300",
  qizil: "bg-red-500/15 text-red-700 dark:text-red-300",
  kulrang: "bg-muted text-muted-foreground",
};
export type Rang = keyof typeof RANG;

export function Nishon({ rang, children }: { rang: Rang; children: ReactNode }) {
  return <span className={`inline-flex items-center gap-1 rounded-lg px-2 py-0.5 text-xs font-semibold ${RANG[rang]}`}>{children}</span>;
}

/** O'rin: birinchi uchtaga medal, qolganlarga raqam */
export function Orin({ orin }: { orin: number | null }) {
  const m = orin ? MEDAL[orin - 1] : undefined;
  return <span className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-muted font-bold tabular-nums ${m ? "text-2xl" : "text-sm text-muted-foreground"}`}>{m ?? orin ?? "—"}</span>;
}

export function Ball({ ball }: { ball: number }) {
  return <span className="shrink-0 text-right text-lg font-extrabold leading-tight tabular-nums text-primary">{ball}<span className="block text-xs font-normal text-muted-foreground">ball</span></span>;
}

export function Sonlar({ qatorlar }: { qatorlar: { icon: LucideIcon; nom: string; son: ReactNode }[] }) {
  return (
    <dl className="grid grid-cols-2 gap-2.5 sm:grid-cols-4">
      {qatorlar.map(({ icon: Icon, nom, son }) => (
        <div key={nom} className="min-w-0 rounded-2xl border bg-card p-3">
          <dt className="flex items-center gap-1.5 text-xs text-muted-foreground"><Icon className="h-4 w-4 shrink-0 text-primary" /> {nom}</dt>
          <dd className="mt-1 break-words text-lg font-bold leading-snug">{son}</dd>
        </div>
      ))}
    </dl>
  );
}

export function Guruh({ nom, children }: { nom: ReactNode; children: ReactNode }) {
  return <section className="space-y-2.5"><h3 className="text-lg font-bold">{nom}</h3>{children}</section>;
}
