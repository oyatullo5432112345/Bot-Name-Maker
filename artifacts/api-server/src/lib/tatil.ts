import { query } from "./db.js";

// Tatil sanalari — maktab_tatillar jadvalidan. 60 soniyalik kesh.
const TTL_MS = 60_000;
const cache = new Map<string, { at: number; value: boolean }>();

/** Toshkent vaqti bo'yicha bugungi sana (YYYY-MM-DD) */
export function uzToday(): string {
  return new Date(Date.now() + 5 * 3600_000).toISOString().slice(0, 10);
}

/** Bugun maktab uchun tatil kunimi? Tatil kunida kechikish belgilanmaydi. Xatoda false. */
export async function isHoliday(mid: number | null | undefined): Promise<boolean> {
  const maktab = mid ?? 3;
  const today = uzToday();
  const key = `${maktab}|${today}`;
  const hit = cache.get(key);
  if (hit && Date.now() - hit.at < TTL_MS) return hit.value;

  let value = false;
  try {
    const rows = await query<{ n: number }>(
      "SELECT COUNT(*)::int AS n FROM maktab_tatillar WHERE maktab_id = $1 AND sana = $2::date",
      [maktab, today]
    );
    value = (rows[0]?.n ?? 0) > 0;
  } catch {
    value = false;
  }
  cache.set(key, { at: Date.now(), value });
  return value;
}

/** Tatil sanalari o'zgarganda keshni tozalash */
export function clearHolidayCache(): void {
  cache.clear();
}
