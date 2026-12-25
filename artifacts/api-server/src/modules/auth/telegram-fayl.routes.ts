// Telegram ichida ochilgan sayt faylni telefonga saqlay olmaydi: hujjat odamning o'z Telegramiga yuboriladi.
import express, { Router, type IRouter } from "express";
import { InputFile } from "grammy";
import { logger } from "../../lib/logger.js";
import { isRateLimited } from "../../lib/rate-limit.js";
import { Refusal, replyError } from "../../lib/reply-error.js";
import { tgApi } from "../../lib/tg-shared.js";
import { telegrami } from "../announcements/support.js";
import { getAuthUser } from "./session.js";

const router: IRouter = Router();
const NOM = /^[^\\/\p{Cc}]{1,120}\.(csv|xlsx|doc|pdf|jpg)$/iu;

// POST /telegram/fayl?nom=davomat.xlsx — tanasi faylning o'zi. Faqat so'rov yuborgan odamning o'z suhbatiga ketadi
router.post("/telegram/fayl", express.raw({ type: "application/octet-stream", limit: "15mb" }), async (req, res): Promise<void> => {
  try {
    const u = getAuthUser(req.headers.authorization);
    if (!u) throw new Refusal(401, "Avtorizatsiya talab etiladi");
    const nom = String(req.query["nom"] ?? "");
    if (!NOM.test(nom) || !Buffer.isBuffer(req.body) || !req.body.length) throw new Refusal(400, "Fayl noto'g'ri");
    const id = String(u["id"] ?? "");
    if (isRateLimited(`telegram-fayl:${id}`, 10, 5 * 60_000)) throw new Refusal(429, "Juda ko'p fayl yuborildi. 5 daqiqadan keyin urinib ko'ring");
    const chat = u["role"] === "admin" && id === "admin" ? Number(process.env["ADMIN_ID"] ?? 0) : await telegrami(id);
    if (!chat) throw new Refusal(409, "Telegramingiz ulanmagan. Botga /start yozib, saytga kiring");
    if (!tgApi) throw new Refusal(503, "Bot hozir ishlamayapti");
    const fayl = new InputFile(req.body, nom);
    try {
      await (/\.jpg$/i.test(nom) ? tgApi.sendPhoto(chat, fayl) : tgApi.sendDocument(chat, fayl));
    } catch (err) {
      logger.warn({ err }, "Fayl Telegramga yuborilmadi");
      throw new Refusal(409, "Bot sizga yoza olmadi. Botga /start yozib, qayta urinib ko'ring");
    }
    res.json({ ok: true });
  } catch (err) { replyError(res, err); }
});

export default router;
