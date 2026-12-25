// /yordam: odam yozadi, bot tayyor javob beradi yoki bosh admin javob yozadi.
// Hamma yozishma saytdagi "Qo'llab-quvvatlash" bo'limida: har odamga bitta suhbat, hisobi ulanmaganga ham.
import { InlineKeyboard, type Bot, type Context } from "grammy";
import { logger } from "../lib/logger.js";
import { esc, isRealTelegramId, sendToChat } from "../lib/tg-shared.js";
import {
  addSupportMessage, AUTO_MARK, chatName, GUEST_ROLE, guestId, isWaiting, REPLY_AGAIN, supportReplyText, unansweredChats, unansweredCount,
} from "../modules/announcements/support.js";
import { payloadByTelegram } from "../modules/auth/account.js";
import { B, WEBSITE_URL } from "./menu.js";
import { createSessionStore } from "./session-store.js";
import { setF } from "./state.js";
import { findFaq } from "./support-faq.js";
import { menuRole, whoIs } from "./who.js";

// ask: menyu tugmasi yoki buyruq bosilmaguncha yozilgan hamma narsa shu suhbatga tushadi.
// at — boshlangan vaqt, sent — savoli yetib borgan, faq — bot bergan tayyor javoblar
type Ask = { type: "ask"; at?: number; sent?: boolean; faq?: string[] };
type State = { type: "idle" } | Ask | { type: "reply"; to: number; name: string };

const states = createSessionStore<State>("bot_support", { type: "idle" });
void states.loadAll();

export const resetSupport = (userId: number): void => {
  if ((states.get(userId)?.type ?? "idle") !== "idle") states.set(userId, { type: "idle" });
};

const ASK_MS = 24 * 60 * 60_000; // ertasi kuni yozilgan tasodifiy gap savol bo'lib ketmasin
const INBOX_LIMIT = 10;
const cancelButton = () => new InlineKeyboard().text("❌ Bekor qilish", "support_cancel");

export function registerSupport(bot: Bot, adminId: number): void {
  const ask = async (ctx: Context) => {
    if (!ctx.from) return;
    setF(ctx.from.id, { type: "idle" }); // boshlab qo'yilgan ariza yoki xabar savolni o'ziga olib ketmasin
    states.set(ctx.from.id, { type: "ask", at: Date.now() });
    await ctx.reply("📩 <b>Qo'llab-quvvatlash</b>\n\nSavolingiz yoki muammongizni yozing. Javob shu yerga keladi.", {
      parse_mode: "HTML", reply_markup: cancelButton(),
    });
  };
  bot.command("yordam", ask);
  bot.callbackQuery("support_ask", async (ctx) => {
    await ctx.answerCallbackQuery();
    await ask(ctx);
  });
  const inbox = async (ctx: Context) => {
    if (menuRole(await whoIs(ctx.from!.id)) === "admin") await showInbox(ctx, adminId);
  };
  bot.hears(B.inbox, inbox);
  bot.callbackQuery("support_inbox", async (ctx) => {
    await ctx.answerCallbackQuery();
    await inbox(ctx);
  });
  // Tayyor javob yordam bermadi — savol odamga o'tadi
  bot.callbackQuery("support_human", async (ctx) => {
    await ctx.answerCallbackQuery();
    await ctx.editMessageReplyMarkup().catch(() => {});
    if (await deliver(ctx, "Avtomatik javob yordam bermadi, odam javob bersin.", adminId)) {
      states.set(ctx.from.id, { type: "ask", at: Date.now(), sent: true, faq: ["*"] });
      await ctx.reply("✅ Savolingiz yuborildi. Qo'shimcha yozsangiz, shu suhbatga qo'shiladi.");
    } else await ctx.reply(FAILED);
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
    const name = (await payloadByTelegram(to, adminId))?.full_name ?? (await chatName(guestId(to))) ?? "foydalanuvchi";
    states.set(ctx.from.id, { type: "reply", to, name });
    await ctx.answerCallbackQuery();
    await ctx.reply(`✏️ ${name} uchun javobingizni yozing:`, { reply_markup: cancelButton() });
  });

  bot.on("message", async (ctx, next) => {
    const state = states.get(ctx.from.id) ?? { type: "idle" };
    if (state.type === "ask" && Date.now() - (state.at ?? 0) < ASK_MS) await receiveQuestion(ctx, state, adminId);
    else if (state.type === "reply" && ctx.from.id === adminId) await sendAnswer(ctx, state.to, state.name, adminId);
    else await next();
  });
}

