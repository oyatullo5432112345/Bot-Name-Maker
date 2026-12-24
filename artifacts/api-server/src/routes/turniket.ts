// Turniketdan keladigan hodisalar. Qurilmaga hech qanday buyruq yuborilmaydi. Davomatga yozish maktab bo'yicha yoqiladi (davomat.ts).
import express, { Router, type IRouter, type Request, type RequestHandler } from "express";
import { query, queryOne } from "../lib/db.js";
import { logger } from "../lib/logger.js";
import { davomatga } from "../modules/turniket/davomat.js";
import { xabarniOqi, type Tur } from "../modules/turniket/adapter.js";
import { tokenHash } from "../modules/turniket/token.js";
import { tayyor } from "../modules/turniket/schema.js";

const router: IRouter = Router();
interface Qurilma { id: string; maktab_id: number; yonalish: string }
const YUZ_MB = "4mb"; // rasm bilan kelgan xabar ham sig'adi, lekin rasm saqlanmaydi

const kalit = (req: Request) =>
  String(req.params["token"] ?? "") || String(req.headers["x-turniket-token"] ?? "")
  || /^Bearer (.+)$/i.exec(req.headers.authorization ?? "")?.[1] || (typeof req.query["k"] === "string" ? req.query["k"] : "");

const tekshir: RequestHandler = async (req, res, next) => {
  const k = kalit(req);
  try {
    await tayyor;
    const q = k.length >= 20 && k.length <= 100
      ? await queryOne<Qurilma>("SELECT id, maktab_id, yonalish FROM turniket_qurilmalar WHERE token_hash = $1 AND faol", [tokenHash(k)]) : null;
    if (!q) { res.status(401).json({ error: "Turniket kaliti noto'g'ri" }); return; }
    res.locals["qurilma"] = q;
    next();
  } catch (err) {
    logger.error({ err }, "Turniket kalitini tekshirib bo'lmadi");
    res.status(503).end(); // qurilma keyinroq qayta yuboradi
  }
};

/** Tana o'qilmasa ham (juda katta, uzilgan) so'rov yiqilmaydi */
const xomTana: RequestHandler = (req, res, next) => {
  express.raw({ type: () => true, limit: YUZ_MB })(req, res, (err?: unknown) => {
    if (err) { logger.warn({ err }, "Turniket xabari o'qilmadi"); req.body = Buffer.alloc(0); }
    next();
  });
};

const qabul: RequestHandler = async (req, res) => {
  const q = res.locals["qurilma"] as Qurilma;
  try {
    const { xom, hodisa: h, xato } = xabarniOqi(Buffer.isBuffer(req.body) ? req.body : Buffer.alloc(0), String(req.headers["content-type"] ?? ""));
    // Bir tomonlama turniketda yo'nalish qurilmaning o'zidan ma'lum
    const tur = q.yonalish === "ikkala" ? h.tur : q.yonalish as Tur;
    await query("UPDATE turniket_qurilmalar SET oxirgi_signal = NOW(), oxirgi_hodisa = CASE WHEN $2 THEN NOW() ELSE oxirgi_hodisa END WHERE id = $1",
      [q.id, !h.heartbeat && !!h.shaxs]);
    // "Tirikman" signali har daqiqada keladi: bitta qator yangilanib turadi, jadval shishmaydi
    const eski = h.heartbeat
      ? await query("UPDATE turniket_hodisalar SET vaqt = COALESCE($2, NOW()), qabul_vaqti = NOW(), xom = $3 WHERE qurilma_id = $1 AND heartbeat RETURNING id", [q.id, h.vaqt, xom]) : [];
    if (!eski.length) {
      const [yangi] = await query<{ id: string; vaqt: Date }>(
        `INSERT INTO turniket_hodisalar (qurilma_id, maktab_id, tur, heartbeat, shaxs, tashqi_id, vaqt, format, xato, xom)
         VALUES ($1, $2, $3, $4, $5, $6, COALESCE($7, NOW()), $8, $9, $10)
         ON CONFLICT (qurilma_id, tashqi_id, vaqt) WHERE tashqi_id <> '' DO NOTHING RETURNING id, vaqt`,
        [q.id, q.maktab_id, h.heartbeat ? "nomalum" : tur, h.heartbeat, h.shaxs, h.tashqi_id, h.vaqt, h.format, xato, xom]);
      // Qurilma javobni kutib qolmasin: davomat alohida yoziladi
      if (yangi && !h.heartbeat && h.shaxs) davomatga({ id: yangi.id, maktab_id: q.maktab_id, shaxs: h.shaxs, tur, vaqt: new Date(yangi.vaqt) });
    }
  } catch (err) { logger.error({ err }, "Turniket hodisasi saqlanmadi"); }
  res.status(200).json({ ok: true });
};

// POST /turniket/hodisa — kalit: X-Turniket-Token, Authorization: Bearer yoki ?k=
router.post("/turniket/hodisa", tekshir, xomTana, qabul);
// POST /turniket/hodisa/:token — faqat manzil yoziladigan qurilmalar uchun (Hikvision "HTTP Listening")
router.post("/turniket/hodisa/:token", tekshir, xomTana, qabul);

export default router;
