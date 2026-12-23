// Zakovat: o'yinlar, jamoalar va raund ballari
import { Router, type IRouter } from "express";
import { query, queryOne } from "../../lib/db.js";
import { requireAuth } from "../auth/session.js";
import { requireOlympiadAdmin } from "./access.js";

const router: IRouter = Router();

// ─── ZAKOVAT ──────────────────────────────────────────────────────────────

router.get("/olimpiada/zakovat", requireAuth, async (_req, res): Promise<void> => {
  try {
    const rows = await query(
      `SELECT s.*, COUNT(t.id)::int AS jamoalar
       FROM zakovat_sessions s
       LEFT JOIN zakovat_teams t ON t.session_id = s.id
       GROUP BY s.id ORDER BY s.created_at DESC`
    );
    res.json(rows);
  } catch (e) { res.status(500).json({ error: (e as Error).message }); }
});

router.post("/olimpiada/zakovat", requireOlympiadAdmin, async (req, res): Promise<void> => {
  const { nomi, sana, raundlar_soni, savollar_soni } = req.body as Record<string, unknown>;
  if (!nomi) { res.status(400).json({ error: "Nomi majburiy" }); return; }
  try {
    const row = await queryOne(
      `INSERT INTO zakovat_sessions (nomi, sana, raundlar_soni, savollar_soni)
       VALUES ($1, $2, $3, $4) RETURNING *`,
      [nomi, sana??null, Number(raundlar_soni??3), Number(savollar_soni??5)]
    );
    res.status(201).json(row);
  } catch (e) { res.status(500).json({ error: (e as Error).message }); }
});

router.get("/olimpiada/zakovat/:id", requireAuth, async (req, res): Promise<void> => {
  try {
    const session = await queryOne("SELECT * FROM zakovat_sessions WHERE id=$1", [req.params.id]);
    if (!session) { res.status(404).json({ error: "Topilmadi" }); return; }
    const teams = await query("SELECT * FROM zakovat_teams WHERE session_id=$1 ORDER BY jamoa_nomi", [req.params.id]);
    const scores = await query("SELECT * FROM zakovat_scores WHERE session_id=$1", [req.params.id]);
    res.json({ session, teams, scores });
  } catch (e) { res.status(500).json({ error: (e as Error).message }); }
});

router.patch("/olimpiada/zakovat/:id", requireOlympiadAdmin, async (req, res): Promise<void> => {
  const b = req.body as Record<string, unknown>;
  try {
    const row = await queryOne(
      `UPDATE zakovat_sessions SET
        nomi = COALESCE($1,nomi), sana = COALESCE($2,sana),
        holat = COALESCE($3,holat), raundlar_soni = COALESCE($4,raundlar_soni),
        savollar_soni = COALESCE($5,savollar_soni)
       WHERE id=$6 RETURNING *`,
      [b.nomi??null,b.sana??null,b.holat??null,
       b.raundlar_soni!=null?Number(b.raundlar_soni):null,
       b.savollar_soni!=null?Number(b.savollar_soni):null, req.params.id]
    );
    if (!row) { res.status(404).json({ error: "Topilmadi" }); return; }
    res.json(row);
  } catch (e) { res.status(500).json({ error: (e as Error).message }); }
});

router.delete("/olimpiada/zakovat/:id", requireOlympiadAdmin, async (req, res): Promise<void> => {
  try {
    await query("DELETE FROM zakovat_sessions WHERE id=$1", [req.params.id]);
    res.sendStatus(204);
  } catch (e) { res.status(500).json({ error: (e as Error).message }); }
});

router.post("/olimpiada/zakovat/:id/teams", requireOlympiadAdmin, async (req, res): Promise<void> => {
  const { jamoa_nomi, azolar } = req.body as { jamoa_nomi?: string; azolar?: string[] };
  if (!jamoa_nomi?.trim()) { res.status(400).json({ error: "Jamoa nomi majburiy" }); return; }
  try {
    const row = await queryOne(
      "INSERT INTO zakovat_teams (session_id, jamoa_nomi, azolar) VALUES ($1,$2,$3) RETURNING *",
      [req.params.id, jamoa_nomi.trim(), azolar ?? []]
    );
    res.status(201).json(row);
  } catch (e) { res.status(500).json({ error: (e as Error).message }); }
});

router.patch("/olimpiada/zakovat/teams/:id", requireOlympiadAdmin, async (req, res): Promise<void> => {
  const { jamoa_nomi, azolar } = req.body as { jamoa_nomi?: string; azolar?: string[] };
  try {
    const row = await queryOne(
      "UPDATE zakovat_teams SET jamoa_nomi=COALESCE($1,jamoa_nomi), azolar=COALESCE($2,azolar) WHERE id=$3 RETURNING *",
      [jamoa_nomi??null, azolar??null, req.params.id]
    );
    if (!row) { res.status(404).json({ error: "Topilmadi" }); return; }
    res.json(row);
  } catch (e) { res.status(500).json({ error: (e as Error).message }); }
});

router.delete("/olimpiada/zakovat/teams/:id", requireOlympiadAdmin, async (req, res): Promise<void> => {
  try {
    await query("DELETE FROM zakovat_teams WHERE id=$1", [req.params.id]);
    res.sendStatus(204);
  } catch (e) { res.status(500).json({ error: (e as Error).message }); }
});

router.post("/olimpiada/zakovat/:id/score", requireOlympiadAdmin, async (req, res): Promise<void> => {
  const { team_id, raund, ball } = req.body as { team_id?: string; raund?: number; ball?: number };
  if (!team_id || raund === undefined || ball === undefined) {
    res.status(400).json({ error: "team_id, raund, ball majburiy" }); return;
  }
  try {
    const row = await queryOne(
      `INSERT INTO zakovat_scores (session_id, team_id, raund, ball)
       VALUES ($1,$2,$3,$4)
       ON CONFLICT (session_id, team_id, raund) DO UPDATE SET ball=EXCLUDED.ball
       RETURNING *`,
      [req.params.id, team_id, Number(raund), Number(ball)]
    );
    res.json(row);
  } catch (e) { res.status(500).json({ error: (e as Error).message }); }
});

export default router;
