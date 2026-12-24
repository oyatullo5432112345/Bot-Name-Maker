// Bot sozlamalari: bazadagi bitta qator (bot_settings) xotirada turadi, shuning uchun o'qish sinxron.
import { pool } from "../lib/db.js";
import { logger } from "../lib/logger.js";

export interface Channel {
  id: string;        // @username yoki -100... (getChatMember uchun)
  name: string;
  link?: string;     // qo'shilish havolasi (obuna tugmasi uchun) — t.me/... yoki invite link
  maktabId?: number; // faqat shu maktab odamlari uchun majburiy; bo'lmasa — hammaga
}

export interface RoleVideoUrls {
  student?: string;
  teacher?: string;
  sinfRahbari?: string;
}

export interface BotSettings {
  channels: Channel[];
  welcomeMessage: string;
  roleVideoUrls: RoleVideoUrls;
}

let cache: BotSettings = {
  channels: [],
  welcomeMessage:
    "✅ *Xush kelibsiz!*\n\n" +
    "Toshloq tuman 3-maktab — *TALIM PLATFORM*\n\n" +
    "Platformaga kirish uchun quyidagi tugmani bosing 👇",
  roleVideoUrls: {},
};

/** Server ishga tushganda bir marta chaqiriladi */
export async function initSettings(): Promise<void> {
  try {
    const { rows } = await pool.query<{ data: Partial<BotSettings> | null }>("SELECT data FROM bot_settings WHERE id = 1");
    if (rows[0]?.data) {
      // Bazadagi eski kalitlar ham saqlanib qoladi: keyingi saqlashda ular o'chib ketmasin
      cache = { ...cache, ...rows[0].data };
    } else {
      await pool.query("INSERT INTO bot_settings (id, data) VALUES (1, $1) ON CONFLICT (id) DO NOTHING", [JSON.stringify(cache)]);
    }
    logger.info("Bot sozlamalari bazadan yuklandi ✅");
  } catch (err) {
    logger.error({ err }, "Sozlamalarni bazadan yuklashda xato — default holatda ishlaydi");
  }
}

export const loadSettings = (): BotSettings => cache;
export const getRoleVideoUrls = (): RoleVideoUrls => cache.roleVideoUrls;

// Bazaga orqa fonda yozamiz — chaqiruvchi kutib turmaydi
function save(changes: Partial<BotSettings>): void {
  cache = { ...cache, ...changes };
  void pool
    .query(
      `INSERT INTO bot_settings (id, data, updated_at) VALUES (1, $1, NOW())
       ON CONFLICT (id) DO UPDATE SET data = EXCLUDED.data, updated_at = NOW()`,
      [JSON.stringify(cache)]
    )
    .catch((err) => logger.warn({ err }, "Sozlamalarni saqlashda xato"));
}

export function addChannel(channel: Channel): boolean {
  if (cache.channels.some((c) => c.id === channel.id)) return false;
  save({ channels: [...cache.channels, channel] });
  return true;
}

export const removeChannel = (channelId: string): void => save({ channels: cache.channels.filter((c) => c.id !== channelId) });
export const setWelcomeMessage = (welcomeMessage: string): void => save({ welcomeMessage });
