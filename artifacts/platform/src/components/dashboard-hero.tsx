// Bosh sahifaning yuqorisi: bitta yaxlit manzara. Salomlashuv, maktab, qishda archazor, Yangi yilgacha vaqt va telefonda sovg'alar tugmasi.
import { useEffect, useState, type ReactNode } from "react";
import { Snowflake } from "lucide-react";
import { ProfilRasmi } from "@/components/profil-rasmi";
import { Sovgalarim } from "@/components/sovgalarim";
import { useMaktabimSurati } from "@/lib/maktab-surati";
import { useSeason } from "@/lib/season";
import { uzDayText } from "@/lib/uz-date";

const A = `${import.meta.env.BASE_URL}imagine/`;

function yangiYilgacha() {
  const now = new Date();
  const ms = Math.max(0, new Date(now.getFullYear() + 1, 0, 1).getTime() - now.getTime());
  return [Math.floor(ms / 86_400_000), Math.floor(ms / 3_600_000) % 24, Math.floor(ms / 60_000) % 60, Math.floor(ms / 1000) % 60] as const;
}

/** Archa o'yinchoqlari: rang, ip uzunligi, yozuv rangi */
const SHARLAR = [
  ["kun", "#ff8f97,#d3202f_48%,#7d0a18", "h-3", "text-white"],
  ["soat", "#fff0b8,#f0b429_48%,#a86a06", "h-6", "text-[#3d2500]"],
  ["daqiqa", "#8fe0b0,#168a50_48%,#07472a", "h-2", "text-white"],
  ["soniya", "#a9d4ff,#2b77e0_48%,#0f3a86", "h-5", "text-white"],
] as const;

