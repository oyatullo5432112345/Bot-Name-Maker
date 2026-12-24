// Sana va vaqt yordamchilari (Toshkent vaqti).
import { uzDateStr, uzHourMin } from "../../lib/tg-shared.js";

export const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;
export const TIME_RE = /^([01]\d|2[0-3]):[0-5]\d$/;

export function uzTime(): string {
  const { hour, min } = uzHourMin();
  return `${String(hour).padStart(2, "0")}:${String(min).padStart(2, "0")}`;
}

/** Vaqt nuqtasi (ms) → Toshkent bo'yicha sana va "HH:MM" */
export function uzMoment(ms: number): { day: string; time: string } {
  const iso = new Date(ms + 5 * 3_600_000).toISOString(); // Toshkent = UTC+5
  return { day: iso.slice(0, 10), time: iso.slice(11, 16) };
}

/** "HH:MM" + daqiqa (kun ichida qoladi) */
export function plusMin(time: string, n: number): string {
  const [h, m] = time.split(":").map(Number);
  const t = Math.min(23 * 60 + 59, Math.max(0, (h || 0) * 60 + (m || 0) + n));
  return `${String(Math.floor(t / 60)).padStart(2, "0")}:${String(t % 60).padStart(2, "0")}`;
}

/** So'rovdagi sana; noto'g'ri yoki berilmagan bo'lsa — bugun */
export function dateOrToday(v: unknown): string {
  return DATE_RE.test(String(v ?? "")) ? String(v) : uzDateStr();
}

/** "2026-12-24" → "24.12.2026" */
export const dotDate = (d: string) => d.split("-").reverse().join(".");

export function addDays(d: string, n: number): string {
  return new Date(Date.parse(d) + n * 86_400_000).toISOString().slice(0, 10);
}

/** O'quv yili oxiri (taxminiy, O'zbekiston): 1-sentabrdan keyin — kelgusi 31-may; aks holda shu yil 31-may. */
export function schoolYearEnd(today: string): string {
  const [y, m] = today.split("-").map(Number) as [number, number];
  return m >= 9 ? `${y + 1}-05-31` : `${y}-05-31`;
}

/** Chorak boshlanishi: sozlamada bo'lsa — o'sha; bo'lmasa oy bo'yicha taxminiy (O'zbekiston chorak taqvimi). */
export function autoQuarterStart(today: string, configured: string): string {
  if (/^\d{4}-\d{2}-\d{2}$/.test(configured)) return configured;
  const [y, m] = today.split("-").map(Number) as [number, number];
  if (m >= 9 && m <= 10) return `${y}-09-01`;
  if (m === 11 || m === 12) return `${y}-11-01`;
  if (m >= 1 && m <= 3) return `${y}-01-01`;
  if (m >= 4 && m <= 6) return `${y}-04-01`;
  // yoz (7–8) — oldingi chorakdan davom etmaydi, oxirgi 90 kun
  const d = new Date(`${today}T00:00:00Z`); d.setUTCDate(d.getUTCDate() - 90);
  return d.toISOString().slice(0, 10);
}
