// O'qituvchi va xodimlar davomati: alohida jadval (xodim_davomat), o'quvchilarnikiga aralashmaydi.
import { query, queryOne } from "../../lib/db.js";
import { isHoliday } from "../../lib/tatil.js";
import { uzDateStr, uzDay } from "../../lib/tg-shared.js";
import { periodTimesFor, secondShiftTimes } from "../../lib/period-times.js";
import { schoolShifts } from "../timetable/shifts.js";
import { plusMin } from "./clock.js";
import { STAFF_GROUP, type FacePerson } from "./people.js";

/** SQL manbasi: yangi jadval va undan oldin face_checkins ga yozilgan eski kunlar */
export const STAFF_LOG = `(
  SELECT login, date, checked_at, left_at, status, left_early, excused, excuse_reason, excused_by, device FROM xodim_davomat
  UNION ALL
  SELECT student_login, date, checked_at, left_at, status, left_early, excused, excuse_reason, excused_by, device
    FROM face_checkins f WHERE class_name = '${STAFF_GROUP}'
     AND NOT EXISTS (SELECT 1 FROM xodim_davomat x WHERE x.login = f.student_login AND x.date = f.date))`;

const SECOND_LEAD_MIN = 120;

/**
 * Xodimning kelish vaqti chegarasi. Bir smenali maktabda umumiy sozlama (fallback).
 * Ikki smenalida — bugungi birinchi darsi; jadvali bo'lmasa kelgan vaqtiga yaqin smenaning boshi.
 */
export async function staffStart(p: FacePerson, time: string, fallback: string): Promise<string> {
  const { first, second } = await schoolShifts(p.maktab_id);
  if (!second) return fallback;
  const lessons = await query<{ smena: number; p: number }>(
    `SELECT COALESCE(c.smena, 1)::int AS smena, MIN(t.period)::int AS p
       FROM timetable t JOIN classes c ON c.id = t.class_id JOIN staff s ON s.id = t.teacher_id
      WHERE s.login = $1 AND t.day_of_week = $2 GROUP BY 1 ORDER BY 1 LIMIT 1`, [p.login, uzDay()]);
  const l = lessons[0];
  if (l) {
    const [shift, times] = l.smena === 2
      ? [second, await secondShiftTimes(p.maktab_id)] : [first, await periodTimesFor(p.maktab_id)];
    return (l.p > 1 && times[l.p]?.split("–")[0]) || shift.start;
  }
  return time >= plusMin(second.start, -SECOND_LEAD_MIN) ? second.start : first.start;
}

const at = (day: string, time?: string | null) => (time ? `${day}T${time}:00+05:00` : null);

export async function staffIn(
  p: FacePerson, time: string, lateAfter: string, o: { time?: string | null; distance?: number | null; device: string; manualBy?: string },
): Promise<{ status: string; startsAt: string }> {
  const day = uzDateStr();
  const startsAt = await staffStart(p, time, lateAfter);
  const status = time > startsAt && !(await isHoliday(p.maktab_id)) ? "late" : "present";
  // Kiosk birinchi kelishni saqlaydi; qo'lda belgilash vaqtni almashtiradi
  await query(
    `INSERT INTO xodim_davomat AS x (login, full_name, maktab_id, date, checked_at, status, distance, device)
     VALUES ($1, $2, $3, $4::date, COALESCE($5::timestamptz, NOW()), $6, $7, $8)
     ON CONFLICT (login, date) DO UPDATE SET
       excused = CASE WHEN x.checked_at IS NULL AND x.left_at IS NULL THEN FALSE ELSE x.excused END,
       excuse_reason = CASE WHEN x.checked_at IS NULL AND x.left_at IS NULL THEN '' ELSE x.excuse_reason END,
       status = CASE WHEN x.checked_at IS NULL OR $9 THEN EXCLUDED.status ELSE x.status END,
       checked_at = CASE WHEN x.checked_at IS NULL OR $9 THEN EXCLUDED.checked_at ELSE x.checked_at END`,
    [p.login, p.full_name, p.maktab_id, day, at(day, o.time), status, o.distance ?? null, o.device, !!o.manualBy]);
  return { status, startsAt };
}

