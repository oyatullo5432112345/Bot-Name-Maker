import { query } from "./db.js";

// Dars bo'lmaydigan kunlar: umumiy bayramlar + maktab o'zi kiritgan kunlar (maktab_tatillar).
const NATIONAL_HOLIDAYS = [
  "2026-10-21", "2026-12-08", "2027-01-01", "2027-03-08", "2027-03-21", "2027-05-09",
  "2027-06-01", "2027-09-01", "2027-10-01", "2027-10-21", "2027-12-08", "2028-01-01",
];

const TTL_MS = 60_000;
const cache = new Map<string, { at: number; value: boolean }>();

/** Toshkent vaqti bo'yicha bugungi sana (YYYY-MM-DD) */
export function uzToday(): string {
  return new Date(Date.now() + 5 * 3600_000).toISOString().slice(0, 10);
}

/** Oraliqdagi hamma bayram kunlari (YYYY-MM-DD) */
export async function holidaysBetween(mid: number, from: string, to: string): Promise<Set<string>> {
  const rows = await query<{ sana: string }>(
    "SELECT sana::text AS sana FROM maktab_tatillar WHERE maktab_id = $1 AND sana BETWEEN $2::date AND $3::date",
    [mid, from, to],
  );
  return new Set([...rows.map((r) => r.sana), ...NATIONAL_HOLIDAYS.filter((d) => d >= from && d <= to)]);
}

/** Bugun maktab uchun tatil kunimi? Tatil kunida kechikish belgilanmaydi. Xatoda false. */
export async function isHoliday(mid: number): Promise<boolean> {
  const today = uzToday();
  const key = `${mid}|${today}`;
  const hit = cache.get(key);
  if (hit && Date.now() - hit.at < TTL_MS) return hit.value;
  const value = await holidaysBetween(mid, today, today).then((d) => d.has(today), () => false);
  cache.set(key, { at: Date.now(), value });
  return value;
}

/** Tatil sanalari o'zgarganda keshni tozalash */
export function clearHolidayCache(): void {
  cache.clear();
}
