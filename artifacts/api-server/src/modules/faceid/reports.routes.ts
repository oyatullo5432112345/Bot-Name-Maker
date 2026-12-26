// Face ID hisobotlari: Word/Excel fayl, bir kunlik jadval va o'quvchi tarixi.
// Kunlik jadval va tarix arxivdan (face_checkins_arxiv) o'qiladi.
import { Router, type IRouter, type Request, type Response } from "express";
import { query, queryOne } from "../../lib/db.js";
import { Refusal } from "../../lib/reply-error.js";
import { holidaysBetween } from "../../lib/tatil.js";
import { uzDateStr } from "../../lib/tg-shared.js";
import { CLASS_AND_MANAGE, MANAGE, allow, assertClass, chosenSchool, isManager, type AuthUser } from "./access.js";
import { compareClass } from "../../lib/class-name.js";
import { classShifts, schoolShifts, startedClasses } from "../timetable/shifts.js";
import { DATE_RE, addDays, dateOrToday, uzTime } from "./clock.js";
import { dailyReport } from "./daily-report.js";
import { excusedSql, exitApprovedSql, reasonSql } from "./excuses.js";
import { kunOtishlari, odamOtishlari, type Otish } from "./otishlar.js";
import { attendanceXlsx, classDayDoc, dailyReportDoc, type AttendanceLine } from "./report-files.js";
import { staffDay } from "./staff-checkins.js";

const router: IRouter = Router();

export function sendFile(res: Response, name: string, type: string, body: string | Buffer): void {
  res.setHeader("Content-Type", type);
  res.setHeader("Content-Disposition", `attachment; filename="${name}"`);
  res.send(body);
}

interface DayRow {
  /** Ikki smenali maktabda 1 yoki 2, bir smenalida 0 */
  shift: number;
  /** Bugun smenasi hali boshlanmagan: "kelmagan" deyilmaydi */
  pending: boolean;
  login: string; full_name: string; class_name: string;
  arrived_time: string | null; left_time: string | null; status: string;
  left_early: boolean; no_exit: boolean; excused: boolean; excuse_reason: string; excused_by: string; exit_approved: boolean;
  /** Shu kungi hamma o'tishlari, vaqt tartibida */
  otishlar: Otish[];
}

const percent = (n: number, total: number) => (total ? Math.round((n / total) * 100) : 0);
export const HHMM = (col: string) => `to_char(${col} AT TIME ZONE 'Asia/Tashkent', 'HH24:MI')`;
// Chiqishda kameraga qaramaganlarga 14:30 da avtomatik vaqt qo'yiladi (truant): bu "erta ketdi" emas
export const LEFT_SQL = `CASE WHEN COALESCE(fa.truant, FALSE) THEN NULL ELSE ${HHMM("fa.left_at")} END AS left_time,
              COALESCE(fa.left_early AND NOT fa.truant, FALSE) AS left_early,
              COALESCE(fa.truant, FALSE) AS no_exit`;
const excusedBySql = (login: string, date: string) =>
  `COALESCE(NULLIF(fa.excused_by, ''),
     (SELECT an.created_by FROM absence_notices an WHERE an.student_login = ${login} AND an.date = ${date}), '')`;

