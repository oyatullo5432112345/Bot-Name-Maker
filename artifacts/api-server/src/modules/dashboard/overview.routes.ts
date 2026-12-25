// Rahbariyat bosh sahifasi: davomat, sinflar va e'tibor kerak bo'lgan ishlar. Faqat o'qiydi.
import { Router, type IRouter } from "express";
import { query, queryCount, queryOne } from "../../lib/db.js";
import { logger } from "../../lib/logger.js";
import { isHoliday, uzToday } from "../../lib/tatil.js";
import { selfPasswordReady } from "../auth/self-password.js";
import { IS_HEAD } from "../staff/class-teacher.js";
import { getAuthUser, MANAGE_ROLES, requireRole, schoolOf, SELF_SIGNUP_ROLES } from "../auth/session.js";

const router: IRouter = Router();

/** Shundan kam o'quvchi o'tgan kun — kamera sinab ko'rilgan yoki yarim ishlagan kun, grafikka kirmaydi */
export const FULL_DAY = 0.3;
const DAYS = 10;

interface Day { date: string; arrived: number; late: number }
interface ClassDay { class_name: string; total: number; arrived: number }

export async function attendance(mid: number, students: number) {
  const today = uzToday();
  const [holiday, rows] = await Promise.all([
    isHoliday(mid),
    query<Day>(
      `SELECT to_char(a.date, 'YYYY-MM-DD') AS date, COUNT(a.checked_at)::int AS arrived,
              COUNT(a.checked_at) FILTER (WHERE a.status = 'late')::int AS late
         FROM face_checkins_arxiv a
         JOIN users u ON u.login = a.student_login AND u.maktab_id = $1
        WHERE a.date > $2::date - 120
        GROUP BY a.date
       HAVING COUNT(a.checked_at) >= $3 OR (a.date = $2::date AND COUNT(a.checked_at) > 0)
        ORDER BY a.date DESC LIMIT $4`,
      [mid, today, Math.max(1, Math.ceil(students * FULL_DAY)), DAYS + 1],
    ),
  ]);
  // Ta'til kuni bir-ikki kishi o'tsa ham o'quv kuni emas
  const days = rows.filter((d) => !(holiday && d.date === today)).slice(0, DAYS).reverse();
  const last = days.at(-1);
  const classes = last
    ? await query<ClassDay>(
        `SELECT u.class_name, COUNT(*)::int AS total, COUNT(a.checked_at)::int AS arrived
           FROM users u LEFT JOIN face_checkins_arxiv a ON a.student_login = u.login AND a.date = $2::date
          WHERE u.maktab_id = $1 AND u.class_name <> '' GROUP BY u.class_name`,
        [mid, last.date])
    : [];
  return { today, holiday, days, classes };
}

// GET /api/dashboard/overview
router.get("/dashboard/overview", requireRole(...MANAGE_ROLES), async (req, res): Promise<void> => {
  const mid = schoolOf(getAuthUser(req.headers.authorization));
  try {
    await selfPasswordReady;
    const [students, withFace, staff, noTeacher, exits] = await Promise.all([
      queryCount("SELECT COUNT(*) FROM users WHERE ($1::int IS NULL OR maktab_id = $1)", [mid]),
      queryCount(
        `SELECT COUNT(*) FROM users u JOIN face_profiles p ON p.student_login = u.login AND p.consent
          WHERE ($1::int IS NULL OR u.maktab_id = $1)`, [mid]),
      queryOne<{ teachers: number; registered: number }>(
        `SELECT COUNT(*)::int AS teachers, COUNT(*) FILTER (WHERE self_password)::int AS registered
           FROM staff WHERE role = ANY($2) AND ($1::int IS NULL OR maktab_id = $1)`, [mid, SELF_SIGNUP_ROLES]),
      queryCount(
        `SELECT COUNT(*) FROM classes c WHERE ($1::int IS NULL OR c.maktab_id = $1)
            AND NOT EXISTS (SELECT 1 FROM staff s WHERE ${IS_HEAD})`, [mid]),
      queryCount(
        "SELECT COUNT(*) FROM exit_requests WHERE status = 'pending' AND date = $2::date AND ($1::int IS NULL OR maktab_id = $1)",
        [mid, uzToday()]),
    ]);
    res.json({
      students, with_face: withFace, teachers: staff?.teachers ?? 0, registered: staff?.registered ?? 0,
      classes_without_teacher: noTeacher, pending_exits: exits,
      attendance: mid === null ? null : await attendance(mid, students), // admin maktab tanlamagan
    });
  } catch (err) {
    logger.error({ err }, "bosh sahifa ma'lumoti");
    res.status(500).json({ error: "Ma'lumotni yuklab bo'lmadi" });
  }
});

export default router;
