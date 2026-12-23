// Xodimlar: test va so'rovnomalarni yaratish, tahrirlash, ochish-yopish, o'chirish
import { Router, type IRouter } from "express";
import type { PoolClient } from "pg";
import { z } from "zod";
import { pool, query, queryOne } from "../../lib/db.js";
import { schoolOf } from "../auth/session.js";
import { type Kind, loginOf, currentAcademicYear, currentQuarter, type TestRow, type QuestionRow, staffUser, canManage, managedTest, fail, TEST_COLUMNS } from "./monitoring.js";

const router: IRouter = Router();

router.get("/monitoring/tests", async (req, res): Promise<void> => {
  const user = staffUser(req, res);
  if (!user) return;
  const kind = req.query["kind"] === "survey" ? "survey" : req.query["kind"] === "test" ? "test" : null;
  try {
    const rows = await query<TestRow & { attempts_count: number; question_count: number }>(
      `SELECT ${TEST_COLUMNS},
              (SELECT COUNT(*) FROM monitoring_attempts a WHERE a.test_id = t.id)::int AS attempts_count,
              (SELECT COUNT(*) FROM monitoring_questions q WHERE q.test_id = t.id)::int AS question_count
         FROM monitoring_tests t
        WHERE ($1::int IS NULL OR t.maktab_id = $1)
          AND ($2::text IS NULL OR t.kind = $2)
        ORDER BY t.created_at DESC`,
      [schoolOf(user), kind]
    );
    res.json(rows.map((t) => ({ ...t, can_edit: canManage(user, t) })));
  } catch (err) { fail(res, err, "Ro'yxatni yuklab bo'lmadi"); }
});

const QuestionBody = z.object({
  question: z.string().trim().min(2).max(500),
  options: z.array(z.string().trim().min(1).max(200)).min(2).max(8).optional(),
  correct_index: z.number().int().min(0).optional(),
  correct_text: z.string().trim().min(1).max(200).optional(),
  difficulty: z.enum(["oson", "orta", "qiyin"]).default("orta"),
  time_seconds: z.number().int().min(5).max(600).nullable().optional(),
});

const TestBody = z.object({
  kind: z.enum(["test", "survey"]).default("test"),
  title: z.string().trim().min(3).max(200),
  subject: z.string().trim().min(2).max(100).default("So'rovnoma"),
  class_name: z.string().nullable().optional(),
  quarter: z.number().int().min(1).max(4).optional(),
  academic_year: z.string().min(4).optional(),
  duration_minutes: z.number().int().min(5).max(180).default(30),
  is_anonymous: z.boolean().default(false),
  show_result_immediately: z.boolean().default(true),
  has_options: z.boolean().default(true),
  scheduled_open_at: z.string().datetime().nullable().optional(),
  timed: z.boolean().default(true),
  pause_seconds: z.number().int().min(0).max(60).default(0),
  questions: z.array(QuestionBody).min(1).max(200),
});
type TestInput = Omit<z.infer<typeof TestBody>, "quarter" | "academic_year"> & { quarter: number; academic_year: string };

/** Chorak va o'quv yili ko'rsatilmasa — hozirgi sanaga qarab to'ldiriladi */
function withDefaults(d: z.infer<typeof TestBody>): TestInput {
  return { ...d, quarter: d.quarter ?? currentQuarter(), academic_year: d.academic_year ?? currentAcademicYear() };
}

