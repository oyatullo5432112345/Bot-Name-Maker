// Telegram'ga xabar yuborish uchun yagona ulanish (token bo'lmasa — null, server ishlayveradi).
import { Api } from "grammy";

const BOT_TOKEN = process.env["TELEGRAM_BOT_TOKEN"];

/** TELEGRAM_API_ROOT — faqat sinovda, soxta Telegram serveriga ulash uchun */
export const telegramClient = { apiRoot: process.env["TELEGRAM_API_ROOT"] ?? "https://api.telegram.org" };
export const tgApi = BOT_TOKEN ? new Api(BOT_TOKEN, telegramClient) : null;
