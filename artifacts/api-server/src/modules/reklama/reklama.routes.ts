// Adsgram video reklamasini ko'rib tanga olish. Reklamani Adsgram ko'rsatadi, tangani server beradi.
// Adsgram "ko'rildi" deb serverga ham xabar qiladi (Reward URL). U ishlab turgan bo'lsa faqat o'sha xabarga ishonamiz.
import { randomBytes } from "node:crypto";
import { Router, type IRouter } from "express";
import { query, queryOne, type Db } from "../../lib/db.js";
import { isRateLimited } from "../../lib/rate-limit.js";
import { Refusal, replyError } from "../../lib/reply-error.js";
import { siteUrl } from "../../lib/site-url.js";
import { adminOnly } from "../admin/schools.routes.js";
import { requireRole } from "../auth/session.js";
import { verifyInitData } from "../auth/telegram-login.routes.js";
import { addCoins, withWallet } from "../games/coins.js";
import { currentUser } from "../games/team-games.js";
import { BUGUN, bugunSoni, kalitTogri, mukofotKaliti, sozlama } from "./ombor.js";

const router: IRouter = Router();
const requireStudent = requireRole("student");
/** Reklama bundan tez tugamaydi */
const ENG_KAM = 5;
const TUGADI = "Bugungi reklamalar tugadi. Ertaga yana keling.";

async function holat(login: string) {
  const s = await sozlama();
  if (!s.yoqilgan || !s.blok) return { yoqilgan: false, tanga: s.tanga, qoldi: 0, blok: null };
  return { yoqilgan: true, tanga: s.tanga, qoldi: Math.max(0, s.kunlik - await bugunSoni(login)), blok: s.blok };
}

/** Bir ko'rish uchun bir marta va kunlik chegara ichida. Hamyon qulfi ichida chaqiriladi */
async function mukofot(db: Db, kalit: string, login: string, school: number | null, server: boolean): Promise<number> {
  const s = await sozlama(db);
  if ((await bugunSoni(login, db)) >= s.kunlik) throw new Refusal(409, TUGADI);
  await db("UPDATE reklama_korish SET tugadi = NOW(), tanga = $2, server = $3 WHERE kalit = $1", [kalit, s.tanga, server]);
  await addCoins(db, login, s.tanga, "Video reklama", "reklama", school);
  return s.tanga;
}

router.get("/reklama", requireStudent, async (req, res): Promise<void> => {
  try { res.set("Cache-Control", "no-store").json(await holat(currentUser(req).login)); } catch (err) { replyError(res, err); }
});

// POST /api/reklama/boshla { initData } — Telegram imzosi bilan: Adsgram tasdig'i shu Telegram ID ga keladi
router.post("/reklama/boshla", requireStudent, async (req, res): Promise<void> => {
  const { login } = currentUser(req);
  try {
    if (isRateLimited(`reklama:${login}`, 30, 60 * 60_000)) throw new Refusal(429, "Juda ko'p urindingiz. Birozdan keyin qayta urinib ko'ring.");
    const tg = verifyInitData(String((req.body as { initData?: unknown } | undefined)?.initData ?? ""));
    if (!tg) throw new Refusal(400, "Reklama faqat Telegram ichida ochiladi. Botdan qayta kiring.");
    const h = await holat(login);
    if (!h.yoqilgan) throw new Refusal(409, "Hozir reklama yo'q");
    if (!h.qoldi) throw new Refusal(409, TUGADI);
    const kalit = randomBytes(18).toString("base64url");
    await query("INSERT INTO reklama_korish (kalit, login, telegram_id) VALUES ($1, $2, $3)", [kalit, login, tg.id]);
    res.json({ kalit });
  } catch (err) { replyError(res, err); }
});

// POST /api/reklama/tugat { kalit } — tanga: 0 bo'lsa Adsgram serverining tasdig'i kutilyapti
router.post("/reklama/tugat", requireStudent, async (req, res): Promise<void> => {
  const { login, school } = currentUser(req);
  const kalit = String((req.body as { kalit?: unknown } | undefined)?.kalit ?? "");
  try {
    const tanga = await withWallet(login, async (db) => {
      const [k] = await db<{ tugadi: string | null; tanga: number; otdi: number; oxirgi: boolean; server: boolean }>(
        `SELECT tugadi, tanga, EXTRACT(EPOCH FROM NOW() - boshlandi)::float AS otdi,
                NOT EXISTS (SELECT 1 FROM reklama_korish y WHERE y.login = k.login AND y.boshlandi > k.boshlandi) AS oxirgi,
                EXISTS (SELECT 1 FROM reklama_korish y WHERE y.server AND y.tugadi > NOW() - INTERVAL '7 days') AS server
           FROM reklama_korish k WHERE kalit = $1 AND login = $2`, [kalit, login]);
      if (!k) throw new Refusal(404, "Reklama topilmadi. Qaytadan boshlang.");
      if (k.tugadi) return k.tanga;
      // Bir nechta oynada birga ochib ko'paytirib bo'lmaydi: faqat oxirgi boshlangani hisob
      if (!k.oxirgi || k.otdi > 15 * 60) throw new Refusal(409, "Bu reklama eskirdi. Qaytadan boshlang.");
      if (k.otdi < ENG_KAM) throw new Refusal(409, "Videoni oxirigacha ko'ring");
      return k.server ? 0 : mukofot(db, kalit, login, school, false);
    });
    res.json({ tanga });
  } catch (err) { replyError(res, err); }
});

