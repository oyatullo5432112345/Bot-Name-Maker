import { useState, useEffect, type ReactNode } from "react";
import { Link } from "wouter";
import { ChevronRight, ScanFace } from "lucide-react";
import { Sovgalarim } from "@/components/sovgalarim";
import { useSeason } from "@/lib/season";
import { useMaktabimSurati } from "@/lib/maktab-surati";
import { uzDayText } from "@/lib/uz-date";

const A = "/imagine/";
const ikki = (n: number) => String(n).padStart(2, "0");

// Yangi yilgacha jonli orqama-sanoq (Kun, Soat, Daqiqa, Soniya)
function useNewYearCountdown() {
  const getDiff = () => {
    const now = new Date();
    const ny = new Date(now.getFullYear() + 1, 0, 1, 0, 0, 0);
    const diff = Math.max(0, ny.getTime() - now.getTime());
    return {
      days: Math.floor(diff / 86400000),
      hours: Math.floor((diff % 86400000) / 3600000),
      minutes: Math.floor((diff % 3600000) / 60000),
      seconds: Math.floor((diff % 60000) / 1000),
    };
  };

  const [time, setTime] = useState(getDiff);

  useEffect(() => {
    const timer = setInterval(() => setTime(getDiff()), 1000);
    return () => clearInterval(timer);
  }, []);

  return time;
}

export interface DashboardHeroProps {
  greeting: string;
  canUseFaceId: boolean;
  faceIdHref: string;
  faceIdSub: string;
  /** Suratning burchagidagi tugma (admin maktab ichida turganda) */
  burchak?: ReactNode;
  /** Ism ostidagi yorliq: sinf yoki maktab */
  badge?: string | null;
  /** Salomlashuv ostida: o'quvchida tanga kartasi */
  aside?: ReactNode;
}

export function DashboardHero({
  greeting,
  badge,
  burchak,
  canUseFaceId,
  faceIdHref,
  faceIdSub,
  aside,
}: DashboardHeroProps) {
  const { winter, setWinter } = useSeason();
  const surat = useMaktabimSurati();
  const { days, hours, minutes, seconds } = useNewYearCountdown();

  return (
    <div className="relative space-y-3.5 overflow-hidden rounded-[24px] border border-white/10 bg-gradient-to-b from-[#0f1f42] via-[#091226] to-[#070d1d] p-3.5 sm:p-4 shadow-xl">
      {/* Salomlashuv va maktab rasmi */}
      <div className="relative isolate z-[2] flex min-h-32 items-center gap-1 overflow-hidden rounded-[18px] bg-[#0f2a66] py-2 pl-4 pr-1 [text-shadow:0_1px_8px_rgba(8,20,60,.8)] sm:min-h-48 sm:pl-6">
        {surat && !surat.stiker && (
          <>
            <img src={surat.src} alt="" className="absolute inset-y-0 right-0 -z-10 h-full w-[68%] object-cover object-right-top [mask-image:linear-gradient(90deg,transparent,#000_45%)] sm:w-1/2" />
            <div aria-hidden className="absolute inset-0 -z-10 bg-[linear-gradient(90deg,#0f2a66_32%,rgba(15,42,102,.4)_60%,transparent_78%)] sm:bg-[linear-gradient(90deg,#0f2a66_50%,rgba(15,42,102,.4)_66%,transparent_80%)]" />
          </>
        )}
        <div className="min-w-0 flex-1 py-2">
          <p className="text-sm font-medium text-blue-100">{uzDayText()}</p>
          <h1 className="mt-1 break-words text-base font-extrabold leading-tight text-white min-[360px]:text-xl sm:text-3xl">{greeting}</h1>
          {badge && <span className="mt-2 inline-block rounded-full bg-white/20 px-3 py-1 text-sm font-semibold text-white">{badge}</span>}
        </div>
        {surat?.stiker && <img src={surat.src} alt="" className="mb-1 h-14 w-auto shrink-0 self-end min-[400px]:h-20 sm:mb-2 sm:mr-4 sm:h-36" />}
        {winter && <img src={A + "qish/archa.webp"} alt="" className="-mr-5 h-20 w-auto shrink-0 self-end min-[400px]:-mr-7 min-[400px]:h-24 sm:h-36" />}
        {burchak}
      </div>
      {/* Kartalar ro'yxati */}
      <div className="relative z-[2] grid grid-cols-1 gap-3 md:grid-cols-2 lg:auto-cols-fr lg:grid-cols-none lg:grid-flow-col max-lg:md:[&>*:last-child:nth-child(odd)]:col-span-2">
        {aside}
        {/* Yangi yilgacha qolgan vaqt va qishki bezakni yoqish-o'chirish */}
        <section className="relative isolate flex min-h-40 flex-col justify-between overflow-hidden rounded-2xl bg-[linear-gradient(160deg,#132a63,#24509c_60%,#5d8fd0)] p-4 text-white">
          <div aria-hidden className="absolute -right-6 -top-8 -z-10 h-44 w-44 rounded-full bg-[radial-gradient(closest-side,#fffbe8_0_44%,rgba(255,246,214,.35)_46%,transparent)] sm:right-4" />
          <div aria-hidden className="absolute -bottom-12 -left-[40%] -z-10 h-[11rem] w-[180%] md:h-[6.5rem] rounded-[50%] bg-[linear-gradient(#fff,#dbe9fb)]" />
          <div className="min-w-0 pr-32">
            <h2 className="whitespace-nowrap text-sm font-semibold text-blue-100">Yangi yilgacha</h2>
            <p className="mt-0.5 whitespace-nowrap font-extrabold leading-none tabular-nums"><span className="text-4xl">{days}</span> <span className="text-xl">kun</span></p>
            <p className="mt-1.5 whitespace-nowrap text-sm font-semibold tabular-nums text-blue-50">{hours} soat {ikki(minutes)}:{ikki(seconds)}</p>
          </div>
          {winter && (
            <button type="button" onClick={() => window.dispatchEvent(new Event("talim:qorbobo"))} aria-label="Qorboboni chaqirish"
              className="absolute right-2 top-5 w-36 transition-transform active:scale-95 min-[400px]:w-40 sm:right-6">
              <img src={A + "qorbobo.webp"} alt="" className="w-full drop-shadow-[0_6px_8px_rgba(8,20,60,.45)]" />
            </button>
          )}
          {winter && <div className="mt-7 md:hidden"><Sovgalarim /></div>}
          <button type="button" onClick={() => setWinter(!winter)} className="-mb-3.5 mt-1 min-h-11 md:mt-3 self-start text-sm font-semibold text-[#173a7a]">
            {winter ? "Qishki bezakni o‘chirish" : "Qishki bezakni yoqish"}
          </button>
        </section>
        {winter && <Sovgalarim karta />}

        {canUseFaceId && (
          <Link href={faceIdHref} className="flex items-center gap-3 rounded-2xl border border-white/10 bg-white/[.06] p-4 text-white transition-colors hover:border-sky-400/60">
            <span className="grid h-14 w-14 shrink-0 place-items-center rounded-2xl bg-[linear-gradient(145deg,#38bdf8,#2563eb)] shadow-lg shadow-blue-950/40"><ScanFace className="h-8 w-8" strokeWidth={1.8} /></span>
            <span className="min-w-0 flex-1">
              <span className="block text-lg font-bold leading-tight">Face ID</span>
              <span className="mt-0.5 block text-sm leading-snug text-slate-300">{faceIdSub}</span>
            </span>
            <ChevronRight className="h-5 w-5 shrink-0 text-slate-400" />
          </Link>
        )}
      </div>
    </div>
  );
}
