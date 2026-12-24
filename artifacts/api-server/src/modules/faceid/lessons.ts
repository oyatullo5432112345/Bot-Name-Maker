// Dars jadvaliga bog'liq vaqtlar: kechikish, erta ketish va 2 smena qoidasi.
import { query, queryOne } from "../../lib/db.js";
import { periodTimesFor, secondShiftTimes } from "../../lib/period-times.js";
import { uzDay } from "../../lib/tg-shared.js";
import { classShifts, schoolShifts, shiftSettings } from "../timetable/shifts.js";
import { plusMin } from "./clock.js";
import { getSettings, type FaceSettings } from "./settings.js";

const startOf = (range?: string) => range?.split("–")[0];

/**
 * Bugun har bir sinf darsi boshlanish vaqti — kechikish shundan hisoblanadi.
 * Sinf 1-darsdan boshlasa smena boshlanishi, keyinroq boshlasa o'sha darsning vaqti.
 */
export async function classStarts(mid: number | null): Promise<Record<string, string>> {
  const day = uzDay();
  const [times, rows, shifts] = await Promise.all([
    periodTimesFor(mid),
    day === 0 ? [] : query<{ class_name: string; p: number }>(
      `SELECT c.name AS class_name, MIN(t.period)::int AS p FROM timetable t JOIN classes c ON c.id = t.class_id
        WHERE t.day_of_week = $1 AND ($2::int IS NULL OR c.maktab_id = $2) GROUP BY c.name`, [day, mid],
    ).catch(() => [] as { class_name: string; p: number }[]),
    schoolShifts(mid),
  ]);
  const out: Record<string, string> = {};
  for (const r of rows) {
    const start = startOf(times[r.p]);
    if (start) out[r.class_name] = start;
  }
  if (mid === null || !shifts.second) return out;

  const [classes, times2] = await Promise.all([classShifts(mid), secondShiftTimes(mid)]);
  const firstLesson = new Map(rows.map((r) => [r.class_name, r.p]));
  for (const [name, shift] of classes) {
    const p = firstLesson.get(name) ?? 1;
    if (shift === 2) out[name] = (p > 1 && startOf(times2[p])) || shifts.second.start;
    else if (shifts.first.own && p === 1) out[name] = shifts.first.start;
  }
  return out;
}

/** Sinfning bugungi oxirgi darsi tugash vaqti (dars jadvalidan), masalan "13:30".
 *  Jadval bo'lmasa — sozlamadagi vaqt; 2-smenada u ham belgilanmagan bo'lsa bo'sh (hech kim "erta ketdi" bo'lmaydi). */
export async function lessonsEnd(className: string, fallback: string, mid: number | null): Promise<string> {
  const day = uzDay();
  if (day === 0) return fallback; // yakshanba — jadval yo'q, standart
  const second = mid !== null && (await schoolShifts(mid)).two && (await classShifts(mid)).get(className) === 2;
  const times = second ? await secondShiftTimes(mid) : await periodTimesFor(mid);
  const r = await queryOne<{ p: number | null }>(
    `SELECT MAX(t.period)::int AS p FROM timetable t JOIN classes c ON c.id = t.class_id
      WHERE c.name = $1 AND t.day_of_week = $2 AND ($3::int IS NULL OR c.maktab_id = $3)`,
    [className, day, mid]
  ).catch(() => null);
  return (r?.p ? times[r.p]?.split("–")[1] : undefined) ?? fallback; // jadval topilmasa — standart vaqt
}

// 2 smena: ketish faqat smena tugashiga yaqin yoziladi (daqiqa)
const OUT_LEAD_MIN = 15;
// Tugashi belgilanmagan 2-smenada kelganini ko'rsatib qayta qaragan bola "ketdi" bo'lib qolmasin
const NO_END_MIN = 60;
export async function isTwoShift(mid: number | null): Promise<boolean> {
  return mid !== null && (await schoolShifts(mid)).two;
}
/** 2 smenali maktabda "ketdi" shu vaqtdan boshlab yoziladi ("HH:MM") */
export function outFrom(s: FaceSettings): string {
  return s.default_end ? plusMin(s.default_end, -OUT_LEAD_MIN) : plusMin(s.late_after, NO_END_MIN);
}
/** Kiosk uchun: sinf → "ketdi" yoziladigan vaqt. "*" — qolganlar. 1 smenali maktabda null. */
export async function outTimes(mid: number | null): Promise<Record<string, string> | null> {
  if (mid === null || !(await isTwoShift(mid))) return null;
  const [s0, s1, s2, classes] = await Promise.all([
    getSettings(mid), shiftSettings(mid, 1), shiftSettings(mid, 2), classShifts(mid),
  ]);
  const out: Record<string, string> = { "*": outFrom(s0) };
  for (const [name, shift] of classes) out[name] = outFrom(shift === 2 ? s2 : s1);
  return out;
}
