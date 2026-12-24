// O'yin yakunida tanga va reyting.
import { query, queryOne } from "../../lib/db.js";
import { logger } from "../../lib/logger.js";
import { addCoins } from "../../modules/games/coins.js";
import { DAILY_CAP, PARTICIPATION, PRIZES, RATING_PLACE_BONUS, type Game, type Player } from "./game.js";

export async function awardTanga(g: Game, list: Player[]): Promise<Map<number, number>> {
  const given = new Map<number, number>();
  if (!g.awards) return given;
  const enoughPlayers = list.length >= 3;
  const enoughQuestions = g.idx + 1 >= Math.min(5, g.questions.length);
  if (!enoughPlayers || !enoughQuestions) return given;

  for (let i = 0; i < list.length; i++) {
    const p = list[i]!;
    if (!p.login) continue;
    // Kamida bitta to'g'ri javob bergan o'quvchi mukofot oladi
    const want = p.correct > 0 ? (PRIZES[i] ?? 0) + PARTICIPATION : 0;
    if (want <= 0) continue;
    const today = await queryOne<{ total: number }>(
      `SELECT COALESCE(SUM(amount), 0)::int AS total FROM tanga_logs
        WHERE user_login = $1 AND source = 'tg_oyin'
          AND (created_at AT TIME ZONE 'Asia/Tashkent')::date = (NOW() AT TIME ZONE 'Asia/Tashkent')::date`,
      [p.login]
    ).catch(() => null);
    const amount = Math.min(want, Math.max(0, DAILY_CAP - (today?.total ?? 0)));
    if (amount <= 0) continue;
    const place = i < 3 ? `${i + 1}-o'rin` : "qatnashgani uchun";
    try {
      await addCoins(query, p.login, amount, `Bilimlar jangi (${g.className}) — ${place}`, "tg_oyin", p.maktabId);
      given.set(p.id, amount);
    } catch (err) {
      logger.warn({ err }, "Tanga yozilmadi");
    }
  }
  return given;
}

/** O'yinchilar reytingi va ligasini yangilash. Qaytaradi: id → {oldRating, newRating} */
export async function updateRatings(g: Game, list: Player[], asked: number): Promise<Map<number, { before: number; after: number }>> {
  const out = new Map<number, { before: number; after: number }>();
  const rated = list.length >= 2 && asked >= 3;
  const ids = list.map((p) => p.id);
  const prev = await query<{ tg_id: number; rating: number }>(
    "SELECT tg_id, rating FROM tg_player_stats WHERE tg_id = ANY($1::bigint[])",
    [ids]
  ).catch(() => [] as { tg_id: number; rating: number }[]);
  const prevMap = new Map(prev.map((r) => [Number(r.tg_id), Number(r.rating)]));

  for (let i = 0; i < list.length; i++) {
    const p = list[i]!;
    const scored = p.score > 0;
    const delta = rated ? Math.round(p.score / 5) + (scored ? RATING_PLACE_BONUS[i] ?? 0 : 0) : 0;
    const before = prevMap.get(p.id) ?? 0;
    const win = rated && scored && i === 0 ? 1 : 0;
    const podium = rated && scored && i < 3 ? 1 : 0;
    await query(
      `INSERT INTO tg_player_stats (tg_id, name, login, class_name, rating, games, wins, podiums, correct, answered, best_streak, updated_at)
       VALUES ($1, $2, $3, $4, $5, 1, $6, $7, $8, $9, $10, NOW())
       ON CONFLICT (tg_id) DO UPDATE SET
         name = EXCLUDED.name,
         login = COALESCE(EXCLUDED.login, tg_player_stats.login),
         class_name = CASE WHEN EXCLUDED.class_name <> '' THEN EXCLUDED.class_name ELSE tg_player_stats.class_name END,
         rating = tg_player_stats.rating + EXCLUDED.rating,
         games = tg_player_stats.games + 1,
         wins = tg_player_stats.wins + EXCLUDED.wins,
         podiums = tg_player_stats.podiums + EXCLUDED.podiums,
         correct = tg_player_stats.correct + EXCLUDED.correct,
         answered = tg_player_stats.answered + EXCLUDED.answered,
         best_streak = GREATEST(tg_player_stats.best_streak, EXCLUDED.best_streak),
         updated_at = NOW()`,
      [p.id, p.name, p.login, p.className ?? g.className ?? "", delta, win, podium, p.correct, p.answered, p.best]
    ).catch((err) => logger.warn({ err }, "Reyting yangilanmadi"));
    out.set(p.id, { before, after: before + delta });
  }
  return out;
}
