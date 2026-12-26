// Telegram Mini App orqali avtomatik kirish.
//
// Platforma Telegram ichida (bot menyusidagi "Platforma" tugmasi yoki
// "📱 Platforma" klaviatura tugmasi) ochilganda, Telegram sahifaga `initData`
// beradi. Uni bot tokeni bilan HMAC orqali tekshiramiz — soxtalashtirib
// bo'lmaydi — va foydalanuvchini login/parolsiz tizimga kiritamiz.
//
// Hujjat: https://core.telegram.org/bots/webapps#validating-data-received-via-the-mini-app

import { Router, type IRouter } from "express";
import crypto from "node:crypto";
import { LoginResponse } from "@workspace/api-zod";
import { query, queryOne } from "../../lib/db.js";
import { logger } from "../../lib/logger.js";
import { createSessionToken, getAuthUser, parseTgBindToken } from "./session.js";
import { noteLinked } from "../../bot/new-users.js";
import { payloadByTelegram } from "./account.js";

const router: IRouter = Router();

const BOT_TOKEN = process.env["TELEGRAM_BOT_TOKEN"] ?? "";
const ADMIN_ID = Number(process.env["ADMIN_ID"] ?? "0");
const MAX_AGE_SEC = 24 * 60 * 60; // initData 24 soatdan eski bo'lmasin

interface TgUser {
  id: number;
  first_name?: string;
  last_name?: string;
  username?: string;
}

/** Telegram imzolagan matn (initData yoki kontakt javobi). Imzo noto'g'ri yoki eskirgan bo'lsa null */
function imzoli(initData: string): URLSearchParams | null {
  if (!BOT_TOKEN || !initData) return null;
  const params = new URLSearchParams(initData);
  const hash = params.get("hash");
  if (!hash) return null;
  params.delete("hash");

  const dataCheckString = [...params.entries()]
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([k, v]) => `${k}=${v}`)
    .join("\n");

  const secret = crypto.createHmac("sha256", "WebAppData").update(BOT_TOKEN).digest();
  const expected = crypto.createHmac("sha256", secret).update(dataCheckString).digest("hex");

  const a = Buffer.from(expected, "hex");
  const b = Buffer.from(hash, "hex");
  if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) return null;

  const authDate = Number(params.get("auth_date") ?? "0");
  if (!authDate || Date.now() / 1000 - authDate > MAX_AGE_SEC) return null;

  return params;
}

const jsonOl = <T,>(p: URLSearchParams | null, nom: string): T | null => {
  try { return JSON.parse(p?.get(nom) ?? "null") as T | null; } catch { return null; }
};

export function verifyInitData(initData: string): TgUser | null {
  const user = jsonOl<TgUser>(imzoli(initData), "user");
  return user?.id ? user : null;
}

/** Mini App'dagi "raqamni ulashish" javobidan telefon raqami */
export const kontaktRaqami = (javob: unknown): string | null =>
  typeof javob === "string" && javob.length < 4000 ? jsonOl<{ phone_number?: string }>(imzoli(javob), "contact")?.phone_number ?? null : null;

// POST /api/auth/telegram-webapp  { initData }
router.post("/auth/telegram-webapp", async (req, res): Promise<void> => {
  const initData = String((req.body as { initData?: string })?.initData ?? "");
  const tgUser = verifyInitData(initData);
  if (!tgUser) {
    res.status(401).json({ error: "Telegram ma'lumotlari tasdiqlanmadi" });
    return;
  }
  try {
    const payload = await payloadByTelegram(tgUser.id, ADMIN_ID);
    if (!payload) {
      // Akkaunt hali bog'lanmagan — frontend oddiy login formasini ko'rsatadi,
      // kirgandan keyin /auth/telegram-link orqali avtomatik bog'lanadi.
      res.status(404).json({ error: "Akkaunt Telegramga bog'lanmagan", need_link: true });
      return;
    }
    const token = createSessionToken(payload);
    res.json(LoginResponse.parse({ ...payload, token }));
  } catch (err) {
    logger.error({ err }, "Telegram WebApp login xatosi");
    res.status(500).json({ error: "Server xatosi" });
  }
});

// POST /api/auth/telegram-link  { initData } yoki { tg } + Authorization: Bearer <token>
// Kirgan odamning hisobiga Telegram akkauntini ulaydi: xabarnomalar keladi, bot uni taniydi.
//   initData — sayt Telegram ichida ochilgan; tg — botning /start havolasidagi token.
router.post("/auth/telegram-link", async (req, res): Promise<void> => {
  const user = getAuthUser(req.headers.authorization);
  if (!user) { res.status(401).json({ error: "Avtorizatsiya talab etiladi" }); return; }
  const body = (req.body ?? {}) as { initData?: unknown; tg?: unknown };
  const tgId = typeof body.tg === "string" ? parseTgBindToken(body.tg) : verifyInitData(String(body.initData ?? ""))?.id;
  if (!tgId) { res.status(401).json({ error: "Havola eskirgan. Botga qaytib, /start yuboring." }); return; }

  const login = String(user["login"] ?? "");
  if (user["role"] === "admin" && login === "admin") { res.json({ ok: true }); return; } // bosh admin ADMIN_ID orqali taniladi
  const table = user["role"] === "student" ? "users" : "staff";
  try {
    const taken = await queryOne(
      `SELECT 1 FROM users WHERE telegram_id = $1 AND NOT ($2 = 'users' AND login = $3)
       UNION ALL SELECT 1 FROM staff WHERE telegram_id = $1 AND NOT ($2 = 'staff' AND login = $3)`, [tgId, table, login]);
    if (taken) { res.status(409).json({ error: "Bu Telegram akkaunt boshqa hisobga ulangan" }); return; }
    await query(`UPDATE ${table} SET telegram_id = $1 WHERE login = $2`, [tgId, login]);
    void noteLinked(tgId);
    res.json({ ok: true });
  } catch (err) {
    logger.error({ err }, "Telegram link xatosi");
    res.status(500).json({ error: "Server xatosi" });
  }
});

export default router;