/** Bir kunlik o'quvchilar davomati; className — faqat shu sinf */
async function studentsDay(mid: number, date: string, className: string | null) {
  const [found, holidays, { two }, shifts, started, otishlar] = await Promise.all([
    query<Omit<DayRow, "otishlar">>(
      `SELECT u.login, u.full_name, u.class_name,
              ${HHMM("fa.checked_at")} AS arrived_time, ${LEFT_SQL},
              COALESCE(fa.status, '') AS status,
              ${excusedSql("u.login", "$1::date", "fa")} AS excused,
              ${reasonSql("u.login", "$1::date", "fa")} AS excuse_reason,
              ${excusedBySql("u.login", "$1::date")} AS excused_by,
              ${exitApprovedSql("u.login", "$1::date")} AS exit_approved
         FROM users u
         LEFT JOIN face_checkins_arxiv fa ON fa.student_login = u.login AND fa.date = $1::date
        WHERE u.maktab_id = $2 AND u.class_name <> '' AND ($3::text IS NULL OR u.class_name = $3)
        ORDER BY u.class_name, u.full_name`,
      [date, mid, className],
    ),
    holidaysBetween(mid, date, date),
    schoolShifts(mid), classShifts(mid),
    date === uzDateStr() ? startedClasses(mid, uzTime()) : null,
    kunOtishlari(mid, date),
  ]);
  const begun = started && new Set(started);
  found.sort((a, b) => compareClass(a.class_name, b.class_name) || a.full_name.localeCompare(b.full_name, "uz", { numeric: true }));
  const students: DayRow[] = found.map((r) => ({
    ...r, otishlar: otishlar.get(r.login) ?? [], shift: two ? shifts.get(r.class_name) || 1 : 0,
    pending: !!begun && !begun.has(r.class_name) && !r.arrived_time && !r.excused,
  }));

  const count = (rows: DayRow[], test: (r: DayRow) => unknown) => rows.filter(test).length;
  const arrived = count(students, (r) => r.arrived_time);
  const left = count(students, (r) => r.left_time);
  const classes = [...new Set(students.map((r) => r.class_name))].map((class_name) => {
    const rows = students.filter((r) => r.class_name === class_name);
    const c = { total: rows.length, arrived: count(rows, (r) => r.arrived_time), left: count(rows, (r) => r.left_time) };
    return { class_name, ...c, percent: percent(c.arrived, c.total), left_percent: percent(c.left, c.total) };
  });
  classes.sort((a, b) => compareClass(a.class_name, b.class_name));
  return {
    date, holiday: holidays.has(date),
    summary: {
      total: students.length, arrived, left,
      percent: percent(arrived, students.length),
      left_percent: percent(left, students.length),
      late: count(students, (r) => r.arrived_time && r.status === "late"),
      left_early: count(students, (r) => r.left_early && !r.excused && !r.exit_approved),
      no_exit: count(students, (r) => r.no_exit),
      excused_absent: count(students, (r) => !r.arrived_time && r.excused),
      unexcused_absent: count(students, (r) => !r.arrived_time && !r.excused && !r.pending),
      pending: count(students, (r) => r.pending),
      exit_approved: count(students, (r) => r.exit_approved),
    },
    classes, students,
  };
}

// GET /faceid/oquvchi-davomat?date= — rahbariyatga butun maktab, sinf rahbariga o'z sinfi
const studentsPage = allow(CLASS_AND_MANAGE, (u, req) =>
  studentsDay(chosenSchool(u), dateOrToday(req.query["date"]), isManager(u) ? null : String(u.class_name ?? "")));
router.get("/faceid/oquvchi-davomat", studentsPage);
router.get("/faceid/hisobot", studentsPage); // eski manzil

// GET /faceid/oqituvchi-davomat?date= — faqat rahbariyat
export async function teachersDay(mid: number, date: string) {
  const [rows, holidays, otishlar] = await Promise.all([staffDay(mid, date), holidaysBetween(mid, date, date), kunOtishlari(mid, date)]);
  // Hech kim belgilanmagan kunda (kiosk ishlamagan) "kelmagan" degan hukm chiqarilmaydi
  const working = !holidays.has(date) && rows.some((r) => r.arrived_time);
  const staff = rows.map((r) => ({ ...r, otishlar: otishlar.get(r.login) ?? [], absent: working && r.enrolled && !r.arrived_time && !r.left_time && !r.excused }));
  return {
    date, holiday: holidays.has(date), staff,
    summary: {
      total: rows.length, enrolled: rows.filter((r) => r.enrolled).length,
      arrived: rows.filter((r) => r.arrived_time).length,
      late: rows.filter((r) => r.arrived_time && r.status === "late").length,
      excused: rows.filter((r) => !r.arrived_time && r.excused).length,
      absent: staff.filter((r) => r.absent).length,
    },
  };
}
router.get("/faceid/oqituvchi-davomat", allow(MANAGE, (u, req) => teachersDay(chosenSchool(u), dateOrToday(req.query["date"]))));

export const XLSX_TYPE = "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet";
/** Kunlik holat so'z bilan. quiet — maktabda hech kim belgilanmagan yoki ta'til kuni: "kelmagan" deyilmaydi */
export function dayState(r: Pick<DayRow, "arrived_time" | "status" | "excused" | "pending">, holiday: boolean, quiet: boolean): string {
  if (r.arrived_time) return r.status === "late" ? "kech" : "kelgan";
  return r.excused ? "sababli" : holiday ? "ta'til" : quiet ? "belgilanmagan" : r.pending ? "darsi boshlanmagan" : "kelmagan";
}
const shiftText = (n: number) => (n ? `${n}-smena` : "");

