import { Router, type IRouter } from "express";
import { SHIFT_SQL, shiftTimesFor } from "../../lib/period-times.js";
import { query, queryOne } from "../../lib/db.js";
import { requireAuth, requireManager, schoolOf, getAuthUser } from "../auth/session.js";

const router: IRouter = Router();

/** Sinf (va o'qituvchi) shu maktabniki bo'lsa — maktab raqami, aks holda null. mid = null — admin, istalgan maktab. */
async function schoolOfLesson(classId: string, teacherId: string | null, mid: number | null): Promise<number | null> {
  const row = await queryOne<{ maktab_id: number }>(
    `SELECT c.maktab_id FROM classes c
      WHERE c.id::text = $1 AND ($3::int IS NULL OR c.maktab_id = $3)
        AND ($2::text IS NULL OR EXISTS (SELECT 1 FROM staff s WHERE s.id::text = $2 AND s.maktab_id = c.maktab_id))`,
    [classId, teacherId, mid]
  );
  return row?.maktab_id ?? null;
}
const NOT_FOUND = "Sinf yoki o'qituvchi topilmadi";

const DAY_NAMES: Record<number, string> = {
  1: "Dushanba", 2: "Seshanba", 3: "Chorshanba",
  4: "Payshanba", 5: "Juma", 6: "Shanba",
};

export async function enrichEntry(entry: {
  id: string; class_id: string; day_of_week: number;
  period: number; subject: string; teacher_id: string | null; created_at: string; maktab_id?: number | null;
}) {
  let teacher_name: string | null = null;

  if (entry.teacher_id) {
    const staff = await queryOne<{ full_name: string }>(
      "SELECT full_name FROM staff WHERE id = $1", [entry.teacher_id]
    );
    teacher_name = staff?.full_name ?? null;
  }

  const cls = await queryOne<{ name: string; smena: number }>(
    `SELECT c.name, ${SHIFT_SQL} AS smena FROM classes c LEFT JOIN maktablar m ON m.id = c.maktab_id WHERE c.id = $1`, [entry.class_id]);
  const smena = cls?.smena ?? 0;
  const pt = await shiftTimesFor(entry.maktab_id ?? null, smena);
  return {
    ...entry,
    teacher_name,
    class_name: cls?.name ?? null,
    smena,
    day_name: DAY_NAMES[entry.day_of_week] ?? "",
    period_time: pt[entry.period] ?? "",
  };
}

// GET /api/timetable
router.get("/timetable", requireAuth, async (req, res): Promise<void> => {
  const class_id = req.query["class_id"] as string | undefined;
  const teacher_id = req.query["teacher_id"] as string | undefined;
  const mid = schoolOf(getAuthUser(req.headers.authorization));

  try {
    let sql = "SELECT * FROM timetable";
    const params: unknown[] = [];
    const conditions: string[] = [];

    if (class_id) { conditions.push(`class_id = $${params.length + 1}`); params.push(class_id); }
    if (teacher_id) { conditions.push(`teacher_id = $${params.length + 1}`); params.push(teacher_id); }
    if (mid !== null) { conditions.push(`maktab_id = $${params.length + 1}`); params.push(mid); }

    if (conditions.length > 0) sql += " WHERE " + conditions.join(" AND ");
    sql += " ORDER BY day_of_week, period";

    const data = await query(sql, params);
    const enriched = await Promise.all((data).map(enrichEntry));
    res.json(enriched);
  } catch (err) {
    res.status(500).json({ error: (err as Error).message });
  }
});

// POST /api/timetable
router.post("/timetable", requireManager, async (req, res): Promise<void> => {
  const { class_id, day_of_week, period, subject, teacher_id } = req.body as {
    class_id?: string; day_of_week?: number; period?: number;
    subject?: string; teacher_id?: string | null;
  };

  if (!class_id || !day_of_week || !period || !subject?.trim()) {
    res.status(400).json({ error: "class_id, day_of_week, period va subject kerak" });
    return;
  }
  if (day_of_week < 1 || day_of_week > 6 || period < 1 || period > 8) {
    res.status(400).json({ error: "Noto'g'ri kun yoki dars raqami" });
    return;
  }

  const mid = schoolOf(getAuthUser(req.headers.authorization));

  try {
    const maktabId = await schoolOfLesson(class_id, teacher_id ?? null, mid);
    if (maktabId === null) { res.status(404).json({ error: NOT_FOUND }); return; }
    const data = await queryOne<{
      id: string; class_id: string; day_of_week: number;
      period: number; subject: string; teacher_id: string | null; created_at: string;
    }>(
      `INSERT INTO timetable (class_id, day_of_week, period, subject, teacher_id, maktab_id)
       VALUES ($1, $2, $3, $4, $5, $6)
       ON CONFLICT (class_id, day_of_week, period)
       DO UPDATE SET subject = EXCLUDED.subject, teacher_id = EXCLUDED.teacher_id
       RETURNING *`,
      [class_id, day_of_week, period, subject.trim(), teacher_id ?? null, maktabId]
    );

    const enriched = await enrichEntry(data!);
    res.status(201).json(enriched);
  } catch (err) {
    res.status(500).json({ error: (err as Error).message });
  }
});

// PUT /api/timetable/:id
router.put("/timetable/:id", requireManager, async (req, res): Promise<void> => {
  const { id } = req.params;
  const { subject, teacher_id } = req.body as { subject?: string; teacher_id?: string | null };

  const setClauses: string[] = [];
  const values: unknown[] = [];
  let idx = 1;

  if (subject?.trim()) { setClauses.push(`subject = $${idx++}`); values.push(subject.trim()); }
  if (teacher_id !== undefined) { setClauses.push(`teacher_id = $${idx++}`); values.push(teacher_id); }

  if (setClauses.length === 0) {
    res.status(400).json({ error: "Yangilanadigan maydon yo'q" });
    return;
  }

  const mid = schoolOf(getAuthUser(req.headers.authorization));
  const lesson = await queryOne<{ class_id: string }>("SELECT class_id FROM timetable WHERE id::text = $1", [id]);
  if (!lesson) { res.status(404).json({ error: "Yozuv topilmadi" }); return; }
  if (await schoolOfLesson(lesson.class_id, teacher_id ?? null, mid) === null) { res.status(404).json({ error: NOT_FOUND }); return; }

  values.push(id);
  const data = await queryOne<{
    id: string; class_id: string; day_of_week: number;
    period: number; subject: string; teacher_id: string | null; created_at: string;
  }>(
    `UPDATE timetable SET ${setClauses.join(", ")} WHERE id = $${idx} RETURNING *`,
    values
  );

  if (!data) {
    res.status(404).json({ error: "Yozuv topilmadi" });
    return;
  }

  const enriched = await enrichEntry(data);
  res.json(enriched);
});

// DELETE /api/timetable/:id
router.delete("/timetable/:id", requireManager, async (req, res): Promise<void> => {
  const { id } = req.params;
  try {
    const mid = schoolOf(getAuthUser(req.headers.authorization));
    const row = await queryOne(
      `DELETE FROM timetable t USING classes c
        WHERE t.id::text = $1 AND c.id = t.class_id AND ($2::int IS NULL OR c.maktab_id = $2) RETURNING t.id`, [id, mid]
    );
    if (!row) { res.status(404).json({ error: "Yozuv topilmadi" }); return; }
    res.sendStatus(204);
  } catch (err) {
    res.status(500).json({ error: (err as Error).message });
  }
});

export default router;
