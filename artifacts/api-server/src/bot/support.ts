// /yordam: odam yozadi, bosh admin javob beradi.
// Hisobi ulangan odamning xabari saytdagi "Yordam" suhbatiga ham tushadi — admin qayerdan javob bersa ham yetib boradi.
import { InlineKeyboard, type Bot, type Context } from "grammy";
import { logger } from "../lib/logger.js";
import { esc } from "../lib/tg-shared.js";
import { addSupportMessage, supportReplyText } from "../modules/announcements/support.js";
import { payloadByTelegram } from "../modules/auth/account.js";
import { createSessionStore } from "./session-store.js";

type State = { type: "idle" } | { type: "ask" } | { type: "reply"; to: number; name: string };

const states = createSessionStore<State>("bot_support", { type: "idle" });
void states.loadAll();

export const resetSupport = (userId: number): void => {
  if ((states.get(userId)?.type ?? "idle") !== "idle") states.set(userId, { type: "idle" });
};

const cancelButton = () => new InlineKeyboard().text("❌ Bekor qilish", "support_cancel");

export function registerSupport(bot: Bot, adminId: number): void {
  bot.command("yordam", async (ctx) => {
    if (!ctx.from) return;
    states.set(ctx.from.id, { type: "ask" });
    await ctx.reply("📩 <b>Qo'llab-quvvatlash</b>\n\nSavolingiz yoki muammongizni yozing — admin imkon qadar javob beradi.", {
      parse_mode: "HTML", reply_markup: cancelButton(),
    });
  });

  bot.callbackQuery("support_cancel", async (ctx) => {
    resetSupport(ctx.from.id);
    await ctx.answerCallbackQuery();
    await ctx.editMessageText("❌ Bekor qilindi.").catch(() => {});
  });

  // Tugmada so'ragan odamning Telegram ID si turadi, shuning uchun server yangilansa ham ishlaydi
  bot.callbackQuery(/^reply_support:(\d+)/, async (ctx) => {
    if (ctx.from.id !== adminId) { await ctx.answerCallbackQuery("⛔ Ruxsat yo'q"); return; }
    const to = Number(ctx.match[1]);
    const name = (await payloadByTelegram(to, adminId))?.full_name ?? "foydalanuvchi";
    states.set(ctx.from.id, { type: "reply", to, name });
    await ctx.answerCallbackQuery();
    await ctx.reply(`✏️ ${name} uchun javobingizni yozing:`, { reply_markup: cancelButton() });
  });

  bot.on("message", async (ctx, next) => {
    const state = states.get(ctx.from.id) ?? { type: "idle" };
    if (state.type === "ask") await receiveQuestion(ctx, adminId);
    else if (state.type === "reply" && ctx.from.id === adminId) await sendAnswer(ctx, state.to, state.name, adminId);
    else await next();
  });
}

async function receiveQuestion(ctx: Context, adminId: number): Promise<void> {
  const from = ctx.from!;
  const text = (ctx.message!.text ?? ctx.message!.caption ?? "").trim();
  const account = await payloadByTelegram(from.id, adminId);
  const name = account?.full_name ?? [from.first_name, from.last_name].filter(Boolean).join(" ");
  let delivered = false;

  if (account && text) {
    try {
      await addSupportMessage(account.id, name, account.role, text, false);
      delivered = true;
    } catch (err) {
      logger.error({ err }, "Yordam xabari saqlanmadi");
    }
  }
  if (adminId > 0) {
    try {
      // Rasm, fayl yoki ovozli xabar ham o'z holicha yetib boradi
      if (!ctx.message!.text) await ctx.api.copyMessage(adminId, from.id, ctx.message!.message_id);
      await ctx.api.sendMessage(
        adminId,
        `📩 <b>Yangi murojaat (bot)</b>\n\n👤 <b>${esc(name)}</b> (ID: <code>${from.id}</code>)${account ? "" : " — hisobi ulanmagan"}\n\n💬 ${esc(text.slice(0, 3000)) || "<i>yuqoridagi xabar</i>"}`,
        { parse_mode: "HTML", reply_markup: new InlineKeyboard().text("💬 Javob berish", `reply_support:${from.id}`) }
      );
      delivered = true;
    } catch (err) {
      logger.warn({ err }, "Murojaat adminning Telegramiga yetmadi");
    }
  }
  if (!delivered) { await ctx.reply("❌ Xabar yuborilmadi. Birozdan keyin qayta yozing yoki sinf rahbaringizga murojaat qiling."); return; }
  resetSupport(from.id);
  await ctx.reply("✅ Xabaringiz adminga yuborildi. Javob shu yerga keladi.");
}

async function sendAnswer(ctx: Context, to: number, name: string, adminId: number): Promise<void> {
  const reply = (ctx.message!.text ?? "").trim();
  if (!reply) { await ctx.reply("Javobni matn bilan yozing."); return; }
  resetSupport(adminId);
  const account = await payloadByTelegram(to, adminId);
  if (account) {
    await addSupportMessage(account.id, account.full_name, account.role, reply, true)
      .catch((err) => logger.error({ err }, "Yordam javobi saqlanmadi"));
  }
  const sent = await ctx.api.sendMessage(to, supportReplyText(reply), { parse_mode: "HTML" }).then(() => true).catch(() => false);
  await ctx.reply(sent ? `✅ Javob yuborildi: ${name}` : `❌ ${name} botni bloklagan, javob Telegramga yetmadi.${account ? " U javobni saytda ko'radi." : ""}`);
}
