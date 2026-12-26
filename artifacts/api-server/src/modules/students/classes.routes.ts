import { Router, type IRouter } from "express";
import { query, queryOne, queryCount } from "../../lib/db.js";
import {
  ListClassesResponse,
  CreateClassBody,
  DeleteClassParams,
  AssignTeacherParams,
  AssignTeacherBody,
  AssignTeacherResponse,
} from "@workspace/api-zod";
import { oquvchiTili, tilTayyor } from "../../lib/til.js";
import { requireAuth, requireManager, getAuthUser, schoolOf } from "../auth/session.js";
import { egasizlarniOchir } from "../rasmlar/ombor.js";
import { IS_HEAD, setClassTeacher } from "../staff/class-teacher.js";
import { compareClass } from "../../lib/class-name.js";
import { replyError } from "../../lib/reply-error.js";

const router: IRouter = Router();

// GET /api/classes — o'z maktabi (admin → barcha; token yo'q → 3-maktab)
router.get("/classes", async (req, res): Promise<void> => {
  try {
    const user = getAuthUser(req.headers.authorization);
    const mid = user ? schoolOf(user) : 3; // token bo'lmasa eski public = 3-maktab
    // Rahbar va o'quvchi soni bitta so'rovda. Rahbar nomi va ID kirmaganlarga ko'rsatilmaydi.
    const rows = await query<{ id: string; name: string; created_at: string; teacher_id: string | null; teacher_name: string | null; student_count: number }>(
      `SELECT c.id, c.name, c.created_at, h.teacher_id, h.teacher_name,
              (SELECT COUNT(*) FROM users u WHERE u.class_name = c.name AND u.maktab_id = c.maktab_id) AS student_count
         FROM classes c LEFT JOIN LATERAL (
           SELECT (array_agg(s.id ORDER BY (s.id = c.teacher_id) DESC NULLS LAST, s.full_name, s.id))[1] AS teacher_id,
                  string_agg(s.full_name, ', ' ORDER BY (s.id = c.teacher_id) DESC NULLS LAST, s.full_name, s.id) AS teacher_name
             FROM staff s WHERE ${IS_HEAD}) h ON true
        ${mid !== null ? "WHERE c.maktab_id = $1" : ""}`, mid !== null ? [mid] : []);
    const sorted = rows.sort((a, b) => (parseInt(a.name) || 0) - (parseInt(b.name) || 0) || a.name.localeCompare(b.name));
    const classesWithDetails = sorted.map((c) => ({ ...c, teacher_id: user ? c.teacher_id : null, teacher_name: user ? c.teacher_name || null : null }));

    res.json(ListClassesResponse.parse(classesWithDetails));
  } catch (err) {
    replyError(res, err);
  }
});

// POST /api/classes/bulk
router.post("/classes/bulk", requireManager, async (req, res): Promise<void> => {
  const mid = schoolOf(getAuthUser(req.headers.authorization)) ?? 3;
  const { names } = req.body as { names: string[] };
  if (!Array.isArray(names) || names.length === 0) {
    res.status(400).json({ error: "names massivi bo'sh" });
    return;
  }

  const created: { id: string; name: string }[] = [];
  const errors: { name: string; error: string }[] = [];

  for (const name of names) {
    const trimmed = name.trim();
    if (!trimmed) continue;
    try {
      const data = await queryOne<{ id: string; name: string }>(
        "INSERT INTO classes (name, maktab_id, created_at) VALUES ($1, $2, $3) RETURNING id, name",
        [trimmed, mid, new Date().toISOString()]
      );
      if (data) created.push(data);
    } catch (err) {
      errors.push({ name: trimmed, error: (err as Error).message });
    }
  }

  res.status(201).json({ created, errors });
});

// POST /api/classes
router.post("/classes", requireManager, async (req, res): Promise<void> => {
  const parsed = CreateClassBody.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.message });
    return;
  }

  try {
    const mid = schoolOf(getAuthUser(req.headers.authorization)) ?? 3;
    const data = await queryOne<{ id: string; name: string; teacher_id: string | null; created_at: string }>(
      "INSERT INTO classes (name, maktab_id, created_at) VALUES ($1, $2, $3) RETURNING id, name, teacher_id, created_at",
      [parsed.data.name, mid, new Date().toISOString()]
    );

    if (!data) {
      res.status(500).json({ error: "Sinf qo'shishda xatolik" });
      return;
    }
    res.status(201).json({ id: data.id, name: data.name, teacher_id: data.teacher_id ?? null, teacher_name: null, student_count: 0, created_at: data.created_at });
  } catch (err) {
    const msg = (err as Error).message ?? "";
    if (msg.includes("unique") || msg.includes("duplicate")) {
      res.status(409).json({ error: `"${parsed.data.name}" nomli sinf allaqachon mavjud` });
    } else {
      replyError(res, err);
    }
  }
});

// DELETE /api/classes/:id
router.delete("/classes/:id", requireManager, async (req, res): Promise<void> => {
  const params = DeleteClassParams.safeParse(req.params);
  if (!params.success) {
    res.status(400).json({ error: params.error.message });
    return;
  }
  const mid = schoolOf(getAuthUser(req.headers.authorization));
  if (mid !== null) await query("DELETE FROM classes WHERE id = $1 AND maktab_id = $2", [params.data.id, mid]);
  else await query("DELETE FROM classes WHERE id = $1", [params.data.id]);
  egasizlarniOchir();
  res.sendStatus(204);
});

