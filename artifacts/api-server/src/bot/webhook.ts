// Production: Telegram yangilanishlarni shu manzilga yuboradi.
// Har so'rovda maxfiy sarlavha tekshiriladi — boshqa birov Telegram nomidan so'rov yubora olmaydi.
import { createHmac } from "node:crypto";
import type { Express, NextFunction, Request, Response } from "express";
import { webhookCallback, type Bot } from "grammy";
import { logger } from "../lib/logger.js";
import { sleep } from "../lib/tg-shared.js";

const PATH = "/api/telegram/webhook";
const RETRY_FIRST_MS = 5_000;
const RETRY_MAX_MS = 5 * 60_000;

// poll_answer — "Bilimlar jangi" javoblari, my_chat_member — bot guruh/kanalga qo'shilishi
export const ALLOWED_UPDATES = [
  "message", "edited_message", "callback_query", "my_chat_member", "poll_answer", "channel_post",
] as const;

/** Tokendan hosil qilinadi: alohida sozlama kerak emas, token almashsa u ham almashadi */
function webhookSecret(botToken: string): string {
  return createHmac("sha256", botToken).update("telegram-webhook").digest("hex");
}

async function register(bot: Bot, url: string, secret: string): Promise<void> {
  for (let wait = RETRY_FIRST_MS; ; wait = Math.min(wait * 2, RETRY_MAX_MS)) {
    try {
      await bot.api.setWebhook(url, { allowed_updates: [...ALLOWED_UPDATES], secret_token: secret });
      logger.info({ url }, "Telegram bot webhook o'rnatildi ✅");
      return;
    } catch (err) {
      logger.error({ reason: err instanceof Error ? err.message : "noma'lum", wait }, "Webhook o'rnatilmadi — qayta uriniladi");
      await sleep(wait);
    }
  }
}

export function startWebhook(app: Express, bot: Bot, websiteUrl: string): void {
  const secret = webhookSecret(bot.token);
  const handle = webhookCallback(bot, "express", {
    secretToken: secret,
    // Uzoq ish (ommaviy xabar) davom etaveradi; xato qaytarilsa Telegram uni qayta yuborib, xabar ikki marta ketardi
    onTimeout: "return",
  });
  app.use(PATH, (req: Request, res: Response, next: NextFunction) => {
    handle(req, res).catch(next);
  });
  void register(bot, `${websiteUrl}${PATH}`, secret);
}
