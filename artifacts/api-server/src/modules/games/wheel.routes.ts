// Omadli charxpalak: tasodifiy bo'lim tanlanadi, savolli bo'lim javobdan keyin barabandan tushadi
import { Router, type IRouter } from "express";
import { z } from "zod";
import { inTransaction, query, queryOne } from "../../lib/db.js";
import { Refusal, replyError } from "../../lib/reply-error.js";
import { currentUser, findGame, newTeams, requireGameStaff } from "./team-games.js";

const router: IRouter = Router();
const SEGMENT_COLORS = ["#3b82f6", "#8b5cf6", "#ec4899", "#f59e0b", "#22c55e", "#06b6d4", "#ef4444", "#a855f7"];

// used — shu o'yinda javob berilgan savol: ko'rsatilmaydi, "Qayta o'ynash" uni qaytaradi
interface Segment { label: string; weight: number; color: string; question?: string; correct_answer?: string; points?: number; used?: boolean }
interface WheelGame {
  id: string; team_count: number; created_by_login: string | null; segments: Segment[];
  team_scores: { name: string; score: number }[]; current_team: number; current_segment_index: number | null;
}

const onWheel = (segments: Segment[]) => segments.filter(s => !s.used);

// GET /api/wheel-games?search=&mine=true — maktab o'yinlari
router.get("/wheel-games", requireGameStaff, async (req, res): Promise<void> => {
  const { login, school } = currentUser(req);
  const search = (req.query["search"] as string | undefined)?.trim();
  const rows = await query(
    `SELECT * FROM wheel_games
      WHERE ($1::int IS NULL OR maktab_id = $1)
        AND ($2::text IS NULL OR title ILIKE $2)
        AND ($3::text IS NULL OR created_by_login = $3)
      ORDER BY created_at DESC`,
    [school, search ? `%${search}%` : null, req.query["mine"] === "true" ? login : null]
  );
  res.json(rows);
});

const SegmentBody = z.object({
  label: z.string().min(1),
  weight: z.number().min(1).max(100).default(1),
  question: z.string().optional(),
  correct_answer: z.string().optional(),
  points: z.number().int().min(1).max(100).default(10),
});

const CreateWheelBody = z.object({
  title: z.string().min(2),
  subject: z.string().optional(),
  class_name: z.string().nullable().optional(),
  time_limit_seconds: z.number().int().min(5).max(300).nullable().optional(),
  team_count: z.number().int().min(2).max(4).default(2),
  segments: z.array(SegmentBody).min(2).max(12),
});

router.post("/wheel-games", requireGameStaff, async (req, res): Promise<void> => {
  const parsed = CreateWheelBody.safeParse(req.body);
  if (!parsed.success) { res.status(400).json({ error: parsed.error.message }); return; }
  const d = parsed.data;
  const { login, school } = currentUser(req);
  const segments = d.segments.map((s, i) => ({ ...s, color: SEGMENT_COLORS[i % SEGMENT_COLORS.length] }));
  const game = await queryOne<{ id: string }>(
    `INSERT INTO wheel_games (title, subject, class_name, segments, time_limit_seconds, created_by_login, team_count, team_scores, maktab_id)
     VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9) RETURNING id`,
    [d.title, d.subject ?? null, d.class_name ?? null, JSON.stringify(segments), d.time_limit_seconds ?? null, login, d.team_count, JSON.stringify(newTeams(d.team_count)), school ?? 3]
  );
  res.status(201).json({ id: game?.id });
});

router.get("/wheel-games/:id", requireGameStaff, async (req, res): Promise<void> => {
  const game = await findGame<WheelGame>("wheel_games", req);
  if (!game) { res.status(404).json({ error: "Topilmadi" }); return; }
  res.json({ ...game, segments: onWheel(game.segments) });
});

// DELETE /api/wheel-games/:id — faqat o'yinni yaratgan kishi
router.delete("/wheel-games/:id", requireGameStaff, async (req, res): Promise<void> => {
  const game = await findGame<WheelGame>("wheel_games", req);
  if (!game) { res.status(404).json({ error: "Topilmadi" }); return; }
  if (game.created_by_login !== currentUser(req).login) {
    res.status(403).json({ error: "Faqat o'yinni yaratgan kishi o'chira oladi" });
    return;
  }
  await query("DELETE FROM wheel_games WHERE id = $1", [game.id]);
  res.json({ ok: true });
});

