// Bot menyulari va guruh ishlari shu yerda ulanadi. Guruh va kanal xabarlari alohida qayta ishlanadi,
// shaxsiy chatda hech qaysi bo'lim olmagan xabar bot.ts dagi keyingi bo'limlarga o'tadi.
// Tartib muhim: xabar birinchi mos kelgan bo'limda to'xtaydi.
import { Composer, InlineKeyboard, type Bot, type Context } from "grammy";
import { logger } from "../lib/logger.js";
import { esc } from "../lib/tg-shared.js";
import { registerAttendance } from "./attendance.js";
import { getA, registerBroadcast, setA } from "./broadcast.js";
import { registerChannels } from "./channels.js";
import { registerClassMessage, registerClassPicker, registerPendingMessage } from "./class-work.js";
import { registerGameControl } from "./games/control.js";
import { registerGameGroup } from "./games/group.js";
import { registerGameSetup } from "./games/private.js";
import { resetGameSetup } from "./games/state.js";
import { registerGroup } from "./groups.js";
import { eskiGuruhlarga } from "../modules/students/guruh-idlar.js";
import { GUEST_COMMANDS } from "./access.js";
import { B, helpText, MENU_BUTTONS, sendMainMenu, siteButton, WEBSITE_URL } from "./menu.js";
import { registerOtaOna } from "./ota-ona.js";
import { registerUlash } from "./ota-ona-ulash.js";
import { registerPupil } from "./pupil.js";
import { registerRating } from "./rating.js";
import { startScheduler } from "./scheduler.js";
import { registerSchoolToday } from "./school-today.js";
import { getF, setF } from "./state.js";
import { TUMAN_LAVOZIM } from "../modules/tuman/rahbarlar.js";
import { registerShaxsiyKanal } from "./shaxsiy-kanal.js";
import { registerTimetable } from "./timetable.js";
import { registerStaffSummary } from "./staff-summary.js";
import { menuRole, setAdminId, whoIs } from "./who.js";

export function registerTelegramFeatures(bot: Bot, opts: { adminId: number }): void {
  setAdminId(opts.adminId);

  const priv = new Composer<Context>();
  const group = new Composer<Context>();

  // Guruh / kanal update'larini alohida qayta ishlaymiz va bot.ts ga o'tkazmaymiz.
  bot.use(async (ctx, next) => {
    const type = ctx.chat?.type;
    if (type && type !== "private") {
      try {
        await group.middleware()(ctx, async () => {});
      } catch (err) {
        logger.error({ err }, "Guruh handler xatosi");
      }
      return;
    }
    await next();
  });

  bot.use(priv);
  registerBasics(priv);
  registerOtaOna(priv);
  registerUlash(priv);
  registerTimetable(priv);
  registerPupil(priv);
  registerRating(priv);
  registerClassPicker(priv);
  registerAttendance(priv);
  registerClassMessage(priv);
  registerSchoolToday(priv);
  registerStaffSummary(priv);
  registerBroadcast(priv);
  registerChannels(priv);
  registerShaxsiyKanal(priv);
  registerPendingMessage(priv);
  registerGroup(group);
  registerGameControl(priv);
  registerGameSetup(priv);
  registerGameGroup(group);
  startScheduler();
  // Eski guruhlarga o'quvchilar ID ro'yxati (bir marta). Server to'liq ishga tushib, eski nusxasi o'chgach
  setTimeout(() => void eskiGuruhlarga(opts.adminId).catch((err) => logger.error({ err }, "Eski guruhlarga ID yuborishda xato")), 20_000).unref();
  void setBotCommands(bot);
}

/** Guruh va yangi odam uchun buyruqlar, Mini App tugmasi. Rolga mos ro'yxatni access.ts har odamga alohida qo'yadi */
async function setBotCommands(bot: Bot): Promise<void> {
  try {
    await bot.api.setMyCommands(GUEST_COMMANDS, { scope: { type: "all_private_chats" } });
    await bot.api.setMyCommands(
      [
        { command: "jadval", description: "Sinfning bugungi dars jadvali" },
        { command: "reyting", description: "Haftalik reyting" },
        { command: "oyin", description: "🎮 Bilimlar jangi (o'qituvchi boshlaydi)" },
        { command: "natija", description: "O'yindagi joriy hisob" },
        { command: "profil", description: "Mening ligam va reytingim" },
        { command: "liga", description: "Sinf o'yin ligasi" },
        { command: "boglash", description: "Guruhni sinfga ulash (o'qituvchi)" },
        { command: "sozlamalar", description: "Avto-xabarlar sozlamasi (o'qituvchi)" },
        { command: "uzish", description: "Guruhni uzish (o'qituvchi)" },
      ],
      { scope: { type: "all_group_chats" } }
    );
    if (WEBSITE_URL.startsWith("https://")) {
      await bot.api.setChatMenuButton({
        menu_button: { type: "web_app", text: "Platforma", web_app: { url: WEBSITE_URL } },
      });
    }
  } catch (err) {
    logger.warn({ err }, "Bot buyruqlari / menu tugmasini o'rnatib bo'lmadi");
  }
}

function registerBasics(priv: Composer<Context>): void {
  // Istalgan buyruq yuborilsa — kutish holatini bekor qilamiz.
  priv.on("message", async (ctx, next) => {
    const text = ctx.message.text ?? "";
    if (text.startsWith("/") || MENU_BUTTONS.has(text)) {
      if (getF(ctx.from.id).type !== "idle") setF(ctx.from.id, { type: "idle" });
      if (getA(ctx.from.id).step !== "idle") setA(ctx.from.id, { step: "idle" });
      if (text !== B.game && !text.startsWith("/oyin")) resetGameSetup(ctx.from.id);
    }
    await next();
  });

  // /id — Telegram ID va bot sizni kim deb taniydi (ADMIN_ID sozlash uchun qulay)
  priv.command("id", async (ctx) => {
    if (!ctx.from) return;
    const who = await whoIs(ctx.from.id);
    const as =
      !who ? "❌ tizimda topilmadi (akkaunt ulanmagan)"
      : who.kind === "admin" ? "👑 Administrator"
      : who.kind === "tuman" ? `🏛 ${esc(who.full_name)} — ${TUMAN_LAVOZIM}`
      : who.kind === "staff" ? `👨‍🏫 ${esc(who.full_name)} — ${esc(who.role)}`
      : `👨‍🎓 ${esc(who.full_name)} — ${esc(who.class_name)} sinf`;
    await ctx.reply(`🆔 Sizning Telegram ID: <code>${ctx.from.id}</code>\n👤 Bot sizni taniydi: ${as}`, { parse_mode: "HTML" });
  });

  priv.command("menu", async (ctx) => {
    if (!ctx.from) return;
    await sendMainMenu(ctx, ctx.from.id);
  });

  priv.hears(B.help, async (ctx) => {
    if (!ctx.from) return;
    setF(ctx.from.id, { type: "idle" });
    await ctx.reply(helpText(menuRole(await whoIs(ctx.from.id))), {
      parse_mode: "HTML", reply_markup: new InlineKeyboard().text("✍️ Savol yozish", "support_ask"),
    });
  });

  priv.hears(B.app, async (ctx) => {
    await ctx.reply(WEBSITE_URL ? "🌐 Platformani ochish:" : "Sayt manzili hali sozlanmagan.", { reply_markup: siteButton("🌐 Platforma") });
  });
}
