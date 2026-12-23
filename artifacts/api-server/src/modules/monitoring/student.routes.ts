// O'quvchi: ochiq test va so'rovnomalar, topshirish, reyting
import { Router, type IRouter, type Response } from "express";
import { z } from "zod";
import { query, queryOne } from "../../lib/db.js";
import { isoUtc } from "../../lib/iso-utc.js";
import { getAuthUser, schoolOf } from "../auth/session.js";
import { type User, STAFF_ROLES, str, roleOf, loginOf, pct, type TestRow, type QuestionRow, type StoredAnswer, attemptKey, studentUser, loadTest, sameSchool, fail } from "./monitoring.js";

const router: IRouter = Router();

type OpenItem = Pick<TestRow, "id" | "kind" | "title" | "subject" | "quarter" | "duration_minutes" | "is_anonymous" | "status" | "scheduled_open_at"> & { question_count: number };

router.get("/monitoring/student-home", async (req, res): Promise<void> => {
  const user = studentUser(req, res);
  if (!user) return;
  const className = str(user["class_name"]);
  const login = loginOf(user);
  const mid = schoolOf(user);

  try {
    // Shu o'quvchiga tegishli: ochiq test/so'rovnomalar, rejalashtirilganlar, yopilgan so'rovnomalar
    const items = await query<OpenItem>(
      `SELECT t.id, t.kind, t.title, t.subject, t.quarter, t.duration_minutes, t.is_anonymous, t.status, ${isoUtc("t.scheduled_open_at")} AS scheduled_open_at,
              (SELECT COUNT(*) FROM monitoring_questions q WHERE q.test_id = t.id)::int AS question_count
         FROM monitoring_tests t
        WHERE ($1::int IS NULL OR t.maktab_id = $1)
          AND (t.class_name IS NULL OR t.class_name = $2)
          AND (t.status = 'open' OR (t.status = 'draft' AND t.scheduled_open_at IS NOT NULL) OR (t.status = 'closed' AND t.kind = 'survey'))
        ORDER BY t.opens_at ASC NULLS LAST, t.scheduled_open_at ASC NULLS LAST, t.created_at DESC`,
      [mid, className]
    );

    // Qaysilarini allaqachon topshirgan
    const ids = items.map((i) => i.id);
    const keys = new Set<string>([login]);
    for (const i of items) keys.add(attemptKey(i, login));
    const doneRows = ids.length
      ? await query<{ test_id: string; student_login: string }>(
          `SELECT test_id, student_login FROM monitoring_attempts
            WHERE test_id = ANY($1::uuid[]) AND student_login = ANY($2::text[])`,
          [ids, [...keys]]
        )
      : [];
    const done = new Set(doneRows.map((r) => `${r.test_id}|${r.student_login}`));
    const isDone = (i: OpenItem) => done.has(`${i.id}|${attemptKey(i, login)}`);

    const pick = (i: OpenItem) => ({
      id: i.id, title: i.title, subject: i.subject, quarter: i.quarter,
      duration_minutes: i.duration_minutes, is_anonymous: i.is_anonymous, question_count: i.question_count,
    });

    const openTests = items.filter((i) => i.kind === "test" && i.status === "open" && !isDone(i)).map(pick);
    const upcoming = items
      .filter((i) => i.status === "draft" && i.scheduled_open_at)
      .map((i) => ({ ...pick(i), kind: i.kind, scheduled_open_at: i.scheduled_open_at as string }));
    const openSurveys = items.filter((i) => i.kind === "survey" && i.status === "open" && !isDone(i)).map(pick);
    const doneSurveys = items.filter((i) => i.kind === "survey" && isDone(i)).map((i) => ({ id: i.id, title: i.title }));

    const archive = await query<{ test_id: string; title: string; subject: string; quarter: number; score: number; total: number; submitted_at: string }>(
      `SELECT a.test_id, t.title, t.subject, t.quarter, a.score, a.total, ${isoUtc("a.submitted_at")} AS submitted_at
         FROM monitoring_attempts a JOIN monitoring_tests t ON t.id = a.test_id
        WHERE a.student_login = $1 AND t.kind = 'test'
        ORDER BY a.submitted_at DESC`,
      [login]
    );

    res.json({
      student_name: str(user["full_name"]),
      class_name: className,
      tests: {
        open: openTests,
        upcoming,
        archive: archive.map((a) => ({ ...a, percentage: pct(a.score, a.total) })),
      },
      surveys: { open: openSurveys, done: doneSurveys },
    });
  } catch (err) { fail(res, err, "Ma'lumotlarni yuklab bo'lmadi"); }
});

/** O'quvchi shu testni ishlay oladimi? (maktab, sinf, holat, bir martalik) */
async function studentAccess(user: User, testId: string | undefined, res: Response): Promise<TestRow | null> {
  const test = await loadTest(testId);
  const mid = schoolOf(user);
  const classOk = !test || !test.class_name || test.class_name === str(user["class_name"]);
  if (!test || test.status !== "open" || !classOk || (mid !== null && test.maktab_id !== mid)) {
    res.status(404).json({ error: "Topilmadi yoki hali ochilmagan / yopilgan" });
    return null;
  }
  const already = await queryOne(
    "SELECT 1 FROM monitoring_attempts WHERE test_id = $1 AND student_login = $2",
    [test.id, attemptKey(test, loginOf(user))]
  );
  if (already) { res.status(409).json({ error: "Siz bu bo'limni allaqachon topshirgansiz" }); return null; }
  return test;
}

