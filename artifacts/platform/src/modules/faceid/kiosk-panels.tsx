// Kiosk ekranining qismlari: burchak tugmalari, boshlash, yuklash va xato oynasi, e'lon, diagnostika.
import type { ReactNode, Ref } from "react";
import { Loader2, ScanFace, Settings, WifiOff, X, XCircle } from "lucide-react";
import type { Detector } from "@/lib/face";
import { uzDayText } from "@/lib/uz-date";
import { blockedBy, type LastScan, type MatchInfo, type Mode } from "./kiosk-model";

export interface Perf { det: Detector; fps: number; ms: number; faces: number; auto: boolean; match: MatchInfo | null; last: LastScan | null }

const CORNER = "w-11 h-11 rounded-full bg-black/45 text-white flex items-center justify-center backdrop-blur transition hover:bg-black/70";

/** Kamera ustidagi yagona tugmalar: sozlamalar (xiraroq) va yopish */
export function KioskCorners({ onSettings, onExit }: { onSettings: () => void; onExit: () => void }) {
  return (
    <div className="absolute top-0 inset-x-0 z-10 flex justify-between px-4 pt-[max(1rem,env(safe-area-inset-top))]">
      <button onClick={onSettings} className={`${CORNER} opacity-60 hover:opacity-100`} aria-label="Sozlamalar"><Settings className="w-5 h-5" /></button>
      <button onClick={onExit} className={CORNER} aria-label="Yopish"><X className="w-6 h-6" /></button>
    </div>
  );
}

/** Kamera ustidagi soat va sana. Yuz ramkasi yaqinlashsa, katta soat o'rniga burchakda ixcham soat qoladi */
export function KioskClock({ time, compact, ref }: { time: string; compact: boolean; ref: Ref<HTMLDivElement> }) {
  return (
    <div className="pointer-events-none absolute inset-x-16 top-0 pt-[max(1rem,env(safe-area-inset-top))] text-white">
      {/* Katta soat ko'rinmaganda ham joyi saqlanadi: ramka uzoqlashgani shunga qarab bilinadi */}
      <div ref={ref} data-testid="soat" className={`mx-auto w-fit text-center transition-opacity duration-200 [text-shadow:0_2px_12px_rgba(0,0,0,.85),0_0_3px_rgba(0,0,0,.7)] ${compact ? "opacity-0" : ""}`}>
        <div className="text-[clamp(2.5rem,min(13vw,13vh),6.5rem)] font-extrabold leading-none tracking-tight tabular-nums">{time}</div>
        <div className="mt-1 text-[clamp(1rem,min(4.4vw,4.4vh),2rem)] font-semibold leading-tight">{uzDayText()}</div>
      </div>
      {compact && (
        <div data-testid="soat-ixcham" className="absolute left-1 top-[max(1rem,env(safe-area-inset-top))] rounded-2xl bg-black/55 px-3 py-1 leading-tight sm:px-4 sm:py-1.5">
          <div className="text-lg font-bold tabular-nums sm:text-2xl">{time}</div>
          <div className="hidden text-sm sm:block">{uzDayText()}</div>
        </div>
      )}
    </div>
  );
}

/** Faqat internet uzilganda yoki belgilar yuborilayotganda */
export function OfflineNote({ online, pending }: { online: boolean; pending: number }) {
  return (
    <div className="flex items-center justify-center gap-2 rounded-xl bg-amber-400 px-3 py-2 text-sm font-semibold text-black">
      <WifiOff className="w-4 h-4 shrink-0" />
      {online ? `${pending} ta belgi yuborilmoqda…` : pending ? `Internet yo'q. ${pending} ta belgi saqlandi` : "Internet yo'q"}
    </div>
  );
}

/** Sinov ko'rsatkichlari: Sozlamalardagi "Diagnostika" yoqilganda chiqadi */
export function Diagnostics({ perf }: { perf: Perf }) {
  const { match, last } = perf;
  const why = match && blockedBy(match);
  const tone = (good: boolean) => (good ? "text-emerald-300" : "text-rose-300");
  return (
    <div data-testid="diagnostika" className="flex flex-wrap justify-center gap-x-3 gap-y-0.5 rounded-xl bg-black/75 px-3 py-2 text-xs text-slate-200 tabular-nums">
      <span>{perf.det === "ssd" ? "Aniq" : perf.auto ? "Tez (avto)" : "Tez"}</span>
      {perf.fps > 0 && <span>{perf.fps} kadr/s · {perf.ms} ms</span>}
      <span>{perf.faces} yuz</span>
      {match && <span className={tone(match.dist < match.th)}>masofa {match.dist.toFixed(2)} / {match.th.toFixed(2)}</span>}
      {match && Number.isFinite(match.gap) && <span className={tone(match.gap > match.margin)}>farq {match.gap.toFixed(2)} / {match.margin.toFixed(2)}</span>}
      {why && <span className="text-rose-300">{why}</span>}
      {last && <span>vaqt <b className="text-white">{last.ms} ms</b> · {last.frames} kadr · masofa {last.dist.toFixed(2)}</span>}
    </div>
  );
}

const MAIN_BUTTON = "mt-6 w-full rounded-xl bg-cyan-400 py-4 text-lg font-bold text-[#05070F] transition hover:bg-cyan-300";

/** Kamera ochilmagan paytdagi oyna */
export function KioskCard({ children }: { children: ReactNode }) {
  return (
    <div className="absolute inset-0 flex items-center justify-center p-4">
      <div className="max-w-sm w-full rounded-2xl bg-[#0D1430] border border-white/10 p-6 text-center">{children}</div>
    </div>
  );
}

/** "Modellar: 2/3 · yuz nuqtalari" dan faqat hisob ko'rsatiladi */
export function LoadingPanel({ progress }: { progress: string }) {
  const step = /\d+\/\d+/.exec(progress)?.[0];
  return (
    <>
      <Loader2 className="w-10 h-10 mx-auto animate-spin text-cyan-400" />
      <div className="mt-4 text-xl font-semibold">Yuklanmoqda…{step && ` ${step}`}</div>
      <div className="mt-1 text-sm text-slate-300">Birinchi marta biroz uzoqroq</div>
    </>
  );
}

export function ErrorPanel({ error }: { error: string }) {
  return (
    <>
      <XCircle className="w-10 h-10 mx-auto text-red-400" />
      <div className="mt-4 text-xl font-semibold">{error}</div>
      <button onClick={() => window.location.reload()} className={MAIN_BUTTON}>Qayta urinish</button>
    </>
  );
}

export function StartPanel({ enrolled, mode, onStart }: { enrolled: number; mode: Mode; onStart: () => void }) {
  return (
    <>
      <ScanFace className="w-12 h-12 mx-auto text-cyan-400" />
      <div className="mt-4 text-2xl font-bold">Face ID tayyor</div>
      <div className="mt-1 text-slate-300">{enrolled} ta o'quvchi{mode !== "auto" && ` · faqat ${mode === "in" ? "keldi" : "ketdi"}`}</div>
      <div className="mt-3 text-sm text-slate-400">Yuz balandligida, yorug' joyga qo'ying</div>
      <button onClick={onStart} className={MAIN_BUTTON}>Boshlash</button>
    </>
  );
}

/** "Darslar boshlandi" — skaner bir necha soniya to'xtab turganda */
export function AnnounceScreen({ text }: { text: string }) {
  return (
    <div className="absolute inset-0 z-20 flex items-center justify-center bg-black/75 backdrop-blur">
      <div className="text-center px-8">
        <div className="text-4xl sm:text-6xl font-bold">{text}</div>
      </div>
    </div>
  );
}