// POST /api/wheel-games/:id/session/start — (qayta) boshlash: ballar nolga, hamma savol barabanga qaytadi
router.post("/wheel-games/:id/session/start", requireGameStaff, async (req, res): Promise<void> => {
  const game = await findGame<WheelGame>("wheel_games", req);
  if (!game) { res.status(404).json({ error: "Topilmadi" }); return; }
  await query(
    `UPDATE wheel_games
        SET session_status = 'playing', team_scores = $1, current_team = 0, segments = $2, current_segment_index = NULL,
            play_count = play_count + 1, last_played_at = NOW()
      WHERE id = $3`,
    [JSON.stringify(newTeams(game.team_count)), JSON.stringify(game.segments.map(({ used: _used, ...s }) => s)), game.id]
  );
  res.json({ ok: true });
});

// POST /api/wheel-games/:id/spin — server "shans" (weight) bo'yicha bo'lim tanlaydi
router.post("/wheel-games/:id/spin", requireGameStaff, async (req, res): Promise<void> => {
  const game = await findGame<WheelGame>("wheel_games", req);
  if (!game) { res.status(404).json({ error: "Topilmadi" }); return; }
  const segments = onWheel(game.segments);
  if (segments.length === 0) { res.status(400).json({ error: "Barcha bo'limlar tugadi" }); return; }

  let r = Math.random() * segments.reduce((sum, s) => sum + s.weight, 0);
  let winnerIndex = 0;
  for (let i = 0; i < segments.length; i++) {
    r -= segments[i]!.weight;
    if (r <= 0) { winnerIndex = i; break; }
  }
  // Baholashda (judge) aynan shu bo'lim topilishi uchun eslab qolamiz
  await query("UPDATE wheel_games SET current_segment_index = $1 WHERE id = $2", [winnerIndex, game.id]);
  res.json({ winner_index: winnerIndex, winner: segments[winnerIndex], current_team: game.current_team });
});

// POST /api/wheel-games/:id/judge — javobni baholash va navbatni o'tkazish
const JudgeBody = z.object({
  outcome: z.enum(["correct", "incorrect", "skip"]),
  points: z.number().int().min(0).max(100).default(0),
});
router.post("/wheel-games/:id/judge", requireGameStaff, async (req, res): Promise<void> => {
  const parsed = JudgeBody.safeParse(req.body);
  if (!parsed.success) { res.status(400).json({ error: "Ball 0 dan 100 gacha butun son bo'lsin" }); return; }
  const { outcome, points } = parsed.data;
  const found = await findGame<WheelGame>("wheel_games", req);
  if (!found) { res.status(404).json({ error: "Topilmadi" }); return; }

  try {
    res.json(await inTransaction(async (db) => {
      const [game] = await db<WheelGame>("SELECT * FROM wheel_games WHERE id = $1 FOR UPDATE", [found.id]);
      if (!game) throw new Refusal(404, "Topilmadi");
      if (game.current_segment_index === null) throw new Refusal(409, "Bu javob allaqachon baholangan");

      const scores = [...game.team_scores];
      const cur = scores[game.current_team]!;
      if (outcome === "correct") cur.score += points;
      else if (outcome === "incorrect") cur.score = Math.max(0, cur.score - points);

      const played = onWheel(game.segments)[game.current_segment_index];
      if (played?.question && outcome !== "skip") played.used = true;

      const nextTeam = (game.current_team + 1) % game.team_count;
      await db(
        "UPDATE wheel_games SET team_scores = $1, current_team = $2, segments = $3, current_segment_index = NULL WHERE id = $4",
        [JSON.stringify(scores), nextTeam, JSON.stringify(game.segments), game.id]
      );
      return { team_scores: scores, current_team: nextTeam, segments: onWheel(game.segments) };
    }));
  } catch (err) { replyError(res, err); }
});

// POST /api/wheel-games/:id/session/finish — o'yinni yakunlash (g'olibni e'lon qilish uchun)
router.post("/wheel-games/:id/session/finish", requireGameStaff, async (req, res): Promise<void> => {
  const game = await findGame<WheelGame>("wheel_games", req);
  if (!game) { res.status(404).json({ error: "Topilmadi" }); return; }
  await query("UPDATE wheel_games SET session_status = 'finished' WHERE id = $1", [game.id]);
  res.json({ ok: true });
});

export default router;
