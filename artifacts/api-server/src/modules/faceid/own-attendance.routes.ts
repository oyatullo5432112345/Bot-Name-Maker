// O'z davomatini fayl qilib olish: o'quvchi faqat o'zinikini, sinf rahbari faqat o'z sinfinikini.
// Kimligi tokendan olinadi, so'rovda boshqa o'quvchi yoki sinfni ko'rsatib bo'lmaydi.
import { Router, type IRouter } from "express";
import { query, queryOne } from "../../lib/db.js";
import { Refusal } from "../../lib/reply-error.js";
import { holidaysBetween } from "../../lib/tatil.js";
import { uzDateStr } from "../../lib/tg-shared.js";
import { startedClasses } from "../timetable/shifts.js";
import { CLASS_ROLES, allow, chosenSchool } from "./access.js";
import { DATE_RE, addDays, uzTime } from "./clock.js";
import { excusedSql } from "./excuses.js";
import { periodCsv, periodXlsx, type PeriodLine } from "./report-files.js";
import { HHMM, LEFT_SQL, XLSX_TYPE, dayState, sendFile } from "./reports.routes.js";

const router: IRouter = Router();
const MAX_DAYS = 370;

interface Day { login: string; date: string; arrived_time: string | null; left_time: string | null; status: string; excused: boolean }

const isSunday = (d: string) => new Date(d).getUTCDay() === 0;

/** Davr ichidagi har dars kuni bir qator. Holati kunlik hisobotdagi qoida bilan aniqlanadi. */
export async function periodLines(mid: number, students: { login: string; full_name: string; class_name: string }[], from: string, to: string): Promise<PeriodLine[]> {
  const logins = students.map((s) => s.login);
  const today = uzDateStr();
  const [days, holidays, active, started, firstUse] = await Promise.all([
    query<Day>(
      `SELECT d.login, d.date::text AS date, ${HHMM("fa.checked_at")} AS arrived_time, ${LEFT_SQL},
              COALESCE(fa.status, '') AS status, ${excusedSql("d.login", "d.date", "fa")} AS excused
         FROM (SELECT student_login AS login, date FROM face_checkins_arxiv WHERE student_login = ANY($1)
               UNION SELECT student_login, date FROM absence_notices WHERE student_login = ANY($1)) d
         LEFT JOIN face_checkins_arxiv fa ON fa.student_login = d.login AND fa.date = d.date
        WHERE d.date BETWEEN $2::date AND $3::date`, [logins, from, to]),
    holidaysBetween(mid, from, to),
    // Maktabda hech bir o'quvchi belgilanmagan kunda (kiosk ishlamagan) "kelmagan" deyilmaydi
    query<{ date: string }>(
      `SELECT DISTINCT fa.date::text AS date FROM face_checkins_arxiv fa JOIN users u ON u.login = fa.student_login
        WHERE u.maktab_id = $1 AND fa.checked_at IS NOT NULL AND fa.date BETWEEN $2::date AND $3::date`, [mid, from, to]),
    to === today ? startedClasses(mid, uzTime()) : null,
    queryOne<{ day: string | null }>("SELECT MIN(date)::text AS day FROM face_checkins_arxiv WHERE maktab_id = $1", [mid]),
  ]);
  const byDay = new Map(days.map((d) => [`${d.date}|${d.login}`, d]));
  const worked = new Set(active.map((a) => a.date));

  const lines: PeriodLine[] = [];
  for (let date = to; date >= from; date = addDays(date, -1)) {
    const holiday = holidays.has(date);
    for (const s of students) {
      const d = byDay.get(`${date}|${s.login}`);
      // Yakshanba va maktab Face ID'ni boshlamagan kunlar ro'yxatga kirmaydi
      if (!d && ((isSunday(date) && !holiday) || !firstUse?.day || date < firstUse.day)) continue;
      const pending = date === today && !!started && !started.includes(s.class_name);
      lines.push({
        login: s.login, date, name: s.full_name, arrived: d?.arrived_time ?? null, left: d?.left_time ?? null,
        state: dayState({ arrived_time: d?.arrived_time ?? null, status: d?.status ?? "", excused: !!d?.excused, pending }, holiday, holiday || !worked.has(date)),
      });
    }
  }
  return lines;
}

// GET /faceid/mening-davomatim?from=&to=&format=xlsx|csv
router.get("/faceid/mening-davomatim", allow(["student", ...CLASS_ROLES], async (u, req, res) => {
  const mid = chosenSchool(u);
  const from = String(req.query["from"] ?? ""), asked = String(req.query["to"] ?? "");
  const today = uzDateStr();
  if (!DATE_RE.test(from) || !DATE_RE.test(asked) || Number.isNaN(Date.parse(from)) || Number.isNaN(Date.parse(asked))) {
    throw new Refusal(400, "Sanalar noto'g'ri");
  }
  const to = asked < today ? asked : today;
  if (from > to) throw new Refusal(400, "Boshlanish sanasi tugash sanasidan keyin yoki hali kelmagan");
  if ((Date.parse(to) - Date.parse(from)) / 86_400_000 >= MAX_DAYS) throw new Refusal(400, "Oraliq bir yildan oshmasin");

  const own = u.role === "student";
  if (!own && !u.class_name) throw new Refusal(400, "Sizga sinf biriktirilmagan");
  const students = await query<{ login: string; full_name: string; class_name: string }>(
    `SELECT login, full_name, class_name FROM users
      WHERE maktab_id = $1 AND ${own ? "login" : "class_name"} = $2 ORDER BY full_name`,
    [mid, String(own ? u.login : u.class_name)]);
  if (!students.length) throw new Refusal(404, "O'quvchi topilmadi");

  const lines = await periodLines(mid, students, from, to);
  const name = `davomat_${from}_${to}`;
  res.setHeader("Cache-Control", "no-store");
  if (req.query["format"] === "csv") sendFile(res, `${name}.csv`, "text/csv; charset=utf-8", periodCsv(lines, !own));
  else sendFile(res, `${name}.xlsx`, XLSX_TYPE, periodXlsx(lines, !own));
}));

export default router;
