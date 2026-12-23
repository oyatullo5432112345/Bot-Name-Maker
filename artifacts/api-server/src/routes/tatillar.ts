// Maktab bayram va tatil kunlari: Face ID kechikish hisobi shu jadvaldan o'qiydi.
// Manzil eski (/kurs/tatillar), kod Face ID modulida ko'chiriladi.
import { Router, type IRouter } from "express";
import { query } from "../lib/db.js";
import { getAuthUser, schoolOf } from "../modules/auth/session.js";
import { clearHolidayCache } from "../lib/tatil.js";

const router: IRouter = Router();

const HOLIDAY_ROLES = ["admin", "director", "zam_direktor", "zavuch"];
const MAX_HOLIDAY_DAYS = 62;

// GET /api/kurs/tatillar — hamma kirgan foydalanuvchilar uchun
router.get("/kurs/tatillar", async (req, res): Promise<void> => {
  const user = getAuthUser(req.headers.authorization);
  if (!user) { res.status(401).json({ error: "Avtorizatsiya talab etiladi" }); return; }
  try {
    const rows = await query<{ id: string; sana: string; izoh: string }>(
      "SELECT id, sana::text AS sana, izoh FROM maktab_tatillar WHERE maktab_id = $1 ORDER BY sana DESC LIMIT 300",
      [schoolOf(user) ?? 3]
    );
    res.json(rows);
  } catch (err) {
    res.status(500).json({ error: "Tatil sanalarini olishda xatolik", details: String(err) });
  }
});

// POST /api/kurs/tatillar  { dan: "YYYY-MM-DD", gacha?: "YYYY-MM-DD", izoh?: string }
router.post("/kurs/tatillar", async (req, res): Promise<void> => {
  const user = getAuthUser(req.headers.authorization);
  if (!user) { res.status(401).json({ error: "Avtorizatsiya talab etiladi" }); return; }
  if (!HOLIDAY_ROLES.includes(String(user["role"]))) {
    res.status(403).json({ error: "Ruxsat yo'q" });
    return;
  }
  const body = (req.body ?? {}) as { dan?: string; gacha?: string; izoh?: string };
  const dan = body.dan ?? "";
  const gacha = body.gacha && body.gacha !== "" ? body.gacha : dan;
  const izoh = typeof body.izoh === "string" ? body.izoh.slice(0, 200) : "";
  const sanaRe = /^\d{4}-\d{2}-\d{2}$/;
  if (!sanaRe.test(dan) || !sanaRe.test(gacha)) {
    res.status(400).json({ error: "Sanalar YYYY-MM-DD formatida bo'lishi kerak" });
    return;
  }
  const kunlar = (Date.parse(gacha) - Date.parse(dan)) / 86400000 + 1;
  if (!(kunlar >= 1) || kunlar > MAX_HOLIDAY_DAYS) {
    res.status(400).json({ error: `Oraliq 1 dan ${MAX_HOLIDAY_DAYS} kungacha bo'lishi kerak` });
    return;
  }
  try {
    await query(
      `INSERT INTO maktab_tatillar (maktab_id, sana, izoh)
       SELECT $1, d::date, $4 FROM generate_series($2::date, $3::date, interval '1 day') AS d
       ON CONFLICT (maktab_id, sana) DO UPDATE SET izoh = EXCLUDED.izoh`,
      [schoolOf(user) ?? 3, dan, gacha, izoh]
    );
    clearHolidayCache();
    res.json({ ok: true, kunlar });
  } catch (err) {
    res.status(500).json({ error: "Tatil sanasini saqlashda xatolik", details: String(err) });
  }
});

// DELETE /api/kurs/tatillar/:id
router.delete("/kurs/tatillar/:id", async (req, res): Promise<void> => {
  const user = getAuthUser(req.headers.authorization);
  if (!user) { res.status(401).json({ error: "Avtorizatsiya talab etiladi" }); return; }
  if (!HOLIDAY_ROLES.includes(String(user["role"]))) {
    res.status(403).json({ error: "Ruxsat yo'q" });
    return;
  }
  try {
    await query("DELETE FROM maktab_tatillar WHERE id = $1 AND maktab_id = $2", [req.params["id"], schoolOf(user) ?? 3]);
    clearHolidayCache();
    res.json({ ok: true });
  } catch (err) {
    res.status(500).json({ error: "Tatil sanasini o'chirishda xatolik", details: String(err) });
  }
});

export default router;