// GET /api/reklama/adsgram?u=[userId]&k=kalit — Adsgram kabinetidagi Reward URL
router.get("/reklama/adsgram", async (req, res): Promise<void> => {
  if (!kalitTogri(req.query["k"])) { res.status(403).json({ ok: false }); return; }
  const tg = String(req.query["u"] ?? "");
  if (!/^\d{4,15}$/.test(tg)) { res.status(400).json({ ok: false }); return; }
  try {
    const s = await sozlama();
    const k = s.yoqilgan ? await queryOne<{ kalit: string; login: string; maktab_id: number | null }>(
      `SELECT k.kalit, k.login, u.maktab_id FROM reklama_korish k JOIN users u ON u.login = k.login
        WHERE k.telegram_id = $1 AND k.tugadi IS NULL AND k.boshlandi > NOW() - INTERVAL '15 minutes' ORDER BY k.boshlandi DESC LIMIT 1`, [tg]) : null;
    if (!k) { res.json({ ok: false }); return; }
    await withWallet(k.login, async (db) => {
      if ((await db("SELECT 1 FROM reklama_korish WHERE kalit = $1 AND tugadi IS NULL", [k.kalit])).length) await mukofot(db, k.kalit, k.login, k.maktab_id, true);
    });
    res.json({ ok: true });
  } catch (err) { replyError(res, err); }
});

// ── Bosh admin ───────────────────────────────────────────────────────────────
router.get("/reklama/boshqaruv", adminOnly(async () => {
  const s = await sozlama();
  const [r] = await query<{ soni: number; bola: number; tanga: number; server: boolean }>(
    `SELECT COUNT(*) FILTER (WHERE ${BUGUN})::int AS soni, COUNT(DISTINCT login) FILTER (WHERE ${BUGUN})::int AS bola, COALESCE(SUM(tanga) FILTER (WHERE ${BUGUN}), 0)::int AS tanga,
            COALESCE(BOOL_OR(server) FILTER (WHERE tugadi > NOW() - INTERVAL '7 days'), FALSE) AS server FROM reklama_korish`);
  const sayt = siteUrl();
  return {
    ...s, bugun: r, sayt, mukofot_url: `${sayt}/api/reklama/adsgram?u=[userId]&k=${mukofotKaliti()}`,
    bot_id: /^(\d+):/.exec(process.env["TELEGRAM_BOT_TOKEN"] ?? "")?.[1] ?? null, // ochiq raqam, tokenning maxfiy qismi emas
  };
}));

router.put("/reklama/sozlama", adminOnly(async (req) => {
  const b = (req.body ?? {}) as Record<string, unknown>, s = await sozlama();
  const son = (v: unknown, eski: number, nom: string, max: number) => {
    if (v === undefined) return eski;
    if (typeof v !== "number" || !Number.isInteger(v) || v < 1 || v > max) throw new Refusal(400, `${nom} 1 dan ${max} gacha bo'ladi`);
    return v;
  };
  const tanga = son(b["tanga"], s.tanga, "Tanga", 5), kunlik = son(b["kunlik"], s.kunlik, "Kunlik soni", 10);
  const blok = b["blok"] === undefined ? s.blok : String(b["blok"] ?? "").trim() || null;
  if (blok && !/^\d{1,12}$/.test(blok)) throw new Refusal(400, "BlockID faqat raqamlardan iborat (Reward turi)");
  const yoqilgan = !!blok && (typeof b["yoqilgan"] === "boolean" ? b["yoqilgan"] : s.yoqilgan), yondi = yoqilgan && !s.yoqilgan;
  if (yondi && b["tasdiq"] !== true) throw new Refusal(400, "Avval Adsgram qimor va kattalar reklamasini o'chirganini tasdiqlang");
  await query(`UPDATE reklama_sozlama SET yoqilgan = $1, tanga = $2, kunlik = $3, blok = $4,
      tasdiqladi = CASE WHEN $5 THEN $6 ELSE tasdiqladi END, tasdiq_vaqti = CASE WHEN $5 THEN NOW() ELSE tasdiq_vaqti END WHERE id = 1`,
    [yoqilgan, tanga, kunlik, blok, yondi, currentUser(req).login]);
  return { ok: true };
}));

export default router;
