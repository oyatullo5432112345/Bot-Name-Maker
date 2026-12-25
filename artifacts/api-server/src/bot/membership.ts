// Majburiy a'zolik: bot faqat ko'rsatilgan kanal(lar)ga a'zo bo'lganlarga javob beradi.
import { InlineKeyboard, type Context, type MiddlewareFn } from "grammy";
import { logger } from "../lib/logger.js";
import { loadSettings } from "./settings.js";
import { whoIs } from "./who.js";

/** Odam a'zo bo'lmagan majburiy kanallar ID lari */
export async function missingChannels(ctx: Context, userId: number): Promise<string[]> {
  const missing: string[] = [];
  const { channels } = loadSettings();
  const who = channels.length ? await whoIs(userId) : null;
  if (who?.kind === "tuman") return []; // rahbar to'g'ridan-to'g'ri kiradi
  const school = who?.maktab_id;
  for (const channel of channels) {
    if (channel.maktabId !== undefined && channel.maktabId !== school) continue; // boshqa maktab kanali
    try {
      const { status } = await ctx.api.getChatMember(channel.id, userId);
      if (!["member", "administrator", "creator"].includes(status)) missing.push(channel.id);
    } catch (err) {
      // Bot kanalni tekshira olmayapti (sozlama muammosi) — odamni bloklamaymiz
      logger.warn({ err, channel: channel.id }, "Majburiy kanalni tekshirib bo'lmadi — bot admin ekanini tekshiring");
    }
  }
  return missing;
}

export function channelNames(ids: string[]): string {
  return loadSettings().channels.filter((c) => ids.includes(c.id)).map((c) => `• ${c.name}`).join("\n");
}

export function subscribeKeyboard(ids: string[]): InlineKeyboard {
  const kb = new InlineKeyboard();
  for (const id of ids) {
    const ch = loadSettings().channels.find((c) => c.id === id);
    const link = ch?.link ?? (id.startsWith("@") ? `https://t.me/${id.slice(1)}` : `https://t.me/c/${id.replace("-100", "")}`);
    kb.url(`📢 ${ch?.name ?? id}`, link).row();
  }
  return kb.text("A'zo bo'ldim ✅", "check_membership");
}

/** Shaxsiy chatda a'zo bo'lmaganlarni to'xtatadi (/start va a'zolikni tekshirish tugmasidan tashqari) */
export function requireMembership(isAdmin: (id: number) => boolean): MiddlewareFn<Context> {
  return async (ctx, next) => {
    const uid = ctx.from?.id;
    if (ctx.chat?.type !== "private" || !uid || isAdmin(uid)) return next();
    if (ctx.message?.text?.startsWith("/start") || ctx.callbackQuery?.data === "check_membership" || ctx.message?.contact) return next();

    const missing = await missingChannels(ctx, uid);
    if (missing.length === 0) return next();
    if (ctx.callbackQuery) await ctx.answerCallbackQuery("Avval kanalga a'zo bo'ling").catch(() => {});
    await ctx.reply(
      "📢 Botdan foydalanish uchun avval quyidagi kanal(lar)ga a'zo bo'ling 👇\n\n" + channelNames(missing),
      { reply_markup: subscribeKeyboard(missing) }
    ).catch(() => {});
  };
}
