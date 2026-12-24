// Bo'lim sahifalarining umumiy sarlavhasi va bo'sh holati. 3D belgilar: scripts/blender/bolimlar.py
import type { ReactNode } from "react";

export type BolimRasm = "jadval" | "baho" | "kutubxona" | "olimpiada" | "kurs" | "monitoring" | "elon" | "video"
  | "xodim" | "sinflar" | "faollik" | "maktablar" | "oyinlar" | "xabar" | "tanga" | "oquvchi";

/** Bo'lim rasmi manzili. Maktablar rasmi SVG (scripts/maktab-rasmi.mjs) */
export const bolimRasmi = (nom: string) => `${import.meta.env.BASE_URL}imagine/bolim/${nom}.${nom === "maktablar" ? "svg" : "webp"}`;
const manzil = (r: BolimRasm) => (r === "oquvchi" ? `${import.meta.env.BASE_URL}imagine/kirish/sumka.webp` : bolimRasmi(r));

export function BolimSarlavha({ rasm, nom, izoh, children }: { rasm: BolimRasm; nom: ReactNode; izoh?: ReactNode; children?: ReactNode }) {
  return (
    <header className="relative flex min-h-28 items-center gap-3 overflow-hidden rounded-3xl bg-[linear-gradient(120deg,#12308f,#1d4fd0_65%,#2f7be6)] py-4 pl-5 pr-3 text-white shadow-lg shadow-blue-950/20 sm:pl-7 sm:pr-6">
      <div aria-hidden className="absolute -right-10 top-1/2 h-56 w-56 -translate-y-1/2 rounded-full bg-[radial-gradient(closest-side,rgba(160,215,255,.45),transparent)]" />
      <div className="relative min-w-0 flex-1">
        <h1 className="break-words text-2xl font-extrabold leading-tight tracking-tight sm:text-3xl">{nom}</h1>
        {izoh && <p className="mt-1 text-sm leading-snug text-white/85">{izoh}</p>}
        {children}
      </div>
      <img src={manzil(rasm)} alt="" width={96} height={96} className="relative h-24 w-24 shrink-0 object-contain drop-shadow-[0_8px_10px_rgba(4,12,50,.35)] sm:h-28 sm:w-28" />
    </header>
  );
}

/** Ro'yxat bo'sh bo'lganda kulrang belgi o'rniga shu rasm turadi */
export function BoshRasm({ rasm }: { rasm: BolimRasm }) {
  return <img src={manzil(rasm)} alt="" width={96} height={96} className="mx-auto mb-3 h-24 w-24 object-contain" />;
}