/** Yuklanadigan kun: rahbariyatga maktab yoki tanlangan sinf, sinf rahbariga faqat o'z sinfi */
async function kunFayli(u: AuthUser, req: Request) {
  const date = dateOrToday(req.query["date"]), mid = chosenSchool(u);
  const sinf = isManager(u) ? String(req.query["sinf"] ?? "").slice(0, 40) || null : String(u.class_name ?? "");
  const [day, summary] = await Promise.all([studentsDay(mid, date, sinf), sinf === null ? dailyReport(mid, date) : undefined]);
  const quiet = day.holiday || !day.summary.arrived;
  const lines: AttendanceLine[] = [...day.students].sort((a, b) => a.shift - b.shift).map((r) => ({
    shift: shiftText(r.shift), group: r.class_name, name: r.full_name, arrived: r.arrived_time, left: r.left_time, otishlar: r.otishlar,
    state: dayState(r, day.holiday, quiet),
  }));
  const nom = (boshi: string, tur: string) => `${boshi}_${sinf === null ? "" : `${sinf.replace(/[^\w-]+/g, "") || "sinf"}_`}${date}.${tur}`;
  return { date, sinf, lines, summary: quiet ? undefined : summary, nom };
}

// GET /faceid/oquvchi-davomat.xlsx?date=&sinf=
const studentsFile = allow(CLASS_AND_MANAGE, async (u, req, res) => {
  const f = await kunFayli(u, req);
  sendFile(res, f.nom("oquvchilar_davomat", "xlsx"), XLSX_TYPE, attendanceXlsx(f.date, "Sinf", f.lines, f.summary, f.sinf === null));
});
router.get("/faceid/oquvchi-davomat.xlsx", studentsFile);
router.get("/faceid/archive.xlsx", studentsFile); // eski manzil

// GET /faceid/archive?date=&sinf= — Word
router.get("/faceid/archive", allow(CLASS_AND_MANAGE, async (u, req, res) => {
  const f = await kunFayli(u, req);
  sendFile(res, f.nom("davomat", "doc"), "application/msword; charset=utf-8",
    f.sinf === null ? dailyReportDoc(await dailyReport(chosenSchool(u), f.date), f.lines) : classDayDoc(f.date, f.lines));
}));

const STAFF_ROLES: Record<string, string> = {
  director: "Direktor", zam_direktor: "MMTB", zavuch: "O'quv ishlari mudiri", sinf_rahbari: "Sinf rahbari",
  teacher: "Fan o'qituvchisi", boshlangich_oqituvchi: "Boshlang'ich sinf o'qituvchisi", kutubxonachi: "Kutubxonachi",
};

// GET /faceid/oqituvchi-davomat.xlsx?date=
router.get("/faceid/oqituvchi-davomat.xlsx", allow(MANAGE, async (u, req, res) => {
  const date = dateOrToday(req.query["date"]);
  const day = await teachersDay(chosenSchool(u), date);
  const lines: AttendanceLine[] = [...day.staff].sort((a, b) => a.shift - b.shift).map((r) => ({
    shift: shiftText(r.shift), group: STAFF_ROLES[r.role] ?? r.role, name: r.full_name, arrived: r.arrived_time, left: r.left_time, otishlar: r.otishlar,
    state: r.arrived_time ? (r.status === "late" ? "kech" : "kelgan")
      : r.excused ? "sababli" : day.holiday ? "ta'til" : r.absent ? "kelmagan" : "belgilanmagan",
  }));
  sendFile(res, `oqituvchilar_davomat_${date}.xlsx`, XLSX_TYPE, attendanceXlsx(date, "Lavozim", lines));
}));

type HistoryRow = Omit<DayRow, "login" | "full_name" | "class_name" | "exit_approved" | "shift" | "pending" | "otishlar"> & { date: string };

