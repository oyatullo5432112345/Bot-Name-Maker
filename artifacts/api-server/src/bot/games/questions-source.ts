// Savollarni manbadan yuklash.
import { query, queryOne } from "../../lib/db.js";
import { generateMath, shuffle, shuffleOptions, type GQ } from "./questions.js";
import type { Src } from "./state.js";

export const VALID_MON_Q = `
  jsonb_typeof(q.options) = 'array'
  AND jsonb_array_length(q.options) BETWEEN 2 AND 10
  AND q.correct_index IS NOT NULL
  AND q.correct_index < jsonb_array_length(q.options)
  AND (q.correct_indices IS NULL OR COALESCE(array_length(q.correct_indices, 1), 0) <= 1)`;

export async function loadQuestions(src: Src, count: number): Promise<GQ[]> {
  if (src.kind === "math") return generateMath(src.level, count);

  if (src.kind === "set") {
    const row = await queryOne<{ questions: GQ[] }>("SELECT questions FROM tg_quiz_sets WHERE id = $1", [src.id]);
    return shuffle(row?.questions ?? []).slice(0, count).map(shuffleOptions);
  }

  if (src.kind === "mon") {
    const rows = await query<{ question: string; options: unknown; correct_index: number }>(
      `SELECT q.question, q.options, q.correct_index FROM monitoring_questions q
        WHERE q.test_id = $1 AND ${VALID_MON_Q}
        ORDER BY q.order_index`,
      [src.id]
    );
    const list: GQ[] = rows.map((r) => ({
      q: String(r.question).slice(0, 280),
      options: (r.options as unknown[]).map((o) => String(o).slice(0, 100)),
      correct: r.correct_index,
    }));
    return shuffle(list).slice(0, count).map(shuffleOptions);
  }

  const rows = await query<{ question: string; options: unknown; correct_index: number }>(
    // Jadvalda bir savol ko'p marta takrorlangan: har biri bir marta olinadi
    `SELECT * FROM (SELECT DISTINCT ON (question) question, options, correct_index FROM riddle_questions ORDER BY question) q
      ORDER BY random() LIMIT $1`,
    [count]
  );
  return rows.map((r) =>
    shuffleOptions({
      q: String(r.question).slice(0, 280),
      options: (r.options as unknown[]).map((o) => String(o).slice(0, 100)),
      correct: r.correct_index,
    })
  );
}
