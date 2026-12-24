// Telegram bot: bo'limlarni yig'adi. Tartib muhim — xabar birinchi mos kelgan bo'limda to'xtaydi.
import { Bot, GrammyError, HttpError } from "grammy";
import { alertAdmin } from "../lib/admin-alert.js";
import { logger } from "../lib/logger.js";
import { telegramClient } from "../lib/telegram-api.js";
import { replyUnknown, requireRoleAccess } from "./access.js";
import { registerAdminPanel, resetAdminPanel } from "./admin-panel.js";
import { registerCertificate } from "./certificate.js";
import { registerTelegramFeatures } from "./features.js";
import { requireMembership } from "./membership.js";
import { MENU_BUTTONS } from "./menu.js";
import { initSettings } from "./settings.js";
import { registerStart } from "./start.js";
import { registerSupport, resetSupport } from "./support.js";

const replitDevDomain = process.env["REPLIT_DEV_DOMAIN"]?.trim();
const replitDomain = process.env["REPLIT_DOMAINS"]?.split(",")[0]?.trim();
const isProductionBot = process.env["NODE_ENV"] === "production";
const WEBSITE_URL = isProductionBot
  ? (replitDomain ? `https://${replitDomain}` : process.env["WEBSITE_URL"] ?? "https://talim-platform.replit.app")
  : (replitDevDomain ? `https://${replitDevDomain}` : process.env["WEBSITE_URL"] ?? (replitDomain ? `https://${replitDomain}` : "https://talim-platform.replit.app"));

const ADMIN_ID = Number(process.env["ADMIN_ID"] ?? "0");
const isAdmin = (userId: number): boolean => ADMIN_ID > 0 && userId === ADMIN_ID;

void initSettings();

export function createBot(): Bot {
  const token = process.env["TELEGRAM_BOT_TOKEN"];
  if (!token) throw new Error("TELEGRAM_BOT_TOKEN kerak");
  const bot = new Bot(token, { client: telegramClient });

  // Bitta xabardagi xato botni to'xtatmasin va Telegram o'sha xabarni qayta-qayta yubormasin
  bot.use(async (ctx, next) => {
    try {
      await next();
    } catch (err) {
      logger.error({ err, updateId: ctx.update.update_id }, "Bot xabarini qayta ishlashda xatolik");
      // Telegramning o'z javobi (odam botni bloklagan, internet uzilgan) — muhim hodisa emas
      if (!(err instanceof GrammyError || err instanceof HttpError)) alertAdmin("bot-xato", "Bitta xabarga javob berilmadi. Tafsiloti server logida.");
    }
  });

  // Buyruq yoki menyu tugmasi — boshlangan yozish tugadi, keyingi matn eski savolga javob bo'lib ketmasin
  bot.on("message:text", async (ctx, next) => {
    if (ctx.message.text.startsWith("/") || MENU_BUTTONS.has(ctx.message.text)) {
      resetSupport(ctx.from.id);
      resetAdminPanel(ctx.from.id);
    }
    await next();
  });

  bot.use(requireMembership(isAdmin));
  bot.use(requireRoleAccess);
  registerTelegramFeatures(bot, { websiteUrl: WEBSITE_URL, adminId: ADMIN_ID });
  registerStart(bot, { websiteUrl: WEBSITE_URL, adminId: ADMIN_ID });
  registerCertificate(bot, WEBSITE_URL);
  registerSupport(bot, ADMIN_ID);
  registerAdminPanel(bot, { websiteUrl: WEBSITE_URL, isAdmin });
  bot.on("message:text", replyUnknown);

  bot.catch((err) => logger.error({ err: err.error }, "Bot xatoligi"));
  return bot;
}
