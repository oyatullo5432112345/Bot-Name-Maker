// Kiosk ekranining qismlari: yuqori panel, boshlash oynasi, e'lon va so'nggi harakatlar tasmasi.
import {
  ArrowDownLeft, ArrowUpRight, DoorOpen, LogIn, LogOut, ScanFace, SwitchCamera, Users, Volume2, VolumeX, Zap,
} from "lucide-react";
import type { Detector } from "@/lib/face";
import { uzDayText } from "@/lib/uz-date";
import { blockedBy, PRECISION, shortName, type KioskEvent, type LastScan, type MatchInfo, type Mode, type Precision } from "./kiosk-model";

const MODES: [Mode, string][] = [["auto", "AVTO"], ["in", "KELDI"], ["out", "KETDI"]];

export interface Perf { det: Detector; fps: number; ms: number; faces: number; auto: boolean; match: MatchInfo | null; last: LastScan | null }

export function KioskTopBar(p: {
  running: boolean;
  clock: string;
  counts: { arrived: number; left: number; enrolled: number };
  voice: boolean;
  cameras: { deviceId: string; label: string }[];
  camId: string;
  mode: Mode;
  perf: Perf;
  onMode: (m: Mode) => void;
  onToggleVoice: () => void;
  onPickCamera: (id: string) => void;
  onSwitchCamera: () => void;
  onToggleDetector: () => void;
  onExit: () => void;
}) {
  return (
    <div className="absolute top-0 inset-x-0 px-4 sm:px-8 pt-4 space-y-3">
      <div className="flex items-center justify-between gap-3">
        <div className="flex items-center gap-3 min-w-0">
          <div className="w-11 h-11 rounded-xl bg-gradient-to-br from-cyan-400 to-violet-500 flex items-center justify-center shrink-0">
            <ScanFace className="w-6 h-6 text-[#05070F]" />
          </div>
          <div className="min-w-0">
            <div className="text-sm sm:text-base font-bold tracking-[0.2em]">FACE ID</div>
            <div className="text-xs sm:text-sm text-slate-300 truncate">{uzDayText()}</div>
          </div>
        </div>
        <div className="flex items-center gap-2 sm:gap-4">
          <div className="text-right">
            <div className="text-2xl sm:text-4xl font-bold tabular-nums leading-none">{p.clock}</div>
            <div className="text-xs sm:text-sm text-slate-300 mt-1 flex items-center justify-end gap-3">
              <span className="flex items-center gap-1"><LogIn className="w-4 h-4 text-emerald-400" /><b className="text-white">{p.counts.arrived}</b></span>
              <span className="flex items-center gap-1"><DoorOpen className="w-4 h-4 text-sky-400" /><b className="text-white">{p.counts.left}</b></span>
              <span className="text-slate-400">/ {p.counts.enrolled}</span>
            </div>
          </div>
          <button onClick={p.onToggleVoice} className="w-10 h-10 rounded-full bg-white/10 hover:bg-white/20 flex items-center justify-center" title={p.voice ? "Ovozni o'chirish" : "Ovozni yoqish"}>
            {p.voice ? <Volume2 className="w-5 h-5" /> : <VolumeX className="w-5 h-5 text-slate-400" />}
          </button>
          {p.running && p.cameras.length > 1 && (
            <select
              value={p.camId}
              onChange={(e) => p.onPickCamera(e.target.value)}
              title="Kamerani tanlash (veb-kamera)"
              className="h-10 max-w-[9rem] rounded-full bg-white/10 hover:bg-white/20 text-white text-xs px-3 border border-white/10 outline-none cursor-pointer"
            >
              {p.cameras.map((c) => (
                <option key={c.deviceId} value={c.deviceId} className="bg-[#05070F] text-white">{c.label}</option>
              ))}
            </select>
          )}
          {p.running && (
            <button onClick={p.onSwitchCamera} className="w-10 h-10 rounded-full bg-white/10 hover:bg-white/20 flex items-center justify-center" title="Old/orqa kamera">
              <SwitchCamera className="w-5 h-5" />
            </button>
          )}
          <button onClick={p.onExit} className="w-10 h-10 rounded-full bg-white/10 hover:bg-white/20 flex items-center justify-center" title="Chiqish">
            <LogOut className="w-5 h-5" />
          </button>
        </div>
      </div>
      <div className="flex flex-wrap items-center justify-center gap-2">
        <div className="inline-flex rounded-full bg-black/50 border border-white/10 p-1 backdrop-blur">
          {MODES.map(([m, label]) => (
              <button
                key={m}
                onClick={() => p.onMode(m)}
                className={`px-3 sm:px-4 py-1.5 rounded-full text-xs sm:text-sm font-bold tracking-wider transition ${
                  p.mode === m ? "bg-white text-[#05070F]" : "text-slate-300 hover:text-white"
                }`}
              >
                {label}
              </button>
            ))}
        </div>
        {p.running && (
          <button
            onClick={p.onToggleDetector}
            className="inline-flex items-center gap-2 rounded-full bg-black/50 border border-white/10 px-3 py-1.5 text-xs sm:text-sm text-slate-200 backdrop-blur"
            title="Aniq rejim — ko'p yuz va yon tomondan; Tez rejim — sekin telefonlar uchun"
          >
            <Zap className={`w-4 h-4 ${p.perf.det === "ssd" ? "text-cyan-300" : "text-amber-300"}`} />
            <span className="font-semibold">{p.perf.det === "ssd" ? "Aniq" : p.perf.auto ? "Tez (avto)" : "Tez"}</span>
            {p.perf.fps > 0 && <span className="text-slate-400 tabular-nums">{p.perf.fps} kadr/s · {p.perf.ms} ms</span>}
            <span className="flex items-center gap-1 text-slate-300 tabular-nums"><Users className="w-3.5 h-3.5" />{p.perf.faces}</span>
            {p.perf.match && (
              <span className={`tabular-nums ${p.perf.match.dist < p.perf.match.th ? "text-emerald-300" : "text-rose-300"}`} title="Eng yaqin masofa / chegara">
                masofa {p.perf.match.dist.toFixed(2)} / {p.perf.match.th.toFixed(2)}
              </span>
            )}
          </button>
        )}
        {p.running && (p.perf.match || p.perf.last) && <Measures match={p.perf.match} last={p.perf.last} />}
      </div>
    </div>
  );
}