function OrqaSanoq() {
  const [vaqt, setVaqt] = useState(yangiYilgacha);
  useEffect(() => {
    const t = setInterval(() => setVaqt(yangiYilgacha()), 1000);
    return () => clearInterval(t);
  }, []);
  if (vaqt[0] > 61) return null; // Bayramgacha uzoq bo'lsa sanalmaydi
  return (
    <div className="mt-3 max-w-xs sm:max-w-sm">
      <h2 className="text-sm font-semibold text-blue-100">Yangi yilgacha</h2>
      <div className="grid grid-cols-4 gap-2 border-t border-white/25 sm:gap-3">
        {SHARLAR.map(([nom, rang, ip, yozuv], i) => (
          <div key={nom} className="flex flex-col items-center">
            <i aria-hidden className={`w-px bg-white/45 ${ip}`} />
            <i aria-hidden className="h-1.5 w-3 rounded-t-sm bg-[linear-gradient(90deg,#8a6a1c,#ffe9a3,#8a6a1c)]" />
            <div className={`grid aspect-square w-full place-content-center rounded-full text-center leading-none shadow-[inset_-5px_-7px_12px_rgba(0,0,0,.28),0_6px_12px_rgba(3,10,35,.45)] ${yozuv}`}
              style={{ backgroundImage: `radial-gradient(circle at 32% 24%,${rang.replaceAll("_", " ")})` }}>
              <b className="text-2xl font-extrabold leading-none tabular-nums sm:text-3xl">{vaqt[i]}</b>
              <span className="mt-0.5 text-[11px] font-semibold sm:text-xs">{nom}</span>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

export interface DashboardHeroProps {
  greeting: string;
  /** Yuqori burchakdagi qo'shimcha tugma (admin maktab ichida turganda: surat qo'yish) */
  burchak?: ReactNode;
  /** Ism ostidagi yorliq: sinf */
  badge?: string | null;
}

export function DashboardHero({ greeting, badge, burchak }: DashboardHeroProps) {
  const { winter, setWinter } = useSeason();
  const surat = useMaktabimSurati();
  const foto = surat && !surat.stiker;

  return (
    <section className="relative isolate overflow-hidden rounded-3xl bg-[linear-gradient(175deg,#0a1a47,#173a86_55%,#4d80cf)] text-white shadow-xl shadow-blue-950/30">
      {foto && <img src={surat.src} alt="" className="absolute right-0 top-0 -z-20 h-48 w-full object-cover object-top [mask-image:linear-gradient(#000_60%,transparent)] md:h-full md:w-3/5 md:[mask-image:linear-gradient(90deg,transparent,#000_35%)]" />}
      {foto && <div aria-hidden className="absolute inset-0 -z-20 hidden md:block md:bg-[linear-gradient(90deg,#0f2966_40%,rgba(15,41,102,.35)_60%,transparent_80%)]" />}
      {!foto && winter && <div aria-hidden className="absolute -z-20 hidden rounded-full md:block bg-[radial-gradient(closest-side,#fffbe8_0_40%,rgba(255,246,214,.3)_43%,transparent)] right-16 top-0 h-56 w-56" />}

      <div className={`flex flex-col p-4 sm:p-6 md:min-h-72 md:max-w-[56%] md:pb-10 md:pt-6 ${foto ? "pt-36" : ""} ${winter ? "" : "min-h-52"}`}>
        <div className="flex items-center gap-3">
        <ProfilRasmi className="h-16 w-16 rounded-full border-[3px] border-white/80 bg-[#2b77e0] text-2xl text-white shadow-lg sm:h-20 sm:w-20" />
        <div className="min-w-0 flex-1">
        <p className="text-sm font-medium text-blue-100 [text-shadow:0_1px_6px_#0a1a47]">{uzDayText()}</p>
        <h1 className="mt-1 break-words pr-9 text-xl font-extrabold leading-[1.15] [text-shadow:0_2px_10px_#0a1a47] min-[360px]:text-[1.4rem] min-[400px]:text-2xl md:pr-0 md:text-3xl">{greeting}</h1>
        </div>
        </div>
        {badge && <span className="mt-2 self-start rounded-full bg-white/20 px-3 py-1 text-sm font-semibold backdrop-blur-sm">{badge}</span>}
        {winter && <OrqaSanoq />}
      </div>

      {/* Suratdagi maktab nomini yopmasin: surat bo'lsa tugmalar pastroqda */}
      <div className={`absolute right-2 flex gap-1.5 ${foto ? "top-[8.25rem] md:bottom-2 md:top-auto" : "top-2"}`}>
        {burchak}
        <button type="button" aria-pressed={winter} onClick={() => setWinter(!winter)} title={winter ? "Qishki bezakni o'chirish" : "Qishki bezakni yoqish"} aria-label="Qishki bezak"
          className={`grid h-11 w-11 place-items-center rounded-full ring-1 ring-white/30 transition active:scale-95 ${winter ? "bg-white text-[#1c4ba8]" : "bg-[#0f2a66]/85 text-white"}`}>
          <Snowflake className="h-5 w-5" />
        </button>
      </div>

      {winter ? (
        <>
          <div aria-hidden className="absolute -bottom-12 -left-[10%] -z-10 hidden h-20 w-[120%] rounded-[50%] bg-[#d5dfe9] md:block" />
          <div aria-hidden className="relative -z-10 -mt-3 md:absolute md:bottom-0 md:right-0 md:mt-0 md:w-[54%] md:[mask-image:linear-gradient(90deg,transparent,#000_16%)]">
            <div className="absolute left-[4%] top-0 -z-10 h-24 w-24 rounded-full bg-[radial-gradient(closest-side,#fffbe8_0_40%,rgba(255,246,214,.3)_43%,transparent)] md:hidden" />
            <img src={`${A}qish/manzara.webp`} alt="" width={1100} height={514} className="block w-full" />
            {surat?.stiker && <img src={surat.src} alt="" className="absolute bottom-[14%] right-[7%] h-[52%] w-auto" />}
          </div>
          <div className="-mt-px bg-[linear-gradient(#d3dadf,#bfd3ee)] px-3 pb-3 md:hidden"><Sovgalarim /></div>
        </>
      ) : surat?.stiker && <img src={surat.src} alt="" className="absolute bottom-3 right-4 -z-10 h-28 w-auto md:right-12 md:h-52" />}
    </section>
  );
}