router.get("/monitoring/tests/:id/take", async (req, res): Promise<void> => {
  const user = studentUser(req, res);
  if (!user) return;
  try {
    const test = await studentAccess(user, req.params["id"] as string | undefined, res);
    if (!test) return;
    const questions = await query<Pick<QuestionRow, "id" | "question" | "options" | "difficulty" | "time_seconds">>(
      "SELECT id, question, options, difficulty, time_seconds FROM monitoring_questions WHERE test_id = $1 ORDER BY order_index",
      [test.id]
    );
    res.json({
      test: {
        id: test.id, kind: test.kind, title: test.title, subject: test.subject, quarter: test.quarter,
        duration_minutes: test.duration_minutes, has_options: test.has_options, is_anonymous: test.is_anonymous,
        timed: test.timed, pause_seconds: test.pause_seconds,
      },
      questions,
      server_now: new Date().toISOString(),
    });
  } catch (err) { fail(res, err, "Yuklab bo'lmadi"); }
});

const SubmitBody = z.object({
  answers: z.array(z.object({
    question_id: z.string(),
    chosen_index: z.number().int().min(0).optional(),
    text_answer: z.string().max(300).optional(),
  })).max(300),
});

router.post("/monitoring/tests/:id/submit", async (req, res): Promise<void> => {
  const user = studentUser(req, res);
  if (!user) return;
  const parsed = SubmitBody.safeParse(req.body);
  if (!parsed.success) { res.status(400).json({ error: "Javoblar noto'g'ri shaklda" }); return; }

  try {
    const test = await studentAccess(user, req.params["id"] as string | undefined, res);
    if (!test) return;

    const questions = await query<Pick<QuestionRow, "id" | "options" | "correct_index" | "correct_text">>(
      "SELECT id, options, correct_index, correct_text FROM monitoring_questions WHERE test_id = $1", [test.id]
    );
    const byId = new Map(questions.map((q) => [q.id, q]));
    const norm = (s: string) => s.trim().toLowerCase().replace(/\s+/g, " ");

    let score = 0;
    const stored: StoredAnswer[] = [];
    const breakdown: { question_id: string; correct: boolean }[] = [];
    const seen = new Set<string>();

    for (const a of parsed.data.answers) {
      const q = byId.get(a.question_id);
      if (!q || seen.has(a.question_id)) continue;
      seen.add(a.question_id);

      if (test.kind === "survey") {
        const max = (q.options ?? []).length;
        if (a.chosen_index !== undefined && a.chosen_index < max) stored.push({ question_id: q.id, chosen_index: a.chosen_index });
        continue;
      }
      let ok = false;
      if (test.has_options) {
        ok = a.chosen_index !== undefined && q.correct_index === a.chosen_index;
        stored.push({ question_id: q.id, chosen_index: a.chosen_index });
      } else {
        ok = !!a.text_answer && !!q.correct_text && norm(a.text_answer) === norm(q.correct_text);
        stored.push({ question_id: q.id, text_answer: a.text_answer });
      }
      if (ok) score++;
      breakdown.push({ question_id: q.id, correct: ok });
    }

    if (test.kind === "survey" && stored.length < questions.length) {
      res.status(400).json({ error: "Barcha savollarga javob bering" });
      return;
    }

    const total = questions.length;
    const anonymous = test.kind === "survey" && test.is_anonymous;
    try {
      await query(
        `INSERT INTO monitoring_attempts (test_id, student_login, student_name, class_name, answers, score, total, maktab_id)
         VALUES ($1,$2,$3,$4,$5,$6,$7,$8)`,
        [test.id, attemptKey(test, loginOf(user)), anonymous ? "Anonim" : str(user["full_name"]),
         str(user["class_name"]), JSON.stringify(stored), test.kind === "survey" ? 0 : score, total, test.maktab_id]
      );
    } catch (err) {
      if ((err as { code?: string }).code === "23505") { res.status(409).json({ error: "Siz bu bo'limni allaqachon topshirgansiz" }); return; }
      throw err;
    }

    if (test.kind === "survey") { res.json({ kind: "survey", submitted: true }); return; }
    if (!test.show_result_immediately) { res.json({ kind: "test", submitted: true }); return; }
    res.json({ kind: "test", score, total, percentage: pct(score, total), correct_count: score, incorrect_count: total - score, breakdown });
  } catch (err) { fail(res, err, "Javoblarni yuborib bo'lmadi"); }
});

// Test bo'yicha reyting (o'quvchilarga). Anonim bo'lsa ismlar yashiriladi.
router.get("/monitoring/tests/:id/leaderboard", async (req, res): Promise<void> => {
  const user = getAuthUser(req.headers.authorization);
  if (!user) { res.status(401).json({ error: "Avtorizatsiya talab etiladi" }); return; }
  const test = await loadTest(req.params["id"] as string | undefined);
  if (!test || test.kind !== "test" || !sameSchool(user, test)) { res.status(404).json({ error: "Topilmadi" }); return; }
  try {
    const rows = await query<{ student_login: string; student_name: string; class_name: string; score: number; total: number }>(
      `SELECT student_login, student_name, class_name, score, total
         FROM monitoring_attempts WHERE test_id = $1 ORDER BY score DESC, submitted_at ASC`,
      [test.id]
    );
    const isStaff = STAFF_ROLES.includes(roleOf(user));
    const me = loginOf(user);
    res.json(rows.map((r, idx) => ({
      place: idx + 1,
      student_name: isStaff || !test.is_anonymous || r.student_login === me ? r.student_name : `O'quvchi #${idx + 1}`,
      class_name: r.class_name, score: r.score, total: r.total, is_me: r.student_login === me,
    })));
  } catch (err) { fail(res, err, "Reytingni yuklab bo'lmadi"); }
});

export default router;