/** Javob kutayotgan savollar: eng eskisi birinchi */
async function showInbox(ctx: Context, adminId: number): Promise<void> {
  const chats = await unansweredChats(INBOX_LIMIT);
  if (chats.length === 0) { await ctx.reply("📨 Javobsiz murojaat yo'q."); return; }
  const kb = new InlineKeyboard();
  chats.forEach((c, i) => {
    if (ctx.from!.id === adminId && c.telegram_id && isRealTelegramId(c.telegram_id)) kb.text(`💬 ${i + 1}-javob`, `reply_support:${c.telegram_id}`);
    if (i % 3 === 2) kb.row();
  });
  if (WEBSITE_URL.startsWith("https://")) kb.row().url("Saytda ochish", `${WEBSITE_URL}/chat`);
  const text = chats.map((c, i) => `${i + 1}. <b>${esc(c.user_name)}</b>\n${esc(c.message.slice(0, 200))}`).join("\n\n");
  await ctx.reply(`📨 <b>Javob kutayotganlar</b>\n\n${text}`, { parse_mode: "HTML", reply_markup: kb });
}

const THANKS = /^(katta )?(rahmat|raxmat|tushunarli|tushundim|ok|xo'p|hop)( katta)?[\s.!👍🙏😊]*$/iu;
const FAILED = "❌ Xabar yuborilmadi. Birozdan keyin qayta yozing yoki sinf rahbaringizga murojaat qiling.";

async function personOf(ctx: Context, adminId: number) {
  const from = ctx.from!;
  const account = await payloadByTelegram(from.id, adminId);
  return account
    ? { id: String(account.id), name: account.full_name, role: account.role, linked: true }
    : { id: guestId(from.id), name: [from.first_name, from.last_name].filter(Boolean).join(" ") || "Ismsiz", role: GUEST_ROLE, linked: false };
}

/** Rasm, ovoz yoki fayl saytda ko'rinmaydi — nima yuborilgani yozib qo'yiladi, o'zi adminning Telegramiga boradi */
function messageText(ctx: Context): string {
  const m = ctx.message!;
  if (m.text) return m.text.trim();
  const kind = m.photo ? "Rasm" : m.voice ? "Ovozli xabar" : m.video || m.video_note ? "Video" : m.document ? "Fayl" : "Xabar";
  return `📎 ${kind} (Telegramda)${m.caption ? `\n${m.caption.trim()}` : ""}`;
}

/** Suhbatga yozadi va adminning Telegramiga yuboradi. Birontasiga yetsa — true */
async function deliver(ctx: Context, text: string, adminId: number): Promise<boolean> {
  const from = ctx.from!;
  const person = await personOf(ctx, adminId);
  // Javob kutib turib yozilgan davomi ovozsiz boradi: bir savolga adminning telefoni bir marta jiringlaydi
  const silent = await isWaiting(person.id).catch(() => false);
  const saved = await addSupportMessage(person.id, person.name, person.role, text, false).then(() => true)
    .catch((err) => { logger.error({ err }, "Yordam xabari saqlanmadi"); return false; });
  if (!(adminId > 0)) return saved;
  try {
    // tugma bosilganda ctx.message bo'lmaydi
    if (ctx.message && !ctx.message.text) await ctx.api.copyMessage(adminId, from.id, ctx.message.message_id, { disable_notification: silent });
    await ctx.api.sendMessage(
      adminId,
      `📩 <b>${silent ? "Suhbat davomi" : "Yangi murojaat"}</b>\n\n👤 <b>${esc(person.name)}</b>${person.linked ? "" : " — hisobi ulanmagan"}\n\n💬 ${esc(text.slice(0, 3000))}`,
      { parse_mode: "HTML", disable_notification: silent, reply_markup: new InlineKeyboard().text("💬 Javob berish", `reply_support:${from.id}`) }
    );
    return true;
  } catch (err) {
    logger.warn({ err }, "Murojaat adminning Telegramiga yetmadi");
    return saved;
  }
}

/** Tez-tez so'raladigan savol bo'lsa bot javob beradi; ikkalasi ham suhbatda saqlanadi */
async function autoAnswer(ctx: Context, state: Ask, text: string, adminId: number): Promise<boolean> {
  const faq = ctx.message!.text && !state.sent ? findFaq(text) : null;
  if (!faq || state.faq?.includes(faq.id)) return false;
  const person = await personOf(ctx, adminId);
  try {
    await addSupportMessage(person.id, person.name, person.role, text, false);
    await addSupportMessage(person.id, person.name, person.role, `${AUTO_MARK}\n${faq.answer}`, true);
  } catch (err) {
    logger.error({ err }, "Avtomatik javob saqlanmadi");
    return false;
  }
  states.set(ctx.from!.id, { ...state, faq: [...(state.faq ?? []), faq.id] });
  await ctx.reply(`${AUTO_MARK}\n\n${faq.answer}`, { reply_markup: new InlineKeyboard().text("Yordam bermadi, odam javob bersin", "support_human") });
  return true;
}

async function receiveQuestion(ctx: Context, state: Ask, adminId: number): Promise<void> {
  const text = messageText(ctx);
  if (THANKS.test(text)) {
    resetSupport(ctx.from!.id);
    await ctx.reply("Arzimaydi 😊");
    return;
  }
  if (await autoAnswer(ctx, state, text, adminId)) return;
  if (!(await deliver(ctx, text, adminId))) { await ctx.reply(FAILED); return; }
  states.set(ctx.from!.id, { ...state, at: Date.now(), sent: true });
  // Har gapga "yuborildi" deb javob qaytarmaymiz: davomiga faqat belgi qo'yiladi
  if (state.sent) await ctx.react("👍").catch(() => {});
  else await ctx.reply("✅ Savolingiz yuborildi. Javob shu yerga keladi.\n\nYana yozsangiz, shu suhbatga qo'shiladi.");
}

async function sendAnswer(ctx: Context, to: number, name: string, adminId: number): Promise<void> {
  const reply = (ctx.message!.text ?? "").trim();
  if (!reply) { await ctx.reply("Javobni matn bilan yozing."); return; }
  resetSupport(adminId);
  const account = await payloadByTelegram(to, adminId);
  const guest = { id: guestId(to), name, role: GUEST_ROLE };
  const own = account ? { id: String(account.id), name: account.full_name, role: account.role } : guest;
  try {
    // Odam avval ulanmasdan yozib, keyin hisobini ulagan bo'lsa, javob o'sha eski suhbatga tushadi
    const chat = account && !(await isWaiting(own.id)) && (await isWaiting(guest.id)) ? guest : own;
    await addSupportMessage(chat.id, chat.name, chat.role, reply, true);
  } catch (err) {
    logger.error({ err }, "Yordam javobi saqlanmadi");
  }
  const sent = await ctx.api.sendMessage(to, supportReplyText(reply), { parse_mode: "HTML", ...REPLY_AGAIN }).then(() => true).catch(() => false);
  await ctx.reply(sent ? `✅ Javob yuborildi: ${name}` : `❌ ${name} botni bloklagan, javob Telegramga yetmadi.${account ? " U javobni saytda ko'radi." : ""}`);
}

/** Kuniga bir marta: javobsiz savol bo'lsa adminga eslatadi */
export async function remindUnanswered(adminId: number): Promise<void> {
  if (!(adminId > 0)) return;
  const { n, hours } = await unansweredCount();
  if (n === 0) return;
  const oldest = hours >= 24 ? `${Math.floor(hours / 24)} kun` : hours > 0 ? `${hours} soat` : "1 soatdan kam";
  await sendToChat(adminId, `📨 <b>${n} ta savol javob kutmoqda</b>\n\nEng uzoq kutgani: ${oldest}.`, {
    reply_markup: new InlineKeyboard().text("Ko'rish", "support_inbox"),
  });
}
