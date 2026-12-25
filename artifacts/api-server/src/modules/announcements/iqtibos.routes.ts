// Bosh sahifadagi iqtiboslar: tayyorlari saytning o'zida, bu yerda admin qo'shganlari va yil nomi.
import { Router, type IRouter } from "express";
import { query, queryOne } from "../../lib/db.js";
import { logger } from "../../lib/logger.js";
import { Refusal, replyError } from "../../lib/reply-error.js";
import { getAuthUser, requireAuth, requireRole } from "../auth/session.js";

const router: IRouter = Router();

const tayyor = query(`CREATE TABLE IF NOT EXISTS iqtiboslar (
  id       BIGSERIAL   PRIMARY KEY,
  tur      TEXT        NOT NULL DEFAULT 'iqtibos' CHECK (tur IN ('iqtibos', 'yil')),
  matn     TEXT        NOT NULL,
  muallif  TEXT        NOT NULL DEFAULT '',
  kim      TEXT        NOT NULL DEFAULT '',
  vaqt     TIMESTAMPTZ NOT NULL DEFAULT NOW()
)`).catch((err) => logger.error({ err }, "iqtiboslar jadvalini yaratishda xato"));

router.get("/iqtiboslar", requireAuth, async (_req, res): Promise<void> => {
  try {
    await tayyor;
    res.json(await query("SELECT id::text AS id, tur, matn, muallif FROM iqtiboslar ORDER BY tur DESC, vaqt DESC LIMIT 100"));
  } catch (err) { replyError(res, err); }
});

router.post("/iqtiboslar", requireRole("admin"), async (req, res): Promise<void> => {
  try {
    await tayyor;
    const b = (req.body ?? {}) as Record<string, unknown>;
    const matn = String(b["matn"] ?? "").replace(/[^\S\n]+/g, " ").replace(/\s*\n\s*/g, "\n").trim();
    const muallif = String(b["muallif"] ?? "").trim().slice(0, 100);
    const tur = b["tur"] === "yil" ? "yil" : "iqtibos";
    if (matn.length < 5 || matn.length > 1000) throw new Refusal(400, "Matn 5 tadan 1000 tagacha belgi bo'lsin");
    res.status(201).json(await queryOne("INSERT INTO iqtiboslar (tur, matn, muallif, kim) VALUES ($1, $2, $3, $4) RETURNING id::text AS id",
      [tur, matn, muallif, String(getAuthUser(req.headers.authorization)!["login"] ?? "")]));
  } catch (err) { replyError(res, err); }
});

router.delete("/iqtiboslar/:id", requireRole("admin"), async (req, res): Promise<void> => {
  try {
    if (!await queryOne("DELETE FROM iqtiboslar WHERE id::text = $1 RETURNING id", [req.params["id"]])) throw new Refusal(404, "Iqtibos topilmadi");
    res.json({ ok: true });
  } catch (err) { replyError(res, err); }
});

export default router;
