// /start: botdan saytga kirish.
//  • Telegrami hisobga ulangan odam — bir bosishda kiradigan havola oladi.
//  • Ulanmagan odam — saytda o'z ID si bilan kiradi, Telegrami shundan keyin hisobiga ulanadi.
// Bot ID, parol yoki kod so'ramaydi: kirish tekshiruvi faqat saytda.
import { InlineKeyboard, InputFile, type Bot, type Context } from "grammy";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { esc } from "../lib/tg-shared.js";
import { payloadByTelegram } from "../modules/auth/account.js";
import { createMagicToken, createTgBindToken } from "../modules/auth/session.js";
import { B, sendMainMenu } from "./menu.js";
import { channelNames, missingChannels, subscribeKeyboard } from "./membership.js";
import { loadSettings } from "./settings.js";

const LOGO_PATH = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../src/bot/logo.png"); // dist/ ichidan

// Ilgarigi ro'yxatdan o'tish tugmalari — eski xabarlarda qolgan
const OLD_BUTTONS = /^(ob:|reg_|login_with_creds$|cancel_login$)/;

const REGISTER_TEXT =
  "Saytda maktab bergan ID bilan kiring va so'ralganda Telegramni ulang. Shundan keyin baho, davomat va jadval shu yerga keladi.\n\nID yo'qmi? Sinf rahbaringizdan so'rang.";

interface Options { websiteUrl: string; adminId: number }

async function askToSubscribe(ctx: Context, missing: string[]): Promise<void> {
  const text = "🌟 Toshloq tuman platformasiga xush kelibsiz!\n\nAvval quyidagi kanal(lar)ga a'zo bo'ling 👇\n\n" + channelNames(missing);
  const reply_markup = subscribeKeyboard(missing);
  await ctx.replyWithPhoto(new InputFile(LOGO_PATH), { caption: text, reply_markup })
    .catch(() => ctx.reply(text, { reply_markup }));
}

/** Admin tahrirlaydigan salomlashuv matni; belgilarida xato bo'lsa — oddiy matn */
async function sendWelcome(ctx: Context, reply_markup: InlineKeyboard): Promise<void> {
  const text = loadSettings().welcomeMessage;
  await ctx.reply(text, { parse_mode: "Markdown", reply_markup }).catch(() => ctx.reply(text, { reply_markup }));
}

const loginButton = (ctx: Context, o: Options): { name: string; kb: InlineKeyboard } => {
  const from = ctx.from!;
  const name = [from.first_name, from.last_name].filter(Boolean).join(" ");
  return { name, kb: new InlineKeyboard().url("🚀 Platformaga kirish", `${o.websiteUrl}/login?tg=${createTgBindToken(from.id, name)}`) };
};

async function sendLogin(ctx: Context, o: Options): Promise<void> {
  const from = ctx.from!;
  const account = await payloadByTelegram(from.id, o.adminId);
  if (account) {
    const url = `${o.websiteUrl}/login?token=${createMagicToken(account)}`;
    await ctx.reply(
      `👋 <b>Xush kelibsiz, ${esc(account.full_name)}!</b>\n\nTugma sizni parolsiz kiritadi. U 15 daqiqa amal qiladi, uni boshqaga yubormang.`,
      { parse_mode: "HTML", reply_markup: new InlineKeyboard().url("🚀 Platformaga kirish", url) }
    );
    await sendMainMenu(ctx, from.id);
    return;
  }

  const { name, kb } = loginButton(ctx, o);
  await sendWelcome(ctx, kb);
  await sendMainMenu(ctx, from.id, REGISTER_TEXT);
  if (o.adminId > 0) {
    await ctx.api.sendMessage(
      o.adminId,
      `🆕 Yangi foydalanuvchi botni ishga tushirdi (hisobi hali ulanmagan)\n\n👤 ${name}${from.username ? ` (@${from.username})` : ""}\n🆔 ${from.id}`
    ).catch(() => {});
  }
}

export function registerStart(bot: Bot, o: Options): void {
  const start = async (ctx: Context) => {
    const missing = ctx.from!.id === o.adminId ? [] : await missingChannels(ctx, ctx.from!.id);
    if (missing.length > 0) await askToSubscribe(ctx, missing);
    else await sendLogin(ctx, o);
  };

  bot.command("start", async (ctx) => {
    if (!ctx.from) return;
    await start(ctx);
  });
  // Hisobi allaqachon ulangan odamga — odatdagi kirish havolasi va yangi menyu
  bot.hears(B.register, async (ctx) => {
    if (!ctx.from) return;
    if (await payloadByTelegram(ctx.from.id, o.adminId)) await sendLogin(ctx, o);
    else await ctx.reply(REGISTER_TEXT, { reply_markup: loginButton(ctx, o).kb });
  });
  bot.callbackQuery("check_membership", async (ctx) => {
    await ctx.answerCallbackQuery();
    await start(ctx);
  });
  bot.callbackQuery(OLD_BUTTONS, (ctx) =>
    ctx.answerCallbackQuery({ text: "Bu tugma eskirgan. /start yuboring.", show_alert: true }));
  bot.on("message:contact", (ctx) =>
    ctx.reply("Telefon raqami kerak emas. /start yuboring va maktab bergan ID bilan kiring.", { reply_markup: { remove_keyboard: true } }));
}
