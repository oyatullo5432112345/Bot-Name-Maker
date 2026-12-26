// /start: botdan saytga kirish.
//  • Telegrami hisobga ulangan odam — bir bosishda kiradigan havola oladi.
//  • Ulanmagan odam — saytda o'z ID si bilan kiradi, Telegrami shundan keyin hisobiga ulanadi.
// Bot ID, parol yoki kod so'ramaydi: kirish tekshiruvi faqat saytda.
import { InlineKeyboard, InputFile, Keyboard, type Bot, type Context } from "grammy";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { logger } from "../lib/logger.js";
import { esc, sendToChat } from "../lib/tg-shared.js";
import { payloadByTelegram } from "../modules/auth/account.js";
import { createMagicToken, createTgBindToken } from "../modules/auth/session.js";
import { telegramRaqami } from "../modules/auth/telefon.js";
import { rahbarUla, telefonMatni, TUMAN_LAVOZIM, TUMAN_ROL } from "../modules/tuman/rahbarlar.js";
import { B, RAQAM_TUGMA, sendMainMenu, siteButton } from "./menu.js";
import { channelNames, missingChannels, subscribeKeyboard } from "./membership.js";
import { noteNewUser } from "./new-users.js";
import { otaOnaBoshi, otaOnaUla } from "./ota-ona.js";
import { ulashDavomi, ulashKirish } from "./ota-ona-ulash.js";
import { loadSettings } from "./settings.js";
import { whoIs } from "./who.js";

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
      `👋 <b>${esc(account.full_name)}</b>\n${account.role === TUMAN_ROL ? `🏛 ${TUMAN_LAVOZIM}\n` : ""}\n🔓 Tugma parolsiz kiritadi.\n⏳ U 15 daqiqa ishlaydi, boshqaga yubormang.`,
      { parse_mode: "HTML", reply_markup: siteButton("🚀 Platformaga kirish", `/login?token=${createMagicToken(account)}`) }
    );
    await sendMainMenu(ctx, from.id, "Kerakli bo'limni tanlang 👇");
    return;
  }

  await sendWelcome(ctx, loginButton(ctx));
  await sendMainMenu(ctx, from.id, HELP_HINT);
  await noteNewUser(from.id);
}

/** Rahbar havolasidan kirib, raqamini tasdiqlamoqchi bo'lganlar: raqami ro'yxatda bo'lmasa aytiladi */
const rahbarman = new Set<number>();

export function registerStart(bot: Bot, o: Options): void {
  const start = async (ctx: Context) => {
    const missing = ctx.from!.id === o.adminId ? [] : await missingChannels(ctx, ctx.from!.id);
    if (missing.length > 0) await askToSubscribe(ctx, missing);
    else await sendLogin(ctx, o);
  };

  bot.command("start", async (ctx) => {
    if (!ctx.from) return;
    // Admin yuborgan rahbar havolasi: raqamini tasdiqlaydi. Allaqachon ulangan bo'lsa — odatdagi kirish
    if (ctx.match.trim() === "tuman" && ctx.chat.type === "private" && (await whoIs(ctx.from.id))?.kind !== "tuman") {
      rahbarman.add(ctx.from.id);
      await ctx.reply(`🏛 <b>${TUMAN_LAVOZIM}</b>\n\nKirish uchun pastdagi tugma bilan telefon raqamingizni tasdiqlang 👇`,
        { parse_mode: "HTML", reply_markup: new Keyboard().requestContact(RAQAM_TUGMA).resized().oneTime() });
      return;
    }
    // Maktab eshigidagi yoki sinf guruhidagi umumiy QR: ota-ona farzandini topadi
    if (ctx.chat.type === "private" && /^oo(s_|c_|$)/.test(ctx.match.trim())) {
      const missing = ctx.from.id === o.adminId ? [] : await missingChannels(ctx, ctx.from.id);
      if (missing.length > 0) await askToSubscribe(ctx, missing);
      await ulashKirish(ctx, ctx.match.trim(), missing.length > 0);
      return;
    }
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
    if (!(await ulashDavomi(ctx))) await sendLogin(ctx, o);
  });
  bot.callbackQuery(OLD_BUTTONS, (ctx) =>
    ctx.answerCallbackQuery({ text: "Bu tugma eskirgan. /start yuboring.", show_alert: true }));
  bot.on("message:contact", async (ctx, next) => {
    if (ctx.chat.type !== "private") return;
    if (ctx.from.id === o.adminId) { await next(); return; } // admin panelida rahbar qo'shyapti
    // Faqat odamning o'z raqami: birovning kontaktini yoki uzatilgan xabarni yuborib rol olib bo'lmaydi
    const { contact } = ctx.message;
    const oziniki = contact.user_id === ctx.from.id && !ctx.message.forward_origin;
    const rahbar = oziniki ? await rahbarUla(contact.phone_number, ctx.from.id) : null;
    if (!rahbar) {
      // Ro'yxatdan o'tishda ulashilgan raqam ham shu yerga keladi
      if (oziniki && !rahbarman.delete(ctx.from.id)) {
        const saqlandi = await telegramRaqami(ctx.from.id, contact.phone_number);
        await ctx.reply(saqlandi ? "✅ Telegram raqamingiz saqlandi." : "✅ Raqamingizni oldik. Platformada ro'yxatdan o'tishni davom ettiring.", { reply_markup: { remove_keyboard: true } });
        return;
      }
      await ctx.reply("Bu raqam ro'yxatda yo'q. Maktab bergan ID bilan kirish uchun /start yuboring.", { reply_markup: { remove_keyboard: true } });
      return;
    }
    await sendLogin(ctx, o);
    await sendToChat(o.adminId, `🏛 <b>${esc(rahbar.full_name)}</b> (${telefonMatni(rahbar.telefon)}) raqamini tasdiqladi va platformaga ulandi.\n\n${TUMAN_LAVOZIM}`);
  });
}
