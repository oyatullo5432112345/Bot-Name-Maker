// Natijalar, statistika va rahbariyat tahlili
import { Router, type IRouter } from "express";
import { query } from "../../lib/db.js";
import { isoUtc } from "../../lib/iso-utc.js";
import { schoolOf } from "../auth/session.js";
import { pct, type QuestionRow, parseAnswers, analyticsUser, managedTest, fail } from "./monitoring.js";

const router: IRouter = Router();

// Test: o'quvchilar ro'yxati (ism bilan). So'rovnoma: ism ko'rsatilmaydi — faqat sinflar kesimi.
router.get("/monitoring/tests/:id/results", async (req, res): Promise<void> => {
  const ctx = await managedTest(req, res);
  if (!ctx) return;
  try {
    if (ctx.test.kind === "survey") { res.json([]); return; }
    const rows = await query<{ student_login: string; student_name: string; class_name: string; score: number; total: number; submitted_at: string }>(
      `SELECT student_login, student_name, class_name, score, total, ${isoUtc("submitted_at")} AS submitted_at
         FROM monitoring_attempts a WHERE test_id = $1 ORDER BY score DESC, a.submitted_at ASC`,
      [ctx.test.id]
    );
    res.json(rows.map((r) => ({ ...r, percentage: pct(r.score, r.total) })));
  } catch (err) { fail(res, err, "Natijalarni yuklab bo'lmadi"); }
});

// Savollar kesimida statistika: har variantni nechta o'quvchi tanlagani + sinflar bo'yicha ishtirok
router.get("/monitoring/tests/:id/stats", async (req, res): Promise<void> => {
  const ctx = await managedTest(req, res);
  if (!ctx) return;
  try {
    const questions = await query<QuestionRow>(
      "SELECT * FROM monitoring_questions WHERE test_id = $1 ORDER BY order_index", [ctx.test.id]
    );
    const attempts = await query<{ class_name: string; answers: unknown }>(
      "SELECT class_name, answers FROM monitoring_attempts WHERE test_id = $1", [ctx.test.id]
    );

    const counts = new Map<string, number[]>();
    const answered = new Map<string, number>();
    for (const q of questions) {
      counts.set(q.id, (q.options ?? []).map(() => 0));
      answered.set(q.id, 0);
    }
    const byClass = new Map<string, number>();
    for (const a of attempts) {
      byClass.set(a.class_name || "—", (byClass.get(a.class_name || "—") ?? 0) + 1);
      for (const ans of parseAnswers(a.answers)) {
        const arr = counts.get(ans.question_id);
        if (!arr || typeof ans.chosen_index !== "number") continue;
        if (ans.chosen_index >= 0 && ans.chosen_index < arr.length) {
          arr[ans.chosen_index] = (arr[ans.chosen_index] ?? 0) + 1;
          answered.set(ans.question_id, (answered.get(ans.question_id) ?? 0) + 1);
        }
      }
    }

    res.json({
      kind: ctx.test.kind,
      total: attempts.length,
      by_class: [...byClass.entries()]
        .map(([class_name, count]) => ({ class_name, count }))
        .sort((a, b) => a.class_name.localeCompare(b.class_name, undefined, { numeric: true })),
      questions: questions.map((q) => ({
        id: q.id,
        question: q.question,
        options: q.options ?? [],
        counts: counts.get(q.id) ?? [],
        answered: answered.get(q.id) ?? 0,
        // To'g'ri javob faqat testda ko'rsatiladi
        correct_index: ctx.test.kind === "test" ? q.correct_index : null,
      })),
    });
  } catch (err) { fail(res, err, "Statistikani yuklab bo'lmadi"); }
});