/** Sinov ko'rsatkichlari: 1- va 2-o'rin farqi, kadr nega o'tmadi, oxirgi tanish vaqti */
function Measures({ match, last }: { match: MatchInfo | null; last: LastScan | null }) {
  const why = match && blockedBy(match);
  return (
    <div className="inline-flex flex-wrap items-center justify-center gap-x-3 rounded-2xl bg-black/50 border border-white/10 px-3 py-1.5 text-xs sm:text-sm text-slate-200 tabular-nums backdrop-blur">
      {match && Number.isFinite(match.gap) && (
        <span className={match.gap > match.margin ? "text-emerald-300" : "text-rose-300"} title="Ikkinchi eng yaqin odamgacha farq / kerakli farq">
          farq {match.gap.toFixed(2)} / {match.margin.toFixed(2)}
        </span>
      )}
      {why && <span className="text-rose-300">{why}</span>}
      {last && (
        <span title="Yuz topilgandan tasdiqlangunga qadar">
          vaqt <b className="text-white">{last.ms} ms</b> · {last.frames} kadr · masofa {last.dist.toFixed(2)}
        </span>
      )}
    </div>
  );
}

export function StartPanel({ enrolled, lateAfter, minStay, precision, onPrecision, onStart }: {
  enrolled: number; lateAfter: string; minStay: number; precision: Precision;
  onPrecision: (k: Precision) => void; onStart: () => void;
}) {
  return (
  <>
    <ScanFace className="w-14 h-14 mx-auto text-cyan-400" />
    <div className="mt-4 text-2xl font-bold">Face ID tayyor</div>
    <div className="mt-2 text-slate-300">
      {enrolled} ta o'quvchi · kech qolish {lateAfter} dan keyin
    </div>
    <div className="mt-4 text-sm text-slate-400 text-left space-y-1">
      <div>• Bir vaqtda <b className="text-slate-200">bir nechta o'quvchi</b> o'tsa ham har birini taniydi</div>
      <div>• <b className="text-slate-200">AVTO</b>: kelganda — KELDI, {minStay} daqiqadan keyin — KETDI</div>
      <div>• Telefonni o'quvchilar <b className="text-slate-200">yuradigan yo'lga qaratib</b>, 1–3 m oldinga, yuz balandligiga qo'ying</div>
      <div>• Yorug' joy, orqada deraza bo'lmasin; quvvatga ulang</div>
    </div>

    {/* Aniqlik darajasi — maktab miqyosida xatoni kamaytirish */}
    <div className="mt-5 text-left">
      <div className="text-xs font-semibold text-slate-400 mb-1.5">Aniqlik darajasi</div>
      <div className="grid grid-cols-3 gap-2">
        {(Object.keys(PRECISION) as Precision[]).map((k) => (
          <button
            key={k}
            onClick={() => onPrecision(k)}
            className={`rounded-xl border px-2 py-2 text-xs font-bold transition-colors ${
              precision === k
                ? "border-cyan-400 bg-cyan-400/15 text-cyan-200"
                : "border-white/10 bg-white/5 text-slate-300"
            }`}
          >
            {PRECISION[k].label}
          </button>
        ))}
      </div>
      <div className="text-[11px] text-slate-400 mt-1.5">{PRECISION[precision].note}</div>
    </div>

    <button
      onClick={onStart}
      className="mt-6 w-full rounded-2xl bg-gradient-to-r from-cyan-400 to-violet-500 py-4 text-lg font-bold text-[#05070F]"
    >
      ▶ Boshlash
    </button>
  </>
  );
}

/** "Darslar boshlandi" — skaner bir necha soniya to'xtab turganda */
export function AnnounceScreen({ text }: { text: string }) {
  return (
    <div className="absolute inset-0 z-20 flex items-center justify-center bg-black/75 backdrop-blur">
      <div className="text-center px-8">
        <div className="text-6xl sm:text-8xl mb-4">🔔</div>
        <div className="text-4xl sm:text-6xl font-black text-cyan-300 animate-pulse">{text}</div>
        <div className="mt-4 text-lg sm:text-2xl text-slate-200">Dars vaqti — Face ID bir lahzaga to'xtadi</div>
      </div>
    </div>
  );
}

export function EventStrip({ events }: { events: KioskEvent[] }) {
  return (
    <div className="mx-auto max-w-4xl mt-3 flex gap-2 overflow-x-auto pb-1">
      {events.map((e) => (
        <div key={e.key} className="shrink-0 flex items-center gap-1.5 rounded-full bg-black/50 border border-white/10 px-3 py-1.5 text-sm">
          {e.kind === "in" || e.kind === "late" ? (
            <ArrowDownLeft className={`w-4 h-4 ${e.kind === "late" ? "text-amber-300" : "text-emerald-300"}`} />
          ) : (
            <ArrowUpRight className={`w-4 h-4 ${e.kind === "early" ? "text-amber-300" : "text-sky-300"}`} />
          )}
          {shortName(e.name)} · {e.class_name} · {e.time}
        </div>
      ))}
    </div>
  );
}
