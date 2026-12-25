import { Router, type IRouter } from "express";
import { query, queryOne } from "../../lib/db.js";
import { requireAuth, requireManager, schoolOf, getAuthUser } from "../auth/session.js";
import { replyError } from "../../lib/reply-error.js";

const router: IRouter = Router();

// GET /api/teacher-subjects
router.get("/teacher-subjects", requireAuth, async (req, res): Promise<void> => {
  const class_id = req.query["class_id"] as string | undefined;
  const teacher_id = req.query["teacher_id"] as string | undefined;
  const mid = schoolOf(getAuthUser(req.headers.authorization));

  let sql = `SELECT t.id, t.teacher_id, t.class_id, t.subject, t.created_at,
                    s.full_name AS teacher_name, s.role AS teacher_role, c.name AS class_name
               FROM teacher_subjects t LEFT JOIN staff s ON s.id = t.teacher_id LEFT JOIN classes c ON c.id = t.class_id`;
  const params: unknown[] = [];
  const conditions: string[] = [];

  if (class_id) { conditions.push(`t.class_id = $${params.length + 1}`); params.push(class_id); }
  if (teacher_id) { conditions.push(`t.teacher_id = $${params.length + 1}`); params.push(teacher_id); }
  if (mid !== null) { conditions.push(`t.maktab_id = $${params.length + 1}`); params.push(mid); }

  if (conditions.length > 0) sql += " WHERE " + conditions.join(" AND ");
  sql += " ORDER BY t.subject";

  try {
    res.json(await query(sql, params));
  } catch (err) {
    replyError(res, err);
  }
});

// POST /api/teacher-subjects
router.post("/teacher-subjects", requireManager, async (req, res): Promise<void> => {
  const { teacher_id, class_id, subject } = req.body as {
    teacher_id?: string; class_id?: string; subject?: string;
  };

  if (!teacher_id || !class_id || typeof subject !== "string" || !subject.trim()) {
    res.status(400).json({ error: "teacher_id, class_id va subject kerak" });
    return;
  }

  const mid = schoolOf(getAuthUser(req.headers.authorization));

  try {
    // Xodim va sinf bitta maktabniki bo'lishi shart
    const pair = await queryOne<{ maktab_id: number }>(
      `SELECT s.maktab_id FROM staff s JOIN classes c ON c.maktab_id = s.maktab_id
        WHERE s.id::text = $1 AND c.id::text = $2 AND ($3::int IS NULL OR s.maktab_id = $3)`, [teacher_id, class_id, mid]
    );
    if (!pair) { res.status(404).json({ error: "Xodim yoki sinf topilmadi" }); return; }
    const data = await queryOne(
      `INSERT INTO teacher_subjects (teacher_id, class_id, subject, maktab_id)
       VALUES ($1, $2, $3, $4) RETURNING *`,
      [teacher_id, class_id, subject.trim(), pair.maktab_id]
    );
    res.status(201).json(data);
  } catch (err) {
    const e = err as { code?: string; message: string };
    if (e.code === "23505") {
      res.status(409).json({ error: "Bu o'qituvchi bu sinfga bu fandan allaqachon biriktirilgan" });
      return;
    }
    replyError(res, err);
  }
});

// DELETE /api/teacher-subjects/:id
router.delete("/teacher-subjects/:id", requireManager, async (req, res): Promise<void> => {
  const { id } = req.params;
  try {
    const mid = schoolOf(getAuthUser(req.headers.authorization));
    const row = await queryOne("DELETE FROM teacher_subjects WHERE id::text = $1 AND ($2::int IS NULL OR maktab_id = $2) RETURNING id", [id, mid]);
    if (!row) { res.status(404).json({ error: "Biriktirish topilmadi" }); return; }
    res.sendStatus(204);
  } catch (err) {
    replyError(res, err);
  }
});

export default router;