// GET /faceid/oquvchi?login=&from=&to= — bitta o'quvchining kunlari va qoldirgan soatlari
router.get("/faceid/oquvchi", allow(CLASS_AND_MANAGE, async (u, req) => {
  const login = String(req.query["login"] ?? "");
  if (!login) throw new Refusal(400, "login kerak");
  const mid = chosenSchool(u);
  const student = await queryOne<{ full_name: string; class_name: string }>(
    "SELECT full_name, class_name FROM users WHERE login = $1 AND maktab_id = $2", [login, mid]);
  if (!student) throw new Refusal(404, "O'quvchi topilmadi");
  assertClass(u, student.class_name, "Bu o'quvchi sizning sinfingizda emas");

  const from = DATE_RE.test(String(req.query["from"] ?? "")) ? String(req.query["from"]) : "2000-01-01";
  const to = dateOrToday(req.query["to"]);
  const range = [login, from, to];
  const [rows, lessons, exits, holidays, firstUse, otishlar] = await Promise.all([
    // Arxivdagi kunlar va yozuvi yo'q, lekin oldindan sababli belgilangan kunlar
    query<HistoryRow>(
      `SELECT to_char(d.date, 'YYYY-MM-DD') AS date,
              ${HHMM("fa.checked_at")} AS arrived_time, ${LEFT_SQL},
              COALESCE(fa.status, '') AS status,
              ${excusedSql("$1", "d.date", "fa")} AS excused,
              ${reasonSql("$1", "d.date", "fa")} AS excuse_reason,
              ${excusedBySql("$1", "d.date")} AS excused_by
         FROM (SELECT date FROM face_checkins_arxiv WHERE student_login = $1
               UNION SELECT date FROM absence_notices WHERE student_login = $1) d
         LEFT JOIN face_checkins_arxiv fa ON fa.student_login = $1 AND fa.date = d.date
        WHERE d.date BETWEEN $2::date AND $3::date
        ORDER BY d.date DESC`, range),
    query<{ dow: number; n: number }>(
      `SELECT t.day_of_week AS dow, COUNT(DISTINCT t.period)::int AS n
         FROM timetable t JOIN classes c ON c.id = t.class_id
        WHERE c.name = $1 AND c.maktab_id = $2 GROUP BY t.day_of_week`, [student.class_name, mid]),
    queryOne<{ n: number }>(
      `SELECT COUNT(DISTINCT date)::int AS n FROM exit_requests
        WHERE student_login = $1 AND status = 'approved' AND date BETWEEN $2::date AND $3::date`, range),
    holidaysBetween(mid, from, to),
    // Maktab Face ID'dan foydalana boshlagan kun: undan oldingi kunlar "belgilanmagan" emas
    queryOne<{ day: string | null }>("SELECT MIN(date)::text AS day FROM face_checkins_arxiv WHERE maktab_id = $1", [mid]),
    odamOtishlari(login, from, to),
  ]);

  const perDay = new Map(lessons.map((l) => [l.dow, l.n]));
  const lessonsOn = (d: string) => (holidays.has(d) ? 0 : perDay.get(new Date(Date.parse(d)).getUTCDay()) ?? 0);
  const absent = rows.filter((r) => !r.arrived_time && !holidays.has(r.date));
  const hours = (list: HistoryRow[]) => list.reduce((n, r) => n + lessonsOn(r.date), 0);
  const missed = hours(absent);
  const excusedHours = hours(absent.filter((r) => r.excused));

  // Dars bo'lgan, lekin hech qanday yozuv yo'q kunlar
  let unrecorded = 0;
  const known = new Set(rows.map((r) => r.date));
  const today = uzDateStr();
  const last = to < today ? to : today;
  const first = firstUse?.day ? (from > firstUse.day ? from : firstUse.day) : null;
  for (let d = first; d && d <= last; d = addDays(d, 1)) if (!known.has(d) && lessonsOn(d)) unrecorded++;

  return {
    login, ...student, from, to, rows: rows.map((r) => ({ ...r, otishlar: otishlar.get(r.date) ?? [] })),
    summary: {
      days: rows.length,
      arrived: rows.filter((r) => r.arrived_time).length,
      late: rows.filter((r) => r.arrived_time && r.status === "late").length,
      left_early: rows.filter((r) => r.left_early && !r.excused).length,
      no_exit: rows.filter((r) => r.no_exit).length,
      excused_absent: absent.filter((r) => r.excused).length,
      unexcused_absent: absent.filter((r) => !r.excused).length,
      hours_missed: missed, hours_excused: excusedHours, hours_unexcused: missed - excusedHours,
      unrecorded_school_days: unrecorded,
      exit_approved: exits?.n ?? 0,
    },
  };
}));

export default router;
