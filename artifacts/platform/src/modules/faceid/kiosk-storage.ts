// Kiosk qurilmasida saqlanadigan tanlovlar. localStorage yopiq bo'lsa ham kiosk ishlayveradi.
import type { Detector } from "@/lib/face";
import { PRECISION, type Mode, type Precision } from "./kiosk-model";

const KEYS = {
  mode: "faceid_mode",
  detector: "faceid_detector",
  voice: "faceid_voice",
  precision: "faceid_precision",
  diag: "faceid_diag",
  announced: "faceid_announced", // 08:00 e'loni oxirgi marta berilgan sana
} as const;

function read(key: keyof typeof KEYS): string | null {
  try { return localStorage.getItem(KEYS[key]); } catch { return null; }
}

export function remember(key: keyof typeof KEYS, value: string): void {
  try { localStorage.setItem(KEYS[key], value); } catch { /* saqlanmasa ham ishlayveradi */ }
}

export function readMode(): Mode {
  const v = read("mode");
  return v === "in" || v === "out" ? v : "auto";
}

/** Qo'lda tanlangan topuvchi; tanlanmagan bo'lsa null */
export function readDetector(): Detector | null {
  const v = read("detector");
  return v === "ssd" || v === "tiny" ? v : null;
}

export const readVoice = () => read("voice") !== "0";
export const readDiag = () => read("diag") === "1";
export const readAnnounced = () => read("announced") ?? "";

export function readPrecision(): Precision {
  const v = read("precision");
  return v && Object.hasOwn(PRECISION, v) ? (v as Precision) : "standart";
}
