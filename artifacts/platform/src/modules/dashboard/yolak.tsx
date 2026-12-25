// Bosh sahifadagi rangli chorlov kartasi: Face ID, sertifikat, 31-dekabr sovg'asi. Telefonda ikkitasi bir qatorda turadi.
import type { ReactNode } from "react";
import { Link } from "wouter";

const RANG = {
  kok: "from-[#1f86e8] to-[#1546a0]",
  siyoh: "from-[#7a5af0] to-[#4326a3]",
  yashil: "from-[#1b9a63] to-[#0b5a3b]",
};

export function Yolak({ href, nom, izoh, rasm, rang }: { href: string; nom: string; izoh: string; rasm: ReactNode; rang: keyof typeof RANG }) {
  return (
    <Link href={href} className={`relative flex min-h-32 min-w-0 shrink grow basis-[calc(50%-.375rem)] flex-col justify-end overflow-hidden rounded-2xl bg-gradient-to-br p-3.5 text-white shadow-lg shadow-blue-950/20 transition hover:brightness-110 active:scale-[.98] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring md:basis-[20%] ${RANG[rang]}`}>
      <span aria-hidden className="absolute -right-8 -top-10 h-32 w-32 rounded-full bg-white/15" />
      <span className="absolute right-2.5 top-2.5">{rasm}</span>
      <span className="pt-14 text-base font-extrabold leading-tight">{nom}</span>
      <span className="mt-0.5 text-[13px] leading-snug text-white/90">{izoh}</span>
    </Link>
  );
}
