// Sababsiz qoldirilgan dars soatlari — Face ID yozuvlari va dars jadvalidan.
import { query } from "../../lib/db.js";
import { holidaysBetween } from "../../lib/tatil.js";
import { excusedSql } from "./excuses.js";

/**
 * login → soat. Kun faqat Face ID haqiqatan ishlagan bo'lsa hisoblanadi: o'sha kuni sinfdan kamida
 * bir kishi kelgan deb yozilgan, o'quvchining o'zi esa Face ID'ga ro'yxatdan o'tib bo'lgan.
 * Aks holda kiosk ishlamagan kunlar butun sinfga "sababsiz" bo'lib yozilib qoladi.
 */
export async function unexcusedHours(mid: number, from: string, to: string): Promise<Map<string, number>> {
  const holidays = [...(await holidaysBetween(mid, from, to))];
  const rows = await query<{ login: string; hours: number }>(
    `WITH open_days AS (
       SELECT DISTINCT class_name, date FROM face_checkins
        WHERE maktab_id = $1 AND checked_at IS NOT NULL
          AND date BETWEEN $2::date AND $3::date AND date <> ALL($4::date[])
     ),
     lessons AS (
       SELECT c.name AS class_name, t.day_of_week AS dow, COUNT(DISTINCT t.period)::int AS n
         FROM timetable t JOIN classes c ON c.id = t.class_id
        WHERE c.maktab_id = $1 GROUP BY c.name, t.day_of_week
     )
     SELECT u.login, SUM(l.n)::int AS hours
       FROM users u
       JOIN face_profiles fp ON fp.student_login = u.login AND fp.consent
       JOIN open_days d ON d.class_name = u.class_name
        AND d.date >= (fp.created_at AT TIME ZONE 'Asia/Tashkent')::date
       JOIN lessons l ON l.class_name = u.class_name AND l.dow = EXTRACT(DOW FROM d.date)
       LEFT JOIN face_checkins fc ON fc.student_login = u.login AND fc.date = d.date
      WHERE u.maktab_id = $1 AND fc.checked_at IS NULL AND NOT ${excusedSql("u.login", "d.date")}
      GROUP BY u.login`,
    [mid, from, to, holidays],
  );
  return new Map(rows.map((r) => [r.login, r.hours]));
}
