// /start: botdan saytga kirish.
//  • Telegrami hisobga ulangan odam — bir bosishda kiradigan havola oladi.
//  • Ulanmagan odam — saytda o'z ID si bilan kiradi, Telegrami shundan keyin hisobiga ulanadi.
// Bot ID, parol yoki kod so'ramaydi: kirish tekshiruvi faqat saytda.
import { InlineKeyboard, InputFile, type Bot, type Context } from "grammy";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { logger } from "../lib/logger.js";
import { esc } from "../lib/tg-shared.js";
import { payloadByTelegram } from "../modules/auth/account.js";
import { createMagicToken, createTgBindToken } from "../modules/auth/session.js";
import { B, sendMainMenu, siteButton } from "./menu.js";
import { channelNames, missingChannels, subscribeKeyboard } from "./membership.js";
import { noteNewUser } from "./new-users.js";
import { otaOnaBoshi, otaOnaUla } from "./ota-ona.js";
import { loadSettings } from "./settings.js";

const asset = (name: string) => path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../src/bot", name); // dist/ ichidan
const LOGO_PATH = asset("logo.jpg");
const STICKERS = { welcome: asset("stiker-xush-kelibsiz.webp"), again: asset("stiker-salom.webp") };

// Ilgarigi ro'yxatdan o'tish tugmalari — eski xabarlarda qolgan
const OLD_BUTTONS = /^(ob:|reg_|login_with_creds$|cancel_login$)/;

const HELP_HINT = `🔑 <b>ID yo'qmi?</b> Sinf rahbaringizdan so'rang.\n💬 <b>Savol bormi?</b> Pastdagi "${B.help}" tugmasini bosing.`;

interface Options { adminId: number }

async function askToSubscribe(ctx: Context, missing: string[]): Promise<void> {
  const text = "🎄 Ta'lim platformasiga xush kelibsiz!\n\n📢 Avval kanalimizga a'zo bo'ling, keyin \"A'zo bo'ldim\" tugmasini bosing 👇\n\n" + channelNames(missing);
  const reply_markup = subscribeKeyboard(missing);
  await ctx.replyWithPhoto(new InputFile(LOGO_PATH), { caption: text, reply_markup })
    .catch(() => ctx.reply(text, { reply_markup }));
}

/** Bezak: stikker ketmasa ham kirish xabari kelaveradi */
async function sendSticker(ctx: Context, name: keyof typeof STICKERS): Promise<void> {
  await ctx.replyWithSticker(new InputFile(STICKERS[name])).catch((err) => logger.warn({ err }, "Stikker yuborilmadi"));
}

/** Admin tahrirlaydigan salomlashuv matni; belgilarida xato bo'lsa — oddiy matn */
async function sendWelcome(ctx: Context, reply_markup: InlineKeyboard): Promise<void> {
  const text = loadSettings().welcomeMessage;
  await ctx.reply(text, { parse_mode: "Markdown", reply_markup }).catch(() => ctx.reply(text, { reply_markup }));
}

const loginButton = (ctx: Context): InlineKeyboard => {
  const from = ctx.from!;
  const name = [from.first_name, from.last_name].filter(Boolean).join(" ");
  return siteButton("🚀 Boshlash", `/login?tg=${createTgBindToken(from.id, name)}`);
};

async function sendLogin(ctx: Context, o: Options): Promise<void> {
  const from = ctx.from!;
  const account = await payloadByTelegram(from.id, o.adminId);
  if (!account && await otaOnaBoshi(ctx)) return;
  await sendSticker(ctx, account ? "again" : "welcome");
  if (account) {
    await ctx.reply(
      `👋 <b>${esc(account.full_name)}</b>\n\n🔓 Tugma parolsiz kiritadi.\n⏳ U 15 daqiqa ishlaydi, boshqaga yubormang.`,
      { parse_mode: "HTML", reply_markup: siteButton("🚀 Platformaga kirish", `/login?token=${createMagicToken(account)}`) }
    );
    await sendMainMenu(ctx, from.id, "Kerakli bo'limni tanlang 👇");
    return;
  }

  await sendWelcome(ctx, loginButton(ctx));
  await sendMainMenu(ctx, from.id, HELP_HINT);
  await noteNewUser(from.id);
}

export function registerStart(bot: Bot, o: Options): void {
  const start = async (ctx: Context) => {
    const missing = ctx.from!.id === o.adminId ? [] : await missingChannels(ctx, ctx.from!.id);
    if (missing.length > 0) await askToSubscribe(ctx, missing);
    else await sendLogin(ctx, o);
  };

  bot.command("start", async (ctx) => {
    if (!ctx.from) return;
    // Ota-ona sahifasidagi "Telegram botga ulash": /start ota_<havola kaliti>
    const kalit = /^ota_([\w-]+)$/.exec(ctx.match.trim())?.[1];
    if (kalit && !(await otaOnaUla(ctx, kalit))) return;
    const missing = kalit && ctx.from.id !== o.adminId ? await missingChannels(ctx, ctx.from.id) : [];
    if (kalit && missing.length === 0) await otaOnaBoshi(ctx);
    else await start(ctx);
  });
  // Hisobi allaqachon ulangan odamga — odatdagi kirish havolasi va yangi menyu
  bot.hears(B.register, async (ctx) => {
    if (!ctx.from) return;
    if (await payloadByTelegram(ctx.from.id, o.adminId)) await sendLogin(ctx, o);
    else await sendWelcome(ctx, loginButton(ctx));
  });
  bot.callbackQuery("check_membership", async (ctx) => {
    const missing = ctx.from.id === o.adminId ? [] : await missingChannels(ctx, ctx.from.id);
    if (missing.length > 0) {
      await ctx.answerCallbackQuery({ text: `Hali a'zo bo'lmadingiz:\n${channelNames(missing)}`.slice(0, 200), show_alert: true });
      return;
    }
    await ctx.answerCallbackQuery({ text: "Rahmat! 🎉" });
    await ctx.editMessageReplyMarkup().catch(() => {}); // tugmalar ishini bajardi
    await sendLogin(ctx, o);
  });
  bot.callbackQuery(OLD_BUTTONS, (ctx) =>
    ctx.answerCallbackQuery({ text: "Bu tugma eskirgan. /start yuboring.", show_alert: true }));
  bot.on("message:contact", (ctx) =>
    ctx.reply("Telefon raqami kerak emas. /start yuboring va maktab bergan ID bilan kiring.", { reply_markup: { remove_keyboard: true } }));
}
