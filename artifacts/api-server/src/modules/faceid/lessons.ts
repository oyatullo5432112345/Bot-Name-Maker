// Dars jadvaliga bog'liq vaqtlar: kechikish, erta ketish va 2 smena qoidasi.
import { query, queryOne } from "../../lib/db.js";
import { periodTimesFor } from "../../lib/period-times.js";
import { uzDay } from "../../lib/tg-shared.js";
import { getSettings, type FaceSettings } from "./settings.js";

/** Bugun har bir sinfning birinchi darsi boshlanish vaqti — kechikish shundan hisoblanadi (2 smena uchun ham) */
export async function classStarts(mid: number | null): Promise<Record<string, string>> {
  const day = uzDay();
  if (day === 0) return {};
  const PERIOD_TIMES = await periodTimesFor(mid);
  const rows = await query<{ class_name: string; p: number }>(
    `SELECT c.name AS class_name, MIN(t.period)::int AS p FROM timetable t JOIN classes c ON c.id = t.class_id
      WHERE t.day_of_week = $1 AND ($2::int IS NULL OR c.maktab_id = $2) GROUP BY c.name`,
    [day, mid]
  ).catch(() => [] as { class_name: string; p: number }[]);
  const out: Record<string, string> = {};
  for (const r of rows) {
    const start = PERIOD_TIMES[r.p]?.split("–")[0];
    if (start) out[r.class_name] = start;
  }
  return out;
}

/** Sinfning bugungi oxirgi darsi tugash vaqti (dars jadvalidan), masalan "13:30".
 *  Jadval bo'lmasa — standart (default_end, odatda "13:30"). */
export async function lessonsEnd(className: string, fallback: string, mid: number | null): Promise<string | null> {
  const day = uzDay();
  if (day === 0) return fallback; // yakshanba — jadval yo'q, standart
  const PERIOD_TIMES = await periodTimesFor(mid);
  const r = await queryOne<{ p: number | null }>(
    `SELECT MAX(t.period)::int AS p FROM timetable t JOIN classes c ON c.id = t.class_id
      WHERE c.name = $1 AND t.day_of_week = $2 AND ($3::int IS NULL OR c.maktab_id = $3)`,
    [className, day, mid]
  ).catch(() => null);
  const range = r?.p ? PERIOD_TIMES[r.p] : undefined;
  const end = range ? range.split("–")[1] : undefined;
  return end ?? fallback; // jadval topilmasa — standart vaqt
}

// 2 smena: ketish faqat smena tugashiga yaqin yoziladi (daqiqa)
const OUT_LEAD_MIN = 15;
export async function isTwoShift(mid: number | null): Promise<boolean> {
  if (mid === null) return false;
  const row = await queryOne<{ ikki: boolean }>(
    "SELECT COALESCE(ikki_smena, false) AS ikki FROM maktablar WHERE id = $1", [mid]).catch(() => null);
  return !!row?.ikki;
}
/** 2 smenali maktabda "ketdi" shu vaqtdan boshlab yoziladi ("HH:MM") */
export function outFrom(s: FaceSettings): string {
  const [h, m] = String(s.default_end || "13:30").split(":").map(Number);
  const t = Math.max(0, (h || 0) * 60 + (m || 0) - OUT_LEAD_MIN);
  return `${String(Math.floor(t / 60)).padStart(2, "0")}:${String(t % 60).padStart(2, "0")}`;
}
/** Kiosk uchun: sinf → "ketdi" yoziladigan vaqt. "*" — qolganlar. 1 smenali maktabda null. */
export async function outTimes(mid: number | null): Promise<Record<string, string> | null> {
  if (mid === null || !(await isTwoShift(mid))) return null;
  const [s0, s1, s2, classes] = await Promise.all([
    getSettings(mid, 0), getSettings(mid, 1), getSettings(mid, 2),
    query<{ name: string; smena: number }>(
      "SELECT name, smena FROM classes WHERE maktab_id = $1 AND smena IN (1, 2)", [mid]),
  ]);
  const out: Record<string, string> = { "*": outFrom(s0) };
  for (const c of classes) out[c.name] = outFrom(c.smena === 2 ? s2 : s1);
  return out;
}
