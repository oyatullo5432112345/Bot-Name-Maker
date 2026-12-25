import { Router, type IRouter } from "express";
import { query } from "../../lib/db.js";
import { getAuthUser, schoolOf } from "../auth/session.js";
import { replyError } from "../../lib/reply-error.js";

const router: IRouter = Router();

// Bugun (Toshkent vaqti bilan) tug'ilgan xodim va o'quvchilar
router.get("/birthdays/today", async (req, res): Promise<void> => {
  const user = getAuthUser(req.headers.authorization);
  if (!user) { res.status(401).json({ error: "Avtorizatsiya talab etiladi" }); return; }
  try {
    res.json(await query<{ full_name: string; type: "staff" | "student"; info: string }>(
      `SELECT full_name, type, info FROM (
         SELECT full_name, 'staff' AS type, role AS info, birthday, maktab_id FROM staff
         UNION ALL
         SELECT full_name, 'student', class_name, birthday, maktab_id FROM users
       ) p
       WHERE to_char(birthday, 'MM-DD') = to_char(NOW() AT TIME ZONE 'Asia/Tashkent', 'MM-DD')
         AND ($1::int IS NULL OR maktab_id = $1)
       ORDER BY type, full_name`,
      [schoolOf(user)]
    ));
  } catch (err) {
    replyError(res, err);
  }
});

export default router;
