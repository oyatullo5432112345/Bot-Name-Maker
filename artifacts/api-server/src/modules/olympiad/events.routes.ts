// Tanlovlar: ro'yxatga yozilish, natijalar, g'oliblar va statistika
import { Router, type IRouter } from "express";
import { query, queryCount, queryOne } from "../../lib/db.js";
import { getAuthUser, requireAuth } from "../auth/session.js";
import { requireOlympiadAdmin } from "./access.js";

const router: IRouter = Router();

// ─── OLIMPIADA EVENTLAR ───────────────────────────────────────────────────

router.get("/olimpiada/events", requireAuth, async (req, res): Promise<void> => {
  const { fan, bosqich, yil, holat } = req.query as Record<string, string | undefined>;
  const conds: string[] = [];
  const params: unknown[] = [];
  if (fan)     { params.push(fan);     conds.push(`fan = $${params.length}`); }
  if (bosqich) { params.push(bosqich); conds.push(`bosqich = $${params.length}`); }
  if (yil)     { params.push(Number(yil)); conds.push(`yil = $${params.length}`); }
  if (holat)   { params.push(holat);   conds.push(`holat = $${params.length}`); }
  const where = conds.length ? `WHERE ${conds.join(" AND ")}` : "";
  try {
    const rows = await query(
      `SELECT e.*,
         (SELECT COUNT(*) FROM olimpiad_registrations WHERE event_id = e.id) AS qatnashchi_soni
       FROM olimpiad_events e ${where} ORDER BY e.created_at DESC`,
      params
    );
    res.json(rows);
  } catch (e) { res.status(500).json({ error: (e as Error).message }); }
});

router.get("/olimpiada/events/:id", requireAuth, async (req, res): Promise<void> => {
  try {
    const row = await queryOne(
      `SELECT e.*,
         (SELECT COUNT(*) FROM olimpiad_registrations WHERE event_id = e.id) AS qatnashchi_soni
       FROM olimpiad_events e WHERE e.id = $1`,
      [req.params.id]
    );
    if (!row) { res.status(404).json({ error: "Topilmadi" }); return; }
    res.json(row);
  } catch (e) { res.status(500).json({ error: (e as Error).message }); }
});

router.post("/olimpiada/events", requireOlympiadAdmin, async (req, res): Promise<void> => {
  const { nomi, fan, bosqich, sana_boshlanish, sana_tugash, roy_tugash, joy, max_qatnashchi, sinf_from, sinf_to, tavsif, yil } = req.body as Record<string, unknown>;
  if (!nomi || !fan) { res.status(400).json({ error: "Nomi va fan majburiy" }); return; }
  try {
    const row = await queryOne(
      `INSERT INTO olimpiad_events (nomi,fan,bosqich,sana_boshlanish,sana_tugash,roy_tugash,joy,max_qatnashchi,sinf_from,sinf_to,tavsif,yil,created_by)
       VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13) RETURNING *`,
      [nomi, fan, bosqich??'maktab', sana_boshlanish??null, sana_tugash??null, roy_tugash??null,
       joy??'', Number(max_qatnashchi??0), Number(sinf_from??1), Number(sinf_to??11),
       tavsif??'', Number(yil??new Date().getFullYear()), String(getAuthUser(req.headers.authorization)?.login??'admin')]
    );
    res.status(201).json(row);
  } catch (e) { res.status(500).json({ error: (e as Error).message }); }
});

router.patch("/olimpiada/events/:id", requireOlympiadAdmin, async (req, res): Promise<void> => {
  const b = req.body as Record<string, unknown>;
  try {
    const row = await queryOne(
      `UPDATE olimpiad_events SET
        nomi = COALESCE($1, nomi), fan = COALESCE($2, fan), bosqich = COALESCE($3, bosqich),
        holat = COALESCE($4, holat), sana_boshlanish = CASE WHEN $14 THEN $5::date ELSE sana_boshlanish END,
        sana_tugash = CASE WHEN $15 THEN $6::date ELSE sana_tugash END, roy_tugash = CASE WHEN $16 THEN $7::date ELSE roy_tugash END,
        joy = COALESCE($8, joy), max_qatnashchi = COALESCE($9, max_qatnashchi),
        sinf_from = COALESCE($10, sinf_from), sinf_to = COALESCE($11, sinf_to),
        tavsif = COALESCE($12, tavsif)
       WHERE id = $13 RETURNING *`,
      [b.nomi??null,b.fan??null,b.bosqich??null,b.holat??null,b.sana_boshlanish??null,
       b.sana_tugash??null,b.roy_tugash??null,b.joy??null,
       b.max_qatnashchi!=null?Number(b.max_qatnashchi):null,
       b.sinf_from!=null?Number(b.sinf_from):null,b.sinf_to!=null?Number(b.sinf_to):null,
       b.tavsif??null, req.params.id,
       // sana bo'sh yuborilsa tozalanadi, yuborilmasa eskisi qoladi
       b.sana_boshlanish !== undefined, b.sana_tugash !== undefined, b.roy_tugash !== undefined]
    );
    if (!row) { res.status(404).json({ error: "Topilmadi" }); return; }
    res.json(row);
  } catch (e) { res.status(500).json({ error: (e as Error).message }); }
});

