// Bosh sahifadagi rangli chorlov kartasi: Face ID, sertifikat, 31-dekabr sovg'asi. Telefonda har biri to'liq qatorda turadi.
import type { ReactNode } from "react";
import { Link } from "wouter";

const RANG = {
  kok: "from-[#1f86e8] to-[#1546a0]",
  siyoh: "from-[#7a5af0] to-[#4326a3]",
  yashil: "from-[#1b9a63] to-[#0b5a3b]",
};

export function Yolak({ href, nom, izoh, rasm, rang, yangi }: { href: string; nom: string; izoh: string; rasm: ReactNode; rang: keyof typeof RANG; /** Hali ochilmagan yangi bo'lim */ yangi?: boolean }) {
  return (
    <Link href={href} className={`relative flex min-h-[4.5rem] min-w-0 shrink grow basis-full items-center overflow-hidden rounded-2xl bg-gradient-to-br pl-4 pr-3 text-white shadow-lg shadow-blue-950/20 transition hover:brightness-110 active:scale-[.98] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring md:basis-[40%] lg:basis-[20%] ${RANG[rang]}`}>
      <span aria-hidden className="absolute -right-6 top-1/2 h-40 w-40 -translate-y-1/2 rounded-full bg-[radial-gradient(closest-side,rgba(255,255,255,.35),transparent)]" />
      <span className="min-w-0 flex-1 py-2.5">
        <span className="block text-base font-extrabold leading-tight"><span>{nom}</span>{yangi && <span className="ml-2 inline-block rounded-full bg-amber-300 px-2 py-0.5 align-[1px] text-xs font-bold leading-tight text-slate-900">Yangi</span>}</span>
        <span className="mt-0.5 block text-[13px] leading-snug text-white/90">{izoh}</span>
      </span>
      <span className="relative h-16 w-16 shrink-0 drop-shadow-[0_8px_8px_rgba(0,0,0,.3)]">{rasm}</span>
    </Link>
  );
}