// #13: sinflar smenasi ro'yxati (id, nom, smena) — 2 smenali maktab admin paneli uchun. Belgilanmagan sinf 1-smenada.
router.get("/classes/smenalar", requireAuth, async (req, res): Promise<void> => {
  const mid = schoolOf(getAuthUser(req.headers.authorization));
  const wsql = mid !== null ? "WHERE maktab_id = $1 AND name <> ''" : "WHERE name <> ''";
  const rows = await query<{ id: string; name: string; smena: number }>(
    `SELECT id, name, COALESCE(smena, 1) AS smena FROM classes ${wsql}`,
    mid !== null ? [mid] : []
  ).catch(() => [] as { id: string; name: string; smena: number }[]);
  res.json(rows.sort((a, b) => compareClass(a.name, b.name)));
});

// #13: sinf smenasini belgilash (1/2 yoki null). Faqat 2 smenali maktablarda ishlatiladi.
router.patch("/classes/:id/smena", requireManager, async (req, res): Promise<void> => {
  const id = String(req.params["id"] ?? "");
  if (!id) { res.status(400).json({ error: "id kerak" }); return; }
  const raw = (req.body as { smena?: number | null }).smena;
  const smena = raw === 1 || raw === 2 ? raw : null; // boshqa qiymat → tozalanadi
  const mid = schoolOf(getAuthUser(req.headers.authorization));
  if (mid !== null) await query("UPDATE classes SET smena = $2 WHERE id = $1 AND maktab_id = $3", [id, smena, mid]);
  else await query("UPDATE classes SET smena = $2 WHERE id = $1", [id, smena]);
  res.json({ ok: true, smena });
});

// Ilovani ruschaga almashtirish kimga taklif qilinadi: rus sinf o'quvchisi va rus sinfi bor maktab xodimlari
router.get("/til", requireAuth, async (req, res): Promise<void> => {
  const u = getAuthUser(req.headers.authorization)!;
  if (u.role === "student") { res.json({ rus: (await oquvchiTili(String(u["login"]))) === "ru" }); return; }
  await tilTayyor;
  res.json({ rus: Boolean(await queryOne("SELECT 1 FROM classes WHERE til = 'ru' AND maktab_id = $1 LIMIT 1", [schoolOf(u)])) });
});

// Rus sinflar: guruhiga keldi-ketdi ruscha, rasmiy xabarlar ikki tilda boradi
router.get("/classes/rus", requireAuth, async (req, res): Promise<void> => {
  await tilTayyor;
  const rows = await query<{ id: string }>("SELECT id::text AS id FROM classes WHERE til = 'ru' AND ($1::int IS NULL OR maktab_id = $1)", [schoolOf(getAuthUser(req.headers.authorization))]);
  res.json(rows.map((r) => r.id));
});

router.patch("/classes/:id/til", requireManager, async (req, res): Promise<void> => {
  await tilTayyor;
  const rus = (req.body as { rus?: unknown } | undefined)?.rus === true;
  const r = await queryOne("UPDATE classes SET til = $2 WHERE id::text = $1 AND ($3::int IS NULL OR maktab_id = $3) RETURNING id", [req.params["id"], rus ? "ru" : null, schoolOf(getAuthUser(req.headers.authorization))]);
  if (!r) { res.status(404).json({ error: "Sinf topilmadi" }); return; }
  res.json({ rus });
});

// PATCH /api/classes/:id/assign-teacher
router.patch("/classes/:id/assign-teacher", requireManager, async (req, res): Promise<void> => {
  const params = AssignTeacherParams.safeParse(req.params);
  if (!params.success) {
    res.status(400).json({ error: params.error.message });
    return;
  }

  const body = AssignTeacherBody.safeParse(req.body);
  if (!body.success) {
    res.status(400).json({ error: body.error.message });
    return;
  }

  const mid = schoolOf(getAuthUser(req.headers.authorization));
  const pair = await queryOne<{ class_id: string; staff_id: string }>(
    `SELECT c.id AS class_id, s.id AS staff_id FROM classes c JOIN staff s ON s.maktab_id = c.maktab_id
      WHERE c.id::text = $1 AND s.id::text = $2 AND ($3::int IS NULL OR c.maktab_id = $3)`,
    [params.data.id, body.data.staff_id, mid]
  );
  if (!pair) { res.status(404).json({ error: "Sinf yoki xodim topilmadi" }); return; }
  await setClassTeacher(pair.class_id, pair.staff_id);
  const data = await queryOne<{ id: string; name: string; teacher_id: string | null; created_at: string }>(
    "SELECT id, name, teacher_id, created_at FROM classes WHERE id = $1", [pair.class_id]
  );

  if (!data) {
    res.status(404).json({ error: "Sinf topilmadi" });
    return;
  }

  const [staffRow, student_count] = await Promise.all([
    queryOne<{ full_name: string }>("SELECT full_name FROM staff WHERE id = $1", [body.data.staff_id]),
    queryCount("SELECT COUNT(*) FROM users WHERE class_name = $1", [data.name]),
  ]);

  res.json(AssignTeacherResponse.parse({
    id: data.id,
    name: data.name,
    teacher_id: data.teacher_id,
    teacher_name: staffRow?.full_name ?? null,
    student_count,
    created_at: data.created_at,
  }));
});

export default router;