router.delete("/olimpiada/events/:id", requireOlympiadAdmin, async (req, res): Promise<void> => {
  try {
    await query("DELETE FROM olimpiad_events WHERE id = $1", [req.params.id]);
    res.sendStatus(204);
  } catch (e) { res.status(500).json({ error: (e as Error).message }); }
});

// ─── RO'YXATDAN O'TISH ────────────────────────────────────────────────────

router.get("/olimpiada/events/:id/registrations", requireOlympiadAdmin, async (req, res): Promise<void> => {
  try {
    const rows = await query(
      "SELECT * FROM olimpiad_registrations WHERE event_id = $1 ORDER BY created_at ASC",
      [req.params.id]
    );
    res.json(rows);
  } catch (e) { res.status(500).json({ error: (e as Error).message }); }
});

router.post("/olimpiada/events/:id/register", async (req, res): Promise<void> => {
  const user = getAuthUser(req.headers.authorization);
  if (!user) { res.status(401).json({ error: "Kirish talab etiladi" }); return; }

  const event = await queryOne<{ holat: string; max_qatnashchi: number; muddat_otgan: boolean; sinf_from: number; sinf_to: number }>(
    // Muddatning oxirgi kuni ham ro'yxatga kiradi (Toshkent vaqti)
    `SELECT holat, max_qatnashchi, sinf_from, sinf_to,
            COALESCE(roy_tugash < (NOW() AT TIME ZONE 'Asia/Tashkent')::date, FALSE) AS muddat_otgan
       FROM olimpiad_events WHERE id::text = $1`,
    [req.params.id]
  );
  if (!event) { res.status(404).json({ error: "Tanlov topilmadi" }); return; }
  if (event.holat !== "royhat_ochiq") { res.status(400).json({ error: "Ro'yxat yopilgan" }); return; }
  if (event.muddat_otgan) {
    res.status(400).json({ error: "Ro'yxat muddati tugagan" }); return;
  }

  if (event.max_qatnashchi > 0) {
    const cnt = await queryCount("SELECT COUNT(*) as count FROM olimpiad_registrations WHERE event_id = $1", [req.params.id]);
    if (cnt >= event.max_qatnashchi) { res.status(400).json({ error: "Ro'yxat to'ldi" }); return; }
  }

  const sinf = String(user.class_name ?? "");
  const sinfRaqami = parseInt(sinf, 10);
  if (user.role === "student" && !(sinfRaqami >= event.sinf_from && sinfRaqami <= event.sinf_to)) {
    res.status(400).json({ error: `Bu tanlov ${event.sinf_from}–${event.sinf_to}-sinflar uchun` }); return;
  }
  const studentId = String(user.id ?? user.telegram_id ?? user.login);
  const name = String(user.full_name ?? user.login ?? "").trim();
  if (!name) { res.status(400).json({ error: "Ism talab etiladi" }); return; }

  try {
    const row = await queryOne(
      `INSERT INTO olimpiad_registrations (event_id, student_id, student_name, sinf)
       VALUES ($1, $2, $3, $4) RETURNING *`,
      [req.params.id, studentId, name, sinf]
    );
    res.status(201).json(row);
  } catch (e) {
    const msg = (e as Error).message;
    if (msg.includes("unique")) { res.status(400).json({ error: "Siz allaqachon ro'yxatdansiz" }); return; }
    res.status(500).json({ error: msg });
  }
});

router.delete("/olimpiada/events/:id/unregister/:studentId", requireOlympiadAdmin, async (req, res): Promise<void> => {
  try {
    await query("DELETE FROM olimpiad_registrations WHERE event_id = $1 AND student_id = $2",
      [req.params.id, req.params.studentId]);
    res.sendStatus(204);
  } catch (e) { res.status(500).json({ error: (e as Error).message }); }
});

router.get("/olimpiada/events/:id/my-registration", requireAuth, async (req, res): Promise<void> => {
  const user = getAuthUser(req.headers.authorization);
  if (!user) { res.json({ registered: false }); return; }
  const studentId = String(user.id ?? user.telegram_id ?? user.login);
  try {
    const row = await queryOne(
      "SELECT * FROM olimpiad_registrations WHERE event_id = $1 AND student_id = $2",
      [req.params.id, studentId]
    );
    res.json({ registered: !!row, registration: row ?? null });
  } catch (e) { res.status(500).json({ error: (e as Error).message }); }
});

// ─── NATIJALAR ────────────────────────────────────────────────────────────

router.get("/olimpiada/events/:id/results", requireAuth, async (req, res): Promise<void> => {
  try {
    const rows = await query(
      "SELECT * FROM olimpiad_results WHERE event_id = $1 ORDER BY orin ASC NULLS LAST, ball DESC",
      [req.params.id]
    );
    res.json(rows);
  } catch (e) { res.status(500).json({ error: (e as Error).message }); }
});