/** Turga qarab maydonlarni normallashtiradi va savollarni tekshiradi. Xato bo'lsa matn qaytaradi. */
function normalize(d: TestInput, kind: Kind): string | null {
  if (kind === "survey") {
    // So'rovnoma: faqat variantli, vaqtsiz, to'g'ri javobsiz
    d.has_options = true; d.timed = false; d.pause_seconds = 0; d.duration_minutes = 0;
    d.show_result_immediately = false;
    for (const q of d.questions) {
      if (!q.options || q.options.length < 2) return `"${q.question}" savolida kamida 2 variant bo'lishi kerak`;
    }
    return null;
  }
  for (const q of d.questions) {
    if (d.has_options) {
      if (!q.options || q.options.length < 2) return `"${q.question}" savolida kamida 2 variant bo'lishi kerak`;
      if (q.correct_index === undefined || q.correct_index >= q.options.length) return `"${q.question}" savolida to'g'ri javob belgilanmagan`;
    } else if (!q.correct_text) {
      return `"${q.question}" savolida to'g'ri javob matni kiritilmagan`;
    }
  }
  return null;
}

async function insertQuestions(db: PoolClient, testId: string, d: TestInput, kind: Kind, mid: number): Promise<void> {
  for (let i = 0; i < d.questions.length; i++) {
    const q = d.questions[i]!;
    const withOptions = kind === "survey" || d.has_options;
    await db.query(
      `INSERT INTO monitoring_questions
         (test_id, question, options, correct_index, correct_text, order_index, difficulty, time_seconds, maktab_id)
       VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9)`,
      [
        testId, q.question,
        withOptions ? JSON.stringify(q.options) : "[]",
        kind === "test" && d.has_options ? q.correct_index : null,
        kind === "test" && !d.has_options ? q.correct_text : null,
        i, q.difficulty, d.timed && kind === "test" ? (q.time_seconds ?? null) : null, mid,
      ]
    );
  }
}

router.post("/monitoring/tests", async (req, res): Promise<void> => {
  const user = staffUser(req, res);
  if (!user) return;
  const parsed = TestBody.safeParse(req.body);
  if (!parsed.success) { res.status(400).json({ error: "Ma'lumotlar to'liq emas: " + parsed.error.issues[0]?.message }); return; }
  const d = withDefaults(parsed.data);
  const kind = d.kind;
  const problem = normalize(d, kind);
  if (problem) { res.status(400).json({ error: problem }); return; }

  const mid = schoolOf(user);
  if (mid === null) { res.status(400).json({ error: "Avval yuqoridagi ro'yxatdan maktabni tanlang" }); return; }
  const client = await pool.connect();
  try {
    await client.query("BEGIN");
    const ins = await client.query(
      `INSERT INTO monitoring_tests
         (kind, title, subject, class_name, quarter, academic_year, duration_minutes, is_anonymous,
          show_result_immediately, has_options, scheduled_open_at, status, created_by_login, timed, pause_seconds, maktab_id)
       VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,'draft',$12,$13,$14,$15)
       RETURNING id`,
      [kind, d.title, d.subject, d.class_name ?? null, d.quarter, d.academic_year, d.duration_minutes,
       d.is_anonymous, d.show_result_immediately, d.has_options, d.scheduled_open_at ?? null,
       loginOf(user), d.timed, d.pause_seconds, mid]
    );
    const id = ins.rows[0].id as string;
    await insertQuestions(client, id, d, kind, mid);
    await client.query("COMMIT");
    res.status(201).json({ id });
  } catch (err) {
    await client.query("ROLLBACK").catch(() => undefined);
    fail(res, err, "Saqlashda xatolik yuz berdi");
  } finally { client.release(); }
});

// To'liq ma'lumot (tahrirlash uchun) — to'g'ri javoblar bilan
router.get("/monitoring/tests/:id", async (req, res): Promise<void> => {
  const ctx = await managedTest(req, res);
  if (!ctx) return;
  try {
    const questions = await query<QuestionRow>(
      "SELECT * FROM monitoring_questions WHERE test_id = $1 ORDER BY order_index", [ctx.test.id]
    );
    const cnt = await queryOne<{ n: number }>("SELECT COUNT(*)::int AS n FROM monitoring_attempts WHERE test_id = $1", [ctx.test.id]);
    res.json({ ...ctx.test, attempts_count: cnt?.n ?? 0, questions });
  } catch (err) { fail(res, err, "Yuklab bo'lmadi"); }
});

