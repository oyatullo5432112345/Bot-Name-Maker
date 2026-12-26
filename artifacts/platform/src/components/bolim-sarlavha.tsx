// Bo'lim sahifalarining umumiy sarlavhasi va bo'sh holati. 
// Haqiqiy joy yoki buyum bo'lsa katta sarlavhada surat turadi (imagine/foto), aks holda stiker. Kichik joylarda doim stiker (imagine/bolim): kichik surat tushunarsiz.
// Manbalari scripts/suratlar-manbasi.md da
import type { ReactNode } from "react";

export type BolimRasm = "jadval" | "baho" | "kutubxona" | "olimpiada" | "kurs" | "monitoring" | "elon" | "video"
  | "xodim" | "sinflar" | "faollik" | "maktablar" | "oyinlar" | "xabar" | "tanga" | "oquvchi" | "emaktab";

const SURATLI = new Set<BolimRasm>(["kutubxona", "sinflar", "maktablar", "oyinlar", "kurs"]);

/** Kichik stiker manzili (tugma va ro'yxatlar uchun) */
export const bolimRasmi = (nom: string) => `${import.meta.env.BASE_URL}imagine/bolim/${nom}.webp`;

export function BolimSarlavha({ rasm, nom, izoh, children }: { rasm: BolimRasm; nom: ReactNode; izoh?: ReactNode; children?: ReactNode }) {
  return (
    <header className="relative isolate flex min-h-32 items-center overflow-hidden rounded-3xl bg-[#0f2a66] py-4 pl-5 pr-3 text-white shadow-lg shadow-blue-950/20 sm:min-h-40 sm:pl-7 sm:pr-6">
      {SURATLI.has(rasm) ? (
        <>
          <img src={`${import.meta.env.BASE_URL}imagine/foto/${rasm}.webp`} alt="" className="absolute inset-y-0 right-0 -z-10 h-full w-[62%] object-cover [mask-image:linear-gradient(90deg,transparent,#000_70%)] sm:w-1/2" />
          <div aria-hidden className="absolute inset-0 -z-10 bg-[linear-gradient(90deg,#0f2a66_38%,rgba(15,42,102,.5)_68%,transparent_88%)] sm:bg-[linear-gradient(90deg,#0f2a66_50%,rgba(15,42,102,.4)_66%,transparent_80%)]" />
        </>
      ) : <div aria-hidden className="absolute -right-8 top-1/2 -z-10 h-64 w-64 -translate-y-1/2 rounded-full bg-[radial-gradient(closest-side,rgba(96,165,250,.5),transparent)]" />}
      <div className="min-w-0 flex-1 [text-shadow:0_1px_8px_rgba(8,20,60,.75)]">
        <h1 className="break-words text-2xl font-extrabold leading-tight tracking-tight sm:text-3xl">{nom}</h1>
        {izoh && <p className="mt-1 text-sm leading-snug text-white/90">{izoh}</p>}
        {children}
      </div>
      {SURATLI.has(rasm) ? <div aria-hidden className="w-24 shrink-0 sm:w-56" />
        : <img src={bolimRasmi(rasm)} alt="" width={112} height={112} className="ml-2 h-20 w-20 shrink-0 object-contain drop-shadow-[0_8px_10px_rgba(4,12,50,.45)] min-[400px]:h-24 min-[400px]:w-24 sm:mr-6 sm:h-28 sm:w-28" />}
    </header>
  );
}

/** Ro'yxat bo'sh bo'lganda kulrang belgi o'rniga shu stiker turadi */
export function BoshRasm({ rasm }: { rasm: BolimRasm }) {
  return <img src={bolimRasmi(rasm)} alt="" width={96} height={96} className="mx-auto mb-3 h-24 w-24 object-contain" />;
}
