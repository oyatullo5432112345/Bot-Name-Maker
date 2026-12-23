import { Router, type IRouter } from "express";
import { query } from "../lib/db.js";
import { getAuthUser, schoolOf } from "../modules/auth/session.js";

const router: IRouter = Router();

// GET /api/birthdays — bugungi tug'ilgan kunlar
router.get("/birthdays/today", async (req, res): Promise<void> => {
  const user = getAuthUser(req.headers.authorization);
  if (!user) { res.status(401).json({ error: "Avtorizatsiya talab etiladi" }); return; }
  const mid = schoolOf(user);

  try {
    const today = new Date();
    const month = today.getMonth() + 1;
    const day = today.getDate();

    const staffBdays = mid !== null
      ? await query<{ full_name: string; role: string; birthday: string }>(
          `SELECT full_name, role, birthday FROM staff
           WHERE birthday IS NOT NULL
             AND EXTRACT(MONTH FROM birthday) = $1
             AND EXTRACT(DAY FROM birthday) = $2
             AND maktab_id = $3`,
          [month, day, mid]
        )
      : await query<{ full_name: string; role: string; birthday: string }>(
          `SELECT full_name, role, birthday FROM staff
           WHERE birthday IS NOT NULL
             AND EXTRACT(MONTH FROM birthday) = $1
             AND EXTRACT(DAY FROM birthday) = $2`,
          [month, day]
        );

    const studentBdays = mid !== null
      ? await query<{ full_name: string; class_name: string; birthday: string }>(
          `SELECT full_name, class_name, birthday FROM users
           WHERE birthday IS NOT NULL
             AND EXTRACT(MONTH FROM birthday) = $1
             AND EXTRACT(DAY FROM birthday) = $2
             AND maktab_id = $3`,
          [month, day, mid]
        )
      : await query<{ full_name: string; class_name: string; birthday: string }>(
          `SELECT full_name, class_name, birthday FROM users
           WHERE birthday IS NOT NULL
             AND EXTRACT(MONTH FROM birthday) = $1
             AND EXTRACT(DAY FROM birthday) = $2`,
          [month, day]
        );

    const people = [
      ...staffBdays.map(s => ({ full_name: s.full_name, type: "staff" as const, info: s.role })),
      ...studentBdays.map(s => ({ full_name: s.full_name, type: "student" as const, info: s.class_name })),
    ];

    res.json(people);
  } catch (err) {
    res.status(500).json({ error: (err as Error).message });
  }
});

export default router;
