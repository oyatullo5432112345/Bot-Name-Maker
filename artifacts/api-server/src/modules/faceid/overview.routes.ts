// Face ID boshqaruv sahifasi: bugungi holat sinflar kesimida.
import { Router, type IRouter } from "express";
import { query, queryOne } from "../../lib/db.js";
import { isHoliday } from "../../lib/tatil.js";
import { uzDateStr } from "../../lib/tg-shared.js";
import { schoolOf } from "../auth/session.js";
import { MANAGE, allow } from "./access.js";
import { uzTime } from "./clock.js";
import { STAFF_GROUP } from "./people.js";
import { STAFF_LOG, staffToday } from "./staff-checkins.js";
import { getSettings } from "./settings.js";

const router: IRouter = Router();

interface Counts { total: number; enrolled: number; arrived: number; late: number; left: number; early: number }

// p — users qatori; $1 — sana, $2 — maktab (null: hammasi)
const COUNTS = `COUNT(*)::int AS total,
  COUNT(fp.student_login)::int AS enrolled,
  COUNT(fc.checked_at)::int AS arrived,
  COUNT(fc.checked_at) FILTER (WHERE fc.status = 'late')::int AS late,
  COUNT(fc.left_at)::int AS left,
  COUNT(fc.left_at) FILTER (WHERE fc.left_early)::int AS early`;
const JOINS = `LEFT JOIN face_profiles fp ON fp.student_login = p.login AND fp.consent
  LEFT JOIN face_checkins fc ON fc.student_login = p.login AND fc.date = $1::date
  WHERE ($2::int IS NULL OR p.maktab_id = $2)`;

// GET /faceid/overview
router.get("/faceid/overview", allow(MANAGE, async (u) => {
  const mid = schoolOf(u);
  const today = uzDateStr();
  const [settings, classes, staff, recent, totals, holiday] = await Promise.all([
    getSettings(mid),
    query<Counts & { class_name: string }>(
      `SELECT p.class_name, ${COUNTS} FROM users p ${JOINS} AND p.class_name <> '' GROUP BY p.class_name`, [today, mid]),
    staffToday(mid),
    query(
      `SELECT student_name, class_name, kind, status, to_char(ts AT TIME ZONE 'Asia/Tashkent', 'HH24:MI') AS time
         FROM (
           SELECT student_name, class_name, 'in' AS kind, status, checked_at AS ts
             FROM face_checkins WHERE date = $1::date AND checked_at IS NOT NULL AND ($2::int IS NULL OR maktab_id = $2) AND class_name <> $3
           UNION ALL
           SELECT student_name, class_name, 'out',
                  CASE WHEN excused THEN 'excused' WHEN left_early THEN 'early' ELSE 'normal' END, left_at
             FROM face_checkins WHERE date = $1::date AND left_at IS NOT NULL AND ($2::int IS NULL OR maktab_id = $2) AND class_name <> $3
         ) e
        ORDER BY ts DESC LIMIT 25`, [today, mid, STAFF_GROUP]),
    queryOne<{ students: number }>(
      "SELECT COUNT(*)::int AS students FROM users WHERE ($1::int IS NULL OR maktab_id = $1)", [mid]),
    mid !== null && isHoliday(mid),
  ]);
  classes.sort((a, b) => a.class_name.localeCompare(b.class_name, "uz", { numeric: true }));
  const sum = (k: keyof Counts) => classes.reduce((n, c) => n + c[k], 0);
  return {
    date: today, time: uzTime(), holiday, settings,
    students: totals?.students ?? 0,
    enrolled: sum("enrolled"), arrived: sum("arrived"), late: sum("late"), left: sum("left"), early: sum("early"),
    classes, staff,
    recent,
  };
}));

// GET /faceid/my — kirgan foydalanuvchining o'z kir/chiqishi (bugun va oxirgi 14 yozuv)
router.get("/faceid/my", allow([], async (u, _req, res) => {
  const staff = u.role !== "student";
  const recent = await query<{ date: string }>(
    `SELECT to_char(date, 'YYYY-MM-DD') AS date,
            to_char(checked_at AT TIME ZONE 'Asia/Tashkent', 'HH24:MI') AS arrived,
            to_char(left_at AT TIME ZONE 'Asia/Tashkent', 'HH24:MI') AS "left",
            status, left_early AS early, excused
       FROM ${staff ? STAFF_LOG : "face_checkins"} d WHERE ${staff ? "login" : "student_login"} = $1
      ORDER BY date DESC LIMIT 14`,
    [String(u.login ?? "")],
  );
  res.setHeader("Cache-Control", "no-store");
  return { today: recent.find((r) => r.date === uzDateStr()) ?? null, recent };
}));

export default router;
