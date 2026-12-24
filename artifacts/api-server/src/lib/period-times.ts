// Maktabning dars vaqtlari — BITTA manba: maktab_periods jadvali (veb-platforma ham shundan o'qiydi).
// Jadvalda yozuv bo'lmasa — standart PERIOD_TIMES. Qisqa kesh (60 s); sozlash o'zgarsa darhol tozalanadi.
import { query } from "./db.js";
import { PERIOD_TIMES } from "./tg-shared.js";

type Row = { period: number; start_time: string; end_time: string };
const cache = new Map<number | string, { at: number; map: Record<number, string> }>();
const TTL_MS = 60_000;

export async function periodTimesFor(mid: number | null): Promise<Record<number, string>> {
  const key = mid ?? -1;
  const hit = cache.get(key);
  if (hit && Date.now() - hit.at < TTL_MS) return hit.map;
  const map: Record<number, string> = { ...PERIOD_TIMES };
  if (mid !== null) {
    const rows = await query<Row>(
      "SELECT period, start_time, end_time FROM maktab_periods WHERE maktab_id = $1",
      [mid],
    ).catch(() => [] as Row[]);
    for (const r of rows) map[r.period] = `${r.start_time}–${r.end_time}`;
  }
  cache.set(key, { at: Date.now(), map });
  return map;
}

/** 2-smenaning dars vaqtlari: faqat maktab kiritganlari, standart vaqt yo'q */
export async function secondShiftTimes(mid: number): Promise<Record<number, string>> {
  const key = `${mid}:2`;
  const hit = cache.get(key);
  if (hit && Date.now() - hit.at < TTL_MS) return hit.map;
  const rows = await query<Row>("SELECT period, start_time, end_time FROM smena_darslari WHERE maktab_id = $1", [mid])
    .catch(() => [] as Row[]); // 024-migratsiya hali ishga tushmagan
  const map = Object.fromEntries(rows.map((r) => [r.period, `${r.start_time}–${r.end_time}`]));
  cache.set(key, { at: Date.now(), map });
  return map;
}

/** Sinfning smenasiga mos dars vaqtlari (2 — ikkinchi smena, qolgani maktabning umumiysi) */
export const shiftTimesFor = (mid: number | null, shift: number): Promise<Record<number, string>> =>
  shift === 2 && mid !== null ? secondShiftTimes(mid) : periodTimesFor(mid);

/** SQL: sinfning smenasi; bir smenali maktabda 0 (c — classes, m — maktablar) */
export const SHIFT_SQL = "CASE WHEN m.ikki_smena THEN COALESCE(c.smena, 1) ELSE 0 END::int";

/** Sozlama o'zgarganda chaqiriladi — keyingi so'rov yangi vaqtni o'qiydi. */
export function invalidatePeriodTimes(mid: number | null): void {
  if (mid === null) cache.clear();
  else { cache.delete(mid); cache.delete(`${mid}:2`); }
  cache.delete(-1);
}
