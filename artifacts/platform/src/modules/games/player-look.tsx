// Do'kondan olingan bezaklar: ramka, fon, belgi. Profil, tanga va reyting sahifalari shuni ishlatadi.
// Rasmli ramka va fonlar: scripts/blender/bezaklar.py
import type { CSSProperties } from "react";

export interface Look { frame: string | null; bg: string | null; emoji: string | null; boost_until: string | null; pro?: boolean }

const FRAMES: Record<string, string> = {
  oltin: "0 0 0 2px #fde68a, 0 0 0 4px #d97706, 0 0 12px #f59e0b",
  neon: "0 0 0 2px #0f172a, 0 0 0 4px #22d3ee, 0 0 14px #22d3ee",
  olov: "0 0 0 2px #fca5a5, 0 0 0 4px #dc2626, 0 0 14px #f97316",
  qor: "0 0 0 2px #ffffff, 0 0 0 4px #7dd3fc, 0 0 14px #bae6fd",
};
const RASMLI_RAMKA = ["gulchambar", "muz", "atlas", "kosmos", "olmos", "toj"];
const BACKGROUNDS: Record<string, string> = {
  okean: "linear-gradient(120deg, rgba(14,165,233,.38), rgba(30,64,175,.30))",
  binafsha: "linear-gradient(120deg, rgba(168,85,247,.38), rgba(88,28,135,.30))",
  zumrad: "linear-gradient(120deg, rgba(16,185,129,.38), rgba(6,78,59,.30))",
  shafaq: "linear-gradient(120deg, rgba(251,146,60,.40), rgba(225,29,72,.30))",
};
const RASMLI_FON = ["koshin", "atlas", "togtong", "galaktika", "dengiz", "bahor"];
const rasm = (jild: string, nom: string) => `${import.meta.env.BASE_URL}imagine/${jild}/${nom}.webp`;

export const NOMLAR: Record<string, string> = {
  gulchambar: "Dafna", muz: "Muz", atlas: "Atlas", kosmos: "Kosmos", olmos: "Olmos", toj: "Toj", oltin: "Oltin", neon: "Neon", olov: "Olov", qor: "Qor",
  koshin: "Koshin", togtong: "Tog' tongi", galaktika: "Galaktika", dengiz: "Dengiz tubi", bahor: "Bahor", okean: "Okean", binafsha: "Binafsha", zumrad: "Zumrad", shafaq: "Shafaq",
};

export const rasmliRamka = (frame?: string | null): boolean => !!frame && RASMLI_RAMKA.includes(frame);
export const rasmliFon = (bg?: string | null): boolean => !!bg && RASMLI_FON.includes(bg);
export const fonRasmi = (bg: string): string => rasm("fon", bg);
export const frameStyle = (frame?: string | null): CSSProperties => (frame && FRAMES[frame] ? { boxShadow: FRAMES[frame] } : {});
/** Rasmli fon ustidagi yozuv o'qilishi uchun qoraytiriladi va `dark` sinfi bilan ishlatiladi (rasmliFon) */
export const backgroundStyle = (bg?: string | null): CSSProperties => {
  if (rasmliFon(bg)) return { backgroundImage: `linear-gradient(90deg, rgba(6,12,30,.88), rgba(6,12,30,.68) 60%, rgba(6,12,30,.4)), url(${fonRasmi(bg!)})`, backgroundSize: "cover", backgroundPosition: "center", color: "#fff", textShadow: "0 1px 3px rgba(0,0,0,.8)" };
  return bg && BACKGROUNDS[bg] ? { backgroundImage: BACKGROUNDS[bg] } : {};
};

/** Dumaloq suratning ustiga qo'yiladigan rasmli ramka. Ota element `relative` bo'lsin */
export const RamkaRasmi = ({ frame }: { frame?: string | null }) =>
  rasmliRamka(frame) ? <img src={rasm("ramka", frame!)} alt="" aria-hidden className="pointer-events-none absolute left-1/2 top-1/2 h-[142%] w-[142%] max-w-none -translate-x-1/2 -translate-y-1/2" /> : null;

export const ProBelgi = ({ className = "" }: { className?: string }) => (
  <span className={`inline-block shrink-0 rounded-md bg-[linear-gradient(120deg,#fde68a,#f59e0b_55%,#d97706)] px-1.5 py-0.5 align-middle text-[11px] font-black leading-none tracking-wide text-slate-950 [text-shadow:none] ${className}`}>PRO</span>
);