router.post("/olimpiada/events/:id/results", requireOlympiadAdmin, async (req, res): Promise<void> => {
  const { natijalar } = req.body as { natijalar?: { student_id?: string; student_name: string; sinf?: string; maktab?: string; ball: number; orin?: number }[] };
  if (!Array.isArray(natijalar) || !natijalar.length) { res.status(400).json({ error: "Natijalar bo'sh" }); return; }
  const xato = natijalar.find((n) => !n.student_name?.trim() || !Number.isFinite(Number(n.ball)));
  if (xato) { res.status(400).json({ error: `"${xato.student_name ?? ""}" — ism yoki ball noto'g'ri` }); return; }
  try {
    // Bitta so'rov: yangi natijalar yozilmasa, eskilari ham o'chmaydi
    await query(
      `WITH eski AS (DELETE FROM olimpiad_results WHERE event_id = $1)
       INSERT INTO olimpiad_results (event_id, student_id, student_name, sinf, maktab, ball, orin)
       SELECT $1, student_id, student_name, sinf, maktab, ball, orin
         FROM jsonb_to_recordset($2::jsonb) AS n(student_id text, student_name text, sinf text, maktab text, ball float8, orin int)`,
      [req.params.id, JSON.stringify(natijalar.map((n, i) => ({
        student_id: n.student_id ?? `manual_${i}`, student_name: n.student_name.trim(), sinf: n.sinf ?? "",
        maktab: n.maktab ?? "", ball: Number(n.ball), orin: n.orin ?? null,
      })))]
    );
    await query("UPDATE olimpiad_events SET holat='natijalar_ellon' WHERE id=$1", [req.params.id]);
    res.json({ ok: true, inserted: natijalar.length });
  } catch (e) { res.status(500).json({ error: (e as Error).message }); }
});

// ─── G'OLIBLAR ZALI ───────────────────────────────────────────────────────

router.get("/olimpiada/goliblar", requireAuth, async (req, res): Promise<void> => {
  const { fan, yil, bosqich } = req.query as Record<string, string | undefined>;
  const conds: string[] = ["r.orin IS NOT NULL AND r.orin <= 3"];
  const params: unknown[] = [];
  if (fan)     { params.push(fan);           conds.push(`e.fan = $${params.length}`); }
  if (yil)     { params.push(Number(yil));   conds.push(`e.yil = $${params.length}`); }
  if (bosqich) { params.push(bosqich);       conds.push(`e.bosqich = $${params.length}`); }
  const where = `WHERE ${conds.join(" AND ")}`;
  try {
    const rows = await query(
      `SELECT r.*, e.nomi AS event_nomi, e.fan AS event_fan, e.bosqich, e.yil
       FROM olimpiad_results r
       JOIN olimpiad_events e ON e.id = r.event_id
       ${where}
       ORDER BY e.yil DESC, r.orin ASC, r.ball DESC`,
      params
    );
    res.json(rows);
  } catch (e) { res.status(500).json({ error: (e as Error).message }); }
});

// ─── STATISTIKA ───────────────────────────────────────────────────────────

router.get("/olimpiada/stats", requireOlympiadAdmin, async (req, res): Promise<void> => {
  try {
    const [events, fanStats, sinfStats, yilStats] = await Promise.all([
      queryOne<{ jami: string; royhat_ochiq: string; natijalar: string }>(
        `SELECT COUNT(*) AS jami,
           SUM(CASE WHEN holat='royhat_ochiq' THEN 1 ELSE 0 END) AS royhat_ochiq,
           SUM(CASE WHEN holat='natijalar_ellon' THEN 1 ELSE 0 END) AS natijalar
         FROM olimpiad_events`
      ),
      query(
        `SELECT e.fan, COUNT(DISTINCT r.id) AS qatnashchilar, COUNT(DISTINCT res.id) AS g_oliblar
         FROM olimpiad_events e
         LEFT JOIN olimpiad_registrations r ON r.event_id = e.id
         LEFT JOIN olimpiad_results res ON res.event_id = e.id AND res.orin IS NOT NULL
         GROUP BY e.fan ORDER BY qatnashchilar DESC`
      ),
      query(
        `SELECT r.sinf, COUNT(*) AS soni
         FROM olimpiad_registrations r GROUP BY r.sinf ORDER BY soni DESC LIMIT 15`
      ),
      query(
        `SELECT e.yil, COUNT(DISTINCT e.id) AS eventlar, COUNT(DISTINCT r.id) AS qatnashchilar
         FROM olimpiad_events e
         LEFT JOIN olimpiad_registrations r ON r.event_id = e.id
         GROUP BY e.yil ORDER BY e.yil DESC LIMIT 5`
      ),
    ]);
    res.json({ events, fanStats, sinfStats, yilStats });
  } catch (e) { res.status(500).json({ error: (e as Error).message }); }
});

export default router;
