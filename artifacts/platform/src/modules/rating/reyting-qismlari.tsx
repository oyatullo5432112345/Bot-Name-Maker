// Reyting ro'yxatlarining umumiy bo'laklari
import type { CSSProperties, ReactNode } from "react";
import { RamkaRasmi, frameStyle, rasmliRamka } from "@/modules/games/player-look";
import { ChevronRight, Loader2 } from "lucide-react";
import { Link } from "wouter";

export const son = (n: number) => n.toLocaleString("ru-RU");

export function Chiplar<T extends string>({ nom, qiymat, variantlar, tanla }: { nom: string; qiymat: T; variantlar: readonly (readonly [T, string])[]; tanla: (v: T) => void }) {
  return (
    <div role="group" aria-label={nom} className="grid auto-cols-fr grid-flow-col gap-2">
      {variantlar.map(([v, matn]) => (
        <button key={v} type="button" aria-pressed={v === qiymat} onClick={() => tanla(v)}
          className={`min-h-11 rounded-xl border px-1.5 text-sm font-semibold leading-tight transition-colors ${v === qiymat ? "border-amber-300 bg-amber-400/20 text-amber-200" : "border-white/15 bg-[#0d1834]/80 text-slate-300 hover:text-white"}`}>{matn}</button>
      ))}
    </div>
  );
}

export const Sarlavha = ({ nom, izoh }: { nom: string; izoh?: string }) => (
  <div><h1 className="text-2xl font-extrabold tracking-tight">{nom}</h1>{izoh && <p className="text-sm text-slate-300">{izoh}</p>}</div>
);

export function Holat({ yuklanmoqda, xato, bosh }: { yuklanmoqda: boolean; xato?: string; bosh: string }) {
  if (yuklanmoqda) return <div className="flex justify-center py-12"><Loader2 className="h-7 w-7 animate-spin text-amber-400" /></div>;
  return <p className="rounded-2xl border border-white/10 bg-[#0d1834]/80 p-8 text-center text-sm text-slate-300">{xato || bosh}</p>;
}

const MEDAL = ["🥇", "🥈", "🥉"];
const CHEGARA = ["border-amber-300/50", "border-slate-300/40", "border-orange-400/40"];

/** Bitta qator. `orin` null — hali tangasi yo'q */
export function Qator({ orin, nom, izoh, qiymat, birlik, men, belgi, href, style, ramka, yonida }: {
  orin: number | null; nom: ReactNode; izoh: ReactNode; qiymat: number; birlik: string; men?: boolean; belgi?: string; href?: string; style?: CSSProperties; ramka?: string | null; yonida?: ReactNode;
}) {
  const ich = (
    <>
      <span className={`relative grid h-10 w-10 shrink-0 place-items-center bg-white/10 text-sm font-bold tabular-nums text-slate-200 ${rasmliRamka(ramka) ? "mx-1.5 my-1 rounded-full" : "rounded-xl"}`} style={frameStyle(ramka)}>
        <RamkaRasmi frame={ramka} />
        {orin === null ? "–" : MEDAL[orin - 1] ? <span className="text-xl" role="img" aria-label={`${orin}-o'rin`}>{MEDAL[orin - 1]}</span> : orin}
      </span>
      <span className="min-w-0 flex-1">
        <span className="flex min-w-0 items-center gap-1.5 font-bold"><span className="truncate">{nom}</span>{men && belgi && <span className="shrink-0 rounded-full bg-amber-400 px-2 py-0.5 text-xs font-bold text-slate-950">{belgi}</span>}</span>
        <span className="block text-[13px] leading-snug text-slate-300">{izoh}{yonida && <span className="ml-1.5 inline-block align-middle">{yonida}</span>}</span>
      </span>
      <span className="shrink-0 text-right"><b className="block text-lg leading-tight tabular-nums text-amber-300">{son(qiymat)}</b><span className="block text-xs text-slate-300">{birlik}</span></span>
      {href && <ChevronRight className="h-5 w-5 shrink-0 text-slate-400" />}
    </>
  );
  const sinf = `flex min-w-0 items-center gap-3 rounded-2xl border px-3 py-2.5 ${men ? "border-amber-300 bg-amber-500/20" : `bg-[#0d1834]/85 ${(orin && CHEGARA[orin - 1]) || "border-white/10"}`}`;
  return href
    ? <Link href={href} className={`${sinf} transition hover:border-amber-300/60 active:scale-[.99] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-300`} style={style}>{ich}</Link>
    : <div className={sinf} style={style}>{ich}</div>;
}