export async function staffOut(
  p: FacePerson, mark: { early: boolean; excused: boolean; reason: string; by: string },
  o: { time?: string | null; distance?: number | null; device: string },
): Promise<void> {
  const day = uzDateStr();
  await query(
    `INSERT INTO xodim_davomat (login, full_name, maktab_id, date, left_at, left_early, excused, excuse_reason, excused_by, distance, device)
     VALUES ($1, $2, $3, $4::date, COALESCE($5::timestamptz, NOW()), $6, $7, $8, $9, $10, $11)
     ON CONFLICT (login, date) DO UPDATE SET left_at = EXCLUDED.left_at, left_early = EXCLUDED.left_early,
       excused = EXCLUDED.excused, excuse_reason = EXCLUDED.excuse_reason, excused_by = EXCLUDED.excused_by`,
    [p.login, p.full_name, p.maktab_id, day, at(day, o.time), mark.early, mark.excused, mark.reason, mark.by, o.distance ?? null, o.device]);
}

/** Sababli kelmaydi. false — bugun allaqachon kelgan */
export async function staffExcused(p: FacePerson, reason: string, by: string): Promise<boolean> {
  const saved = await query(
    `INSERT INTO xodim_davomat AS x (login, full_name, maktab_id, date, status, excused, excuse_reason, excused_by, device)
     VALUES ($1, $2, $3, $4::date, 'excused', TRUE, $5, $6, 'manual')
     ON CONFLICT (login, date) DO UPDATE SET excused = TRUE, status = 'excused',
       excuse_reason = EXCLUDED.excuse_reason, excused_by = EXCLUDED.excused_by WHERE x.checked_at IS NULL
     RETURNING login`, [p.login, p.full_name, p.maktab_id, uzDateStr(), reason, by]);
  return saved.length > 0;
}

export async function clearStaffDay(login: string): Promise<void> {
  await query("DELETE FROM xodim_davomat WHERE login = $1 AND date = $2::date", [login, uzDateStr()]);
}

export interface StaffDayRow {
  login: string; full_name: string; role: string; shift: number; enrolled: boolean;
  arrived_time: string | null; left_time: string | null; status: string;
  left_early: boolean; excused: boolean; excuse_reason: string; excused_by: string;
}

/** Bir kunlik xodimlar ro'yxati. shift — o'sha hafta kunidagi birinchi darsi qaysi smenada (darsi yo'q bo'lsa 0). */
export async function staffDay(mid: number, date: string): Promise<StaffDayRow[]> {
  return query<StaffDayRow>(
    `SELECT s.login, s.full_name, s.role,
            COALESCE((SELECT MIN(COALESCE(c.smena, 1)) FROM timetable t JOIN classes c ON c.id = t.class_id
                       WHERE t.teacher_id = s.id AND t.day_of_week = EXTRACT(DOW FROM $2::date)), 0)::int AS shift,
            EXISTS (SELECT 1 FROM face_profiles fp WHERE fp.student_login = s.login AND fp.consent) AS enrolled,
            to_char(x.checked_at AT TIME ZONE 'Asia/Tashkent', 'HH24:MI') AS arrived_time,
            to_char(x.left_at AT TIME ZONE 'Asia/Tashkent', 'HH24:MI') AS left_time,
            COALESCE(x.status, '') AS status, COALESCE(x.left_early, FALSE) AS left_early,
            COALESCE(x.excused, FALSE) AS excused, COALESCE(x.excuse_reason, '') AS excuse_reason,
            COALESCE(x.excused_by, '') AS excused_by
       FROM staff s LEFT JOIN ${STAFF_LOG} x ON x.login = s.login AND x.date = $2::date
      WHERE s.maktab_id = $1 AND s.role <> 'admin'
      ORDER BY s.full_name`, [mid, date]);
}

/** Boshqaruv sahifasi uchun bugungi sonlar */
export const staffToday = (mid: number | null) => queryOne<{ total: number; enrolled: number; arrived: number; late: number; left: number }>(
  `SELECT COUNT(*)::int AS total,
          COUNT(*) FILTER (WHERE EXISTS (SELECT 1 FROM face_profiles fp WHERE fp.student_login = s.login AND fp.consent))::int AS enrolled,
          COUNT(x.checked_at)::int AS arrived,
          COUNT(x.checked_at) FILTER (WHERE x.status = 'late')::int AS late,
          COUNT(x.left_at)::int AS left
     FROM staff s LEFT JOIN ${STAFF_LOG} x ON x.login = s.login AND x.date = $1::date
    WHERE ($2::int IS NULL OR s.maktab_id = $2) AND s.role <> 'admin'`, [uzDateStr(), mid]);
