import { useState, useEffect, type ReactNode } from "react";
import { Link } from "wouter";
import { ChevronRight } from "lucide-react";
import { useSeason } from "@/lib/season";
import { maktabimSurati } from "@/lib/maktab-surati";
import { uzDayText } from "@/lib/uz-date";

const A = "/imagine/";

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

// Neon chegara + muzli shaffof effekt
function Neon({
  children,
  from,
  to,
  className = "",
}: {
  children: ReactNode;
  from: string;
  to: string;
  className?: string;
}) {
  return (
    <div
      className={`relative rounded-[20px] p-[1.5px] transition-transform active:scale-[0.99] ${className}`}
      style={{
        background: `linear-gradient(125deg, ${from}, ${to}, ${from})`,
        boxShadow: `0 8px 22px -8px ${from}`,
      }}
    >
      <div
        className="relative h-full overflow-hidden rounded-[18.5px] bg-[#0b1530]/92 backdrop-blur-md"
        style={{
          boxShadow: "inset 0 0 18px rgba(186, 230, 253, 0.14)",
        }}
      >
        {children}
      </div>
    </div>
  );
}

export interface DashboardHeroProps {
  greeting: string;
  canUseFaceId: boolean;
  faceIdHref: string;
  faceIdSub: string;
  /** Ism ostidagi yorliq: sinf yoki maktab */
  badge?: string | null;
  /** Salomlashuv ostida: o'quvchida tanga kartasi */
  aside?: ReactNode;
}

export function DashboardHero({
  greeting,
  badge,
  canUseFaceId,
  faceIdHref,
  faceIdSub,
  aside,
}: DashboardHeroProps) {
  const { winter, setWinter } = useSeason();
  const surat = maktabimSurati();
  const { days, hours, minutes, seconds } = useNewYearCountdown();

  const countdownUnits = [
    { val: days, label: "kun" },
    { val: hours, label: "soat" },
    { val: minutes, label: "daq" },
    { val: seconds, label: "son" },
  ];

  return (
    <div className="relative space-y-3.5 overflow-hidden rounded-[24px] border border-white/10 bg-gradient-to-b from-[#0f1f42] via-[#091226] to-[#070d1d] p-3.5 sm:p-4 shadow-xl">
      {/* Salomlashuv va maktab rasmi */}
      <div className="relative isolate z-[2] flex min-h-32 items-center gap-1 overflow-hidden rounded-[18px] bg-[#0f2a66] py-2 pl-4 pr-1 [text-shadow:0_1px_8px_rgba(8,20,60,.8)] sm:min-h-48 sm:pl-6">
        {!surat.stiker && (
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
        {surat.stiker && <img src={surat.src} alt="" className="mb-1 h-14 w-auto shrink-0 self-end min-[400px]:h-20 sm:mb-2 sm:mr-4 sm:h-36" />}
        {winter && <img src={A + "qish/archa.webp"} alt="" className="-mr-5 h-20 w-auto shrink-0 self-end min-[400px]:-mr-7 min-[400px]:h-24 sm:h-36" />}
      </div>
      {/* Kartalar ro'yxati */}
      <div className="relative z-[2] grid grid-cols-1 gap-3 lg:auto-cols-fr lg:grid-cols-none lg:grid-flow-col">
        {aside}
        {/* 1. Qishki mavsum (Chapda Qorbobo, O'ngda muzli orqama-sanoq) */}
        {winter !== undefined && (
          <Neon
            from={winter ? "#38bdf8" : "#334155"}
            to={winter ? "#e879f9" : "#475569"}
          >
            <div className="relative p-3.5 sm:p-4">
              <div className="flex items-center justify-between gap-3">
                <button
                  type="button"
                  onClick={() => window.dispatchEvent(new Event("talim:qorbobo"))}
                  disabled={!winter}
                  className="h-20 w-20 shrink-0 overflow-hidden rounded-xl border border-sky-300/20 bg-sky-500/10 p-1 transition-transform active:scale-95 sm:h-24 sm:w-24"
                >
                  <img
                    src={A + "qorbobo.webp"}
                    alt="Qorboboni chaqirish"
                    className="h-full w-full object-contain"
                  />
                </button>

                <div className="min-w-0 flex-1">
                  <div className="mb-2 flex items-center justify-between gap-1">
                    <span
                      className="text-xs font-extrabold uppercase tracking-wider sm:text-xs"
                      style={{
                        background:
                          "linear-gradient(180deg, #ffffff 15%, #bae6fd 55%, #38bdf8 100%)",
                        WebkitBackgroundClip: "text",
                        WebkitTextFillColor: "transparent",
                        filter: "drop-shadow(0 0 8px rgba(56,189,248,0.45))",
                      }}
                    >
                      ❄️ Yangi yilgacha qoldi:
                    </span>
                  </div>

                  <div className="grid grid-cols-4 gap-1.5">
                    {countdownUnits.map(({ val, label }) => (
                      <div
                        key={label}
                        className="flex flex-col items-center justify-center rounded-lg border border-sky-200/35 bg-gradient-to-b from-sky-200/20 via-sky-400/10 to-slate-900/60 py-2 backdrop-blur-md"
                        style={{
                          boxShadow:
                            "inset 0 1px 4px rgba(255,255,255,0.4), 0 4px 10px rgba(0,0,0,0.25)",
                        }}
                      >
                        <span
                          className="text-lg font-black leading-none tabular-nums sm:text-xl"
                          style={{
                            background:
                              "linear-gradient(180deg, #ffffff 20%, #bae6fd 65%, #7dd3fc 100%)",
                            WebkitBackgroundClip: "text",
                            WebkitTextFillColor: "transparent",
                            filter:
                              "drop-shadow(0 2px 6px rgba(56,189,248,0.6))",
                          }}
                        >
                          {String(val).padStart(2, "0")}
                        </span>
                        <span className="mt-0.5 text-[11px] font-bold uppercase tracking-tight text-sky-200/90 sm:text-[10px]">
                          {label}
                        </span>
                      </div>
                    ))}
                  </div>
                </div>
              </div>

              <div className="mt-3 flex items-center justify-between border-t border-white/10 pt-2">
                <span className="text-xs font-semibold text-sky-200/85">
                  🎄 Qishki mavsum
                </span>
                <button
                  type="button"
                  onClick={() => setWinter(!winter)}
                  className="-my-2 min-h-11 text-sm font-medium text-sky-300 transition-colors hover:text-sky-200"
                >
                  {winter ? "Qishki bezakni o‘chirish" : "Qishki bezakni yoqish"}
                </button>
              </div>
            </div>
          </Neon>
        )}

        {/* 2. Face ID (Ixchamroq) */}
        {canUseFaceId && (
          <Link href={faceIdHref} className="block">
            <Neon from="#22d3ee" to="#6366f1" className="h-full cursor-pointer">
              <div className="relative flex h-full items-center gap-3 px-3.5 py-2.5 sm:px-4 sm:py-3">
                <img
                  src={A + "face-id.png"}
                  alt=""
                  aria-hidden
                  className="h-12 w-12 shrink-0 rounded-xl object-contain mix-blend-lighten sm:h-14 sm:w-14"
                />
                <div className="min-w-0 flex-1">
                  <div className="text-base font-bold text-white sm:text-lg">Face ID</div>
                  <p className="mt-0.5 line-clamp-1 text-xs leading-snug text-slate-300 sm:text-sm">
                    {faceIdSub}
                  </p>
                </div>
                <ChevronRight className="h-5 w-5 shrink-0 text-slate-400" />
              </div>
            </Neon>
          </Link>
        )}
      </div>
    </div>
  );
}