router.put("/monitoring/tests/:id", async (req, res): Promise<void> => {
  const ctx = await managedTest(req, res);
  if (!ctx) return;
  const parsed = TestBody.safeParse(req.body);
  if (!parsed.success) { res.status(400).json({ error: "Ma'lumotlar to'liq emas: " + parsed.error.issues[0]?.message }); return; }
  const d = withDefaults(parsed.data);
  const kind = ctx.test.kind; // tur o'zgarmaydi
  const problem = normalize(d, kind);
  if (problem) { res.status(400).json({ error: problem }); return; }

  const client = await pool.connect();
  try {
    await client.query("BEGIN");
    const cnt = await client.query("SELECT COUNT(*)::int AS n FROM monitoring_attempts WHERE test_id = $1", [ctx.test.id]);
    const locked = (cnt.rows[0].n as number) > 0;

    if (locked) {
      // Javoblar bor: savollar, variantlar va anonimlik o'zgarmaydi — faqat umumiy sozlamalar
      await client.query(
        `UPDATE monitoring_tests
            SET title=$1, subject=$2, class_name=$3, quarter=$4, academic_year=$5, scheduled_open_at=$6
          WHERE id=$7`,
        [d.title, d.subject, d.class_name ?? null, d.quarter, d.academic_year, d.scheduled_open_at ?? null, ctx.test.id]
      );
    } else {
      await client.query(
        `UPDATE monitoring_tests
            SET title=$1, subject=$2, class_name=$3, quarter=$4, academic_year=$5, duration_minutes=$6,
                is_anonymous=$7, show_result_immediately=$8, has_options=$9, scheduled_open_at=$10,
                timed=$11, pause_seconds=$12
          WHERE id=$13`,
        [d.title, d.subject, d.class_name ?? null, d.quarter, d.academic_year, d.duration_minutes,
         d.is_anonymous, d.show_result_immediately, d.has_options, d.scheduled_open_at ?? null,
         d.timed, d.pause_seconds, ctx.test.id]
      );
      await client.query("DELETE FROM monitoring_questions WHERE test_id = $1", [ctx.test.id]);
      await insertQuestions(client, ctx.test.id, d, kind, ctx.test.maktab_id);
    }
    await client.query("COMMIT");
    res.json({ ok: true, questions_locked: locked });
  } catch (err) {
    await client.query("ROLLBACK").catch(() => undefined);
    fail(res, err, "Saqlashda xatolik yuz berdi");
  } finally { client.release(); }
});

router.patch("/monitoring/tests/:id/status", async (req, res): Promise<void> => {
  const ctx = await managedTest(req, res);
  if (!ctx) return;
  const parsed = z.object({ status: z.enum(["draft", "open", "closed"]) }).safeParse(req.body);
  if (!parsed.success) { res.status(400).json({ error: "Noto'g'ri holat" }); return; }
  try {
    await query(
      `UPDATE monitoring_tests
          SET status = $1::text,
              opens_at  = CASE WHEN $1::text = 'open'   THEN COALESCE(opens_at, NOW()) ELSE opens_at END,
              closes_at = CASE WHEN $1::text = 'closed' THEN NOW() ELSE closes_at END,
              scheduled_open_at = CASE WHEN $1::text = 'open' THEN NULL ELSE scheduled_open_at END
        WHERE id = $2`,
      [parsed.data.status, ctx.test.id]
    );
    res.json({ ok: true });
  } catch (err) { fail(res, err, "Holatni o'zgartirib bo'lmadi"); }
});

router.delete("/monitoring/tests/:id", async (req, res): Promise<void> => {
  const ctx = await managedTest(req, res);
  if (!ctx) return;
  try {
    await query("DELETE FROM monitoring_tests WHERE id = $1", [ctx.test.id]);
    res.json({ ok: true });
  } catch (err) { fail(res, err, "O'chirib bo'lmadi"); }
});

export default router;