// ─── Tahlil va reyting (faqat kind = 'test'), rahbariyat uchun ───────────────
router.get("/monitoring/analytics/overview", async (req, res): Promise<void> => {
  const user = analyticsUser(req, res);
  if (!user) return;
  const mid = schoolOf(user);
  try {
    const classRows = await query<{ class_name: string; ts: string; tm: string; n: string }>(
      `SELECT a.class_name, SUM(a.score) AS ts, SUM(a.total) AS tm, COUNT(*) AS n
         FROM monitoring_attempts a JOIN monitoring_tests t ON t.id = a.test_id
        WHERE t.kind = 'test' AND ($1::int IS NULL OR a.maktab_id = $1)
        GROUP BY a.class_name`,
      [mid]
    );
    const studentRows = await query<{ student_login: string; student_name: string; class_name: string; ts: string; tm: string; n: string }>(
      `SELECT a.student_login, a.student_name, a.class_name, SUM(a.score) AS ts, SUM(a.total) AS tm, COUNT(*) AS n
         FROM monitoring_attempts a JOIN monitoring_tests t ON t.id = a.test_id
        WHERE t.kind = 'test' AND ($1::int IS NULL OR a.maktab_id = $1)
        GROUP BY a.student_login, a.student_name, a.class_name`,
      [mid]
    );

    const totalScore = classRows.reduce((s, r) => s + Number(r.ts), 0);
    const totalMax = classRows.reduce((s, r) => s + Number(r.tm), 0);
    const totalAttempts = classRows.reduce((s, r) => s + Number(r.n), 0);

    const rank = <T extends { percentage: number }>(rows: T[]) =>
      rows.sort((a, b) => b.percentage - a.percentage).map((r, i) => ({ ...r, place: i + 1 }));

    res.json({
      school_percentage: pct(totalScore, totalMax),
      total_attempts: totalAttempts,
      class_ranking: rank(classRows.map((c) => ({ class_name: c.class_name, percentage: pct(Number(c.ts), Number(c.tm)), attempts: Number(c.n) }))),
      student_ranking: rank(studentRows.map((s) => ({
        student_login: s.student_login, student_name: s.student_name, class_name: s.class_name,
        percentage: pct(Number(s.ts), Number(s.tm)), attempts: Number(s.n),
      }))),
    });
  } catch (err) { fail(res, err, "Tahlilni yuklab bo'lmadi"); }
});

router.get("/monitoring/analytics/class/:className", async (req, res): Promise<void> => {
  const user = analyticsUser(req, res);
  if (!user) return;
  const className = req.params["className"] as string;
  const mid = schoolOf(user);
  try {
    const subjectRows = await query<{ subject: string; ts: string; tm: string; n: string }>(
      `SELECT t.subject, SUM(a.score) AS ts, SUM(a.total) AS tm, COUNT(*) AS n
         FROM monitoring_attempts a JOIN monitoring_tests t ON t.id = a.test_id
        WHERE t.kind = 'test' AND a.class_name = $1 AND ($2::int IS NULL OR a.maktab_id = $2)
        GROUP BY t.subject ORDER BY t.subject`,
      [className, mid]
    );
    const studentRows = await query<{ student_login: string; student_name: string; ts: string; tm: string; n: string }>(
      `SELECT a.student_login, a.student_name, SUM(a.score) AS ts, SUM(a.total) AS tm, COUNT(*) AS n
         FROM monitoring_attempts a JOIN monitoring_tests t ON t.id = a.test_id
        WHERE t.kind = 'test' AND a.class_name = $1 AND ($2::int IS NULL OR a.maktab_id = $2)
        GROUP BY a.student_login, a.student_name`,
      [className, mid]
    );
    res.json({
      class_name: className,
      subjects: subjectRows.map((s) => ({ subject: s.subject, percentage: pct(Number(s.ts), Number(s.tm)), attempts: Number(s.n) })),
      students: studentRows
        .map((s) => ({ student_login: s.student_login, student_name: s.student_name, percentage: pct(Number(s.ts), Number(s.tm)), attempts: Number(s.n) }))
        .sort((a, b) => b.percentage - a.percentage)
        .map((s, i) => ({ ...s, place: i + 1 })),
    });
  } catch (err) { fail(res, err, "Sinf tahlilini yuklab bo'lmadi"); }
});

export default router;
