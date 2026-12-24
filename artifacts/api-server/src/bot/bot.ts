import { periodTimesFor } from "../lib/period-times.js";
import { Bot, InlineKeyboard, InputFile } from "grammy";
import { logger } from "../lib/logger.js";
import { telegramClient } from "../lib/telegram-api.js";
import { query, queryOne } from "../lib/db.js";
import { addChannel, initSettings, loadSettings, removeChannel, setWelcomeMessage } from "./settings.js";
import { requireMembership, subscribeKeyboard } from "./membership.js";
import { registerStart } from "./start.js";
import { registerTelegramFeatures } from "./features.js";
import { generateCertificatePNG, todayUzDate } from "../lib/certificate-generator.js";
import { claimJob, uzDateStr, isRealTelegramId, sleep } from "../lib/tg-shared.js";
import { createSessionStore } from "./session-store.js";


const replitDevDomain = process.env["REPLIT_DEV_DOMAIN"]?.trim();
const replitDomain = process.env["REPLIT_DOMAINS"]?.split(",")[0]?.trim();
const isProductionBot = process.env["NODE_ENV"] === "production";
const WEBSITE_URL = isProductionBot
  ? (replitDomain ? `https://${replitDomain}` : process.env["WEBSITE_URL"] ?? "https://talim-platform.replit.app")
  : (replitDevDomain ? `https://${replitDevDomain}` : process.env["WEBSITE_URL"] ?? (replitDomain ? `https://${replitDomain}` : "https://talim-platform.replit.app"));

const ADMIN_ID = Number(process.env["ADMIN_ID"] ?? "0");

type UserState =
  | { type: "idle" }
  | { type: "awaiting_channel" }
  | { type: "awaiting_message" }
  | { type: "awaiting_support" }
  | { type: "awaiting_support_reply"; ticketId: string };

// Sessiya bazaga ham yoziladi — server qayta ishga tushsa ham foydalanuvchi
// qayerda to'xtagan bo'lsa, o'sha yerdan davom etadi.
const userStates = createSessionStore<UserState>("bot_main", { type: "idle" });
void userStates.loadAll();
void initSettings();

interface SupportTicket {
  fromUserId: number;
  fromName: string;
}
const supportTickets = new Map<string, SupportTicket>();

function isAdmin(userId: number): boolean {
  return ADMIN_ID > 0 && userId === ADMIN_ID;
}

function buildWelcomeKeyboard(): InlineKeyboard {
  return new InlineKeyboard().url("🌐 Toshloq tuman platformasi", `${WEBSITE_URL}/login`);
}

function buildAdminMenu(): InlineKeyboard {
  return new InlineKeyboard()
    .text("📋 Kanallar sozlamasi", "admin_channels").row()
    .text("✏️ Xabar matnini tahrirlash", "admin_edit_msg").row()
    .text("👁 Xabarni ko'rish", "admin_preview").row()
    .text("🔙 Yopish", "admin_close");
}

function buildChannelsMenu(): InlineKeyboard {
  const settings = loadSettings();
  const kb = new InlineKeyboard();
  if (settings.channels.length === 0) {
    kb.text("— Kanallar yo'q —", "noop").row();
  } else {
    for (const ch of settings.channels) {
      kb.text(`❌ ${ch.name} (${ch.id})`, `del_channel:${ch.id}`).row();
    }
  }
  kb.text("➕ Kanal qo'shish", "add_channel").row();
  kb.text("🔙 Orqaga", "admin_panel");
  return kb;
}

// ─── Dars vaqtlari ──────────────────────────────────────────────────────────
const DAY_NAMES_UZ: Record<number, string> = {
  0: "Yakshanba", 1: "Dushanba", 2: "Seshanba", 3: "Chorshanba",
  4: "Payshanba", 5: "Juma", 6: "Shanba",
};

// O'zbekiston vaqti bo'yicha bugungi kun (1=Dushanba..6=Shanba, 0=Yakshanba)
function getTodayUzDay(): number {
  const now = new Date();
  const uzTime = new Date(now.getTime() + 5 * 60 * 60 * 1000);
  return uzTime.getUTCDay();
}

function getTodayUzHourMin(): { hour: number; min: number } {
  const now = new Date();
  const uzTime = new Date(now.getTime() + 5 * 60 * 60 * 1000);
  return { hour: uzTime.getUTCHours(), min: uzTime.getUTCMinutes() };
}

// Staff uchun bugungi dars jadvalini matn sifatida olish
async function getTodayScheduleText(staffId: string, dayOverride?: number): Promise<string> {
  const day = dayOverride ?? getTodayUzDay();

  if (day === 0) return "🎉 Bugun *Yakshanba* — dam olish kuni!";

  const entries = await query<{ period: number; subject: string; class_id: string; maktab_id: number | null }>(
    "SELECT period, subject, class_id, maktab_id FROM timetable WHERE teacher_id = $1 AND day_of_week = $2 ORDER BY period",
    [staffId, day]
  );

  if (entries.length === 0) {
    return `📭 *${DAY_NAMES_UZ[day]}* kuni sizga dars belgilanmagan.`;
  }

  const PT = await periodTimesFor(entries[0]!.maktab_id ?? null); // bazadagi dars vaqtlari (platforma bilan bir xil)
  const classIds = [...new Set(entries.map((e) => e.class_id))];
  const placeholders = classIds.map((_, i) => `$${i + 1}`).join(", ");
  const classes = await query<{ id: string; name: string }>(
    `SELECT id, name FROM classes WHERE id IN (${placeholders})`, classIds
  );

  const classMap: Record<string, string> = {};
  for (const c of classes) classMap[c.id] = c.name;

  const lines = entries.map(e => {
    const time = PT[e.period] ?? "";
    const cls = classMap[e.class_id] ?? "—";
    return `${e.period}\\. *${e.subject}* — ${cls}\n    🕐 ${time}`;
  });

  return `📅 *${DAY_NAMES_UZ[day]} — Dars jadvalingiz:*\n\n${lines.join("\n\n")}`;
}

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
    }
  });

  bot.use(requireMembership(isAdmin));
  registerTelegramFeatures(bot, { websiteUrl: WEBSITE_URL, adminId: ADMIN_ID });

  registerStart(bot, { websiteUrl: WEBSITE_URL, adminId: ADMIN_ID }, (id) => userStates.set(id, { type: "idle" }));

  // ─── /jadval ────────────────────────────────────────────────────────────────
  bot.command("jadval", async (ctx) => {
    const userId = ctx.from?.id;
    if (!userId) return;

    const staff = await queryOne<{ id: string; full_name: string; role: string }>(
      "SELECT id, full_name, role FROM staff WHERE telegram_id = $1 AND role IN ('teacher','sinf_rahbari','director','zam_direktor','zavuch')",
      [userId]
    );

    if (!staff) {
      await ctx.reply(
        "❌ Siz o'qituvchi sifatida tizimda topilmadingiz.\n\n" +
        "/start yuborib, saytga ID bilan kiring va Telegramni ulang.",
        { parse_mode: "Markdown" }
      );
      return;
    }

    const s = staff;
    const text = await getTodayScheduleText(s.id);
    const kb = new InlineKeyboard()
      .text("📆 Ertangi jadval", `schedule_tomorrow:${s.id}`)
      .row()
      .url("🌐 To'liq jadval", `${WEBSITE_URL}/dars-jadvali`);

    await ctx.reply(text, { parse_mode: "Markdown", reply_markup: kb });
  });

  // ─── /sertifikat ────────────────────────────────────────────────────────────
  bot.command("sertifikat", async (ctx) => {
    const userId = ctx.from?.id;
    if (!userId) return;

    const waitMsg = await ctx.reply("⏳ Sertifikat tayyorlanmoqda...");

    const staffData = await queryOne<{ full_name: string; role: string; subjects?: string[] | null; maktab_id: number | null }>(
      "SELECT full_name, role, subjects, maktab_id FROM staff WHERE telegram_id = $1",
      [userId]
    );

    let fullName: string | null = null;
    let role: string | null = null;
    let className: string | undefined;
    let subjects: string[] | undefined;
    let maktabId: number | null = null;

    if (staffData) {
      fullName = staffData.full_name;
      role = staffData.role;
      subjects = staffData.subjects ?? [];
      maktabId = staffData.maktab_id;
    } else {
      const userData = await queryOne<{ full_name: string; class_name?: string; maktab_id: number | null }>(
        "SELECT full_name, class_name, maktab_id FROM users WHERE telegram_id = $1",
        [userId]
      );
      if (userData) {
        fullName = userData.full_name;
        role = "student";
        className = userData.class_name;
        maktabId = userData.maktab_id;
      }
    }

    if (!fullName || !role) {
      await ctx.api.deleteMessage(ctx.chat.id, waitMsg.message_id).catch(() => {});
      await ctx.reply(
        "❌ Akkauntingiz topilmadi.\n\n" +
        "/start yuborib, saytga ID bilan kiring va Telegramni ulang."
      );
      return;
    }

    try {
      const date = todayUzDate();
      const row = await queryOne<{ nom: string }>("SELECT nom FROM maktablar WHERE id = $1", [maktabId ?? 3]);
      const school = `Toshloq tumani ${row?.nom ?? "3-maktab"}`;
      const pngBuffer = await generateCertificatePNG({ fullName, role, className, subjects, date, school });
      await ctx.api.deleteMessage(ctx.chat.id, waitMsg.message_id).catch(() => {});
      await ctx.replyWithPhoto(
        new InputFile(pngBuffer, `sertifikat.png`),
        {
          caption:
            `🎓 *${fullName}* — Sertifikat\n\n` +
            `🏫 ${school}\n` +
            `📅 ${date}`,
          parse_mode: "Markdown",
          reply_markup: new InlineKeyboard().url("🌐 Platforma", `${WEBSITE_URL}/certificate`),
        }
      );
    } catch (err) {
      await ctx.api.deleteMessage(ctx.chat.id, waitMsg.message_id).catch(() => {});
      await ctx.reply("❌ Sertifikat yaratishda xatolik. Qayta urinib ko'ring.");
      logger.error({ err }, "Sertifikat yaratishda xatolik");
    }
  });

  // ─── Callback: schedule_tomorrow:staffId ────────────────────────────────────
  bot.callbackQuery(/^schedule_tomorrow:(.+)$/, async (ctx) => {
    const staffId = ctx.match[1];
    if (!staffId) { await ctx.answerCallbackQuery(); return; }

    const today = getTodayUzDay();
    let tomorrow = today + 1;
    if (tomorrow > 6) tomorrow = 1;

    const text = await getTodayScheduleText(staffId, tomorrow);
    await ctx.answerCallbackQuery();
    await ctx.reply(text, { parse_mode: "Markdown" });
  });

  // ─── /yordam ────────────────────────────────────────────────────────────────
  bot.command("yordam", async (ctx) => {
    const userId = ctx.from?.id;
    if (!userId) return;
    userStates.set(userId, { type: "awaiting_support" });
    await ctx.reply(
      "📩 *Qo'llab-quvvatlash*\n\nSavolingiz yoki muammongizni yozing — admin imkon qadar javob beradi.",
      { parse_mode: "Markdown", reply_markup: new InlineKeyboard().text("❌ Bekor qilish", "support_cancel") }
    );
  });

  bot.callbackQuery("support_cancel", async (ctx) => {
    const userId = ctx.from.id;
    userStates.set(userId, { type: "idle" });
    await ctx.answerCallbackQuery();
    await ctx.editMessageText("❌ Bekor qilindi.");
  });

  bot.callbackQuery(/^reply_support:(.+)$/, async (ctx) => {
    if (!isAdmin(ctx.from.id)) { await ctx.answerCallbackQuery("⛔ Ruxsat yo'q"); return; }
    const ticketId = ctx.match[1];
    if (!ticketId || !supportTickets.has(ticketId)) {
      await ctx.answerCallbackQuery("❌ Murojaat topilmadi");
      return;
    }
    userStates.set(ctx.from.id, { type: "awaiting_support_reply", ticketId });
    await ctx.answerCallbackQuery();
    await ctx.reply(
      "✏️ Javobingizni yozing:",
      { reply_markup: new InlineKeyboard().text("❌ Bekor qilish", "support_cancel") }
    );
  });

  // ─── /admin ────────────────────────────────────────────────────────────────
  bot.command("admin", async (ctx) => {
    const userId = ctx.from?.id;
    if (!userId || !isAdmin(userId)) {
      await ctx.reply("⛔ Ruxsat yo'q.");
      return;
    }
    userStates.set(userId, { type: "idle" });
    await ctx.reply("⚙️ *Admin panel*\n\nNimani sozlamoqchisiz?", {
      parse_mode: "Markdown",
      reply_markup: buildAdminMenu(),
    });
  });

  // ─── Admin callbacks ────────────────────────────────────────────────────────
  bot.callbackQuery("admin_panel", async (ctx) => {
    if (!isAdmin(ctx.from.id)) { await ctx.answerCallbackQuery("⛔ Ruxsat yo'q"); return; }
    userStates.set(ctx.from.id, { type: "idle" });
    await ctx.answerCallbackQuery();
    await ctx.editMessageText("⚙️ *Admin panel*\n\nNimani sozlamoqchisiz?", {
      parse_mode: "Markdown",
      reply_markup: buildAdminMenu(),
    });
  });

  bot.callbackQuery("admin_channels", async (ctx) => {
    if (!isAdmin(ctx.from.id)) { await ctx.answerCallbackQuery("⛔ Ruxsat yo'q"); return; }
    await ctx.answerCallbackQuery();
    const settings = loadSettings();
    const count = settings.channels.length;
    await ctx.editMessageText(
      `📋 *Majburiy kanallar* (${count} ta)\n\nO'chirish uchun kanal nomini bosing:`,
      { parse_mode: "Markdown", reply_markup: buildChannelsMenu() }
    );
  });

  bot.callbackQuery("add_channel", async (ctx) => {
    if (!isAdmin(ctx.from.id)) { await ctx.answerCallbackQuery("⛔ Ruxsat yo'q"); return; }
    userStates.set(ctx.from.id, { type: "awaiting_channel" });
    await ctx.answerCallbackQuery();
    await ctx.editMessageText(
      "➕ *Kanal qo'shish*\n\nKanal username yoki ID sini yuboring:\n\n" +
      "Misol: `@MyChannel` yoki `-1001234567890`\n\n" +
      "Bot shu kanalda admin bo'lishi kerak!",
      { parse_mode: "Markdown", reply_markup: new InlineKeyboard().text("❌ Bekor qilish", "admin_channels") }
    );
  });

  bot.callbackQuery(/^del_channel:(.+)$/, async (ctx) => {
    if (!isAdmin(ctx.from.id)) { await ctx.answerCallbackQuery("⛔ Ruxsat yo'q"); return; }
    const channelId = ctx.match[1];
    if (!channelId) { await ctx.answerCallbackQuery(); return; }
    removeChannel(channelId);
    await ctx.answerCallbackQuery(`✅ ${channelId} o'chirildi`);
    const settings = loadSettings();
    const count = settings.channels.length;
    await ctx.editMessageText(
      `📋 *Majburiy kanallar* (${count} ta)\n\nO'chirish uchun kanal nomini bosing:`,
      { parse_mode: "Markdown", reply_markup: buildChannelsMenu() }
    );
  });

  bot.callbackQuery("admin_edit_msg", async (ctx) => {
    if (!isAdmin(ctx.from.id)) { await ctx.answerCallbackQuery("⛔ Ruxsat yo'q"); return; }
    const settings = loadSettings();
    userStates.set(ctx.from.id, { type: "awaiting_message" });
    await ctx.answerCallbackQuery();
    await ctx.editMessageText(
      "✏️ *Xabar matnini tahrirlash*\n\n" +
      "Hozirgi matn:\n```\n" + settings.welcomeMessage + "\n```\n\n" +
      "Yangi xabar matnini yuboring.\n" +
      "_Eslatma: `*qalin*`, `_kursiv_` yozishingiz mumkin._\n\n" +
      "⚠️ *Platformaga kirish* tugmasi doim qo'shiladi.",
      { parse_mode: "Markdown", reply_markup: new InlineKeyboard().text("❌ Bekor qilish", "admin_panel") }
    );
  });

  bot.callbackQuery("admin_preview", async (ctx) => {
    if (!isAdmin(ctx.from.id)) { await ctx.answerCallbackQuery("⛔ Ruxsat yo'q"); return; }
    await ctx.answerCallbackQuery();
    const settings = loadSettings();
    await ctx.reply(settings.welcomeMessage, {
      parse_mode: "Markdown",
      reply_markup: buildWelcomeKeyboard(),
    });
  });

  bot.callbackQuery("admin_close", async (ctx) => {
    await ctx.answerCallbackQuery();
    await ctx.deleteMessage().catch(() => null);
  });

  bot.callbackQuery("noop", async (ctx) => {
    await ctx.answerCallbackQuery();
  });

  // ─── Admin: hamma foydalanuvchi + guruhlarga "majburiy obuna" xabari ─────────
  bot.command(["majburiy_yubor", "eslatma"], async (ctx) => {
    if (!isAdmin(ctx.from?.id ?? 0)) { await ctx.reply("⛔ Faqat admin uchun."); return; }
    const chans = loadSettings().channels;
    if (chans.length === 0) {
      await ctx.reply("❌ Majburiy kanal yo'q. Avval /kanal bilan kanal/guruh ulang, so'ng qayta urinib ko'ring.");
      return;
    }
    const names = chans.map((c) => `• ${c.name}`).join("\n");
    const text =
      "📢 <b>Diqqat!</b>\n\n" +
      "Toshloq tuman platformasidan foydalanish uchun quyidagi kanal(lar)ga a'zo bo'lishingiz <b>shart</b> 👇\n\n" +
      names;
    const kb = subscribeKeyboard(chans.map((c) => c.id));

    const [usersR, staffR, groupsR] = await Promise.all([
      query<{ telegram_id: number }>("SELECT DISTINCT telegram_id FROM users WHERE telegram_id IS NOT NULL").catch(() => [] as { telegram_id: number }[]),
      query<{ telegram_id: number }>("SELECT DISTINCT telegram_id FROM staff WHERE telegram_id IS NOT NULL").catch(() => [] as { telegram_id: number }[]),
      query<{ chat_id: number }>("SELECT chat_id FROM tg_chats").catch(() => [] as { chat_id: number }[]),
    ]);
    const ids = new Set<number>();
    for (const r of [...usersR, ...staffR]) if (isRealTelegramId(r.telegram_id)) ids.add(Number(r.telegram_id));

    await ctx.reply(`⏳ Yuborilmoqda... (${ids.size} foydalanuvchi, ${groupsR.length} guruh). Biroz kuting.`);
    let ok = 0, fail = 0;
    for (const id of ids) {
      try {
        await bot.api.sendMessage(id, text, { parse_mode: "HTML", reply_markup: kb, link_preview_options: { is_disabled: true } });
        ok++;
      } catch { fail++; }
      await sleep(45);
    }
    for (const g of groupsR) {
      try {
        await bot.api.sendMessage(g.chat_id, text, { parse_mode: "HTML", reply_markup: kb, link_preview_options: { is_disabled: true } });
        ok++;
      } catch { fail++; }
      await sleep(45);
    }
    await ctx.reply(`✅ Tayyor!\n\n📤 Yuborildi: <b>${ok}</b>\n❌ Yuborilmadi (bloklagan yoki chiqib ketgan): <b>${fail}</b>`, { parse_mode: "HTML" });
  });

  // ─── Message handler ─────────────────────────────────────────────────────────
  bot.on("message:text", async (ctx) => {
    const userId = ctx.from.id;
    const state = userStates.get(userId) ?? { type: "idle" };

    // ── Admin: kanal qo'shish ──────────────────────────────────────────────
    if (state.type === "awaiting_channel" && isAdmin(userId)) {
      const input = ctx.message.text.trim();
      const channelId = input.startsWith("@") || input.startsWith("-") ? input : `@${input}`;

      try {
        const chat = await bot.api.getChat(channelId);
        const name: string =
          ("title" in chat && chat.title)
            ? chat.title
            : ("username" in chat && chat.username)
              ? chat.username
              : channelId;

        const added = addChannel({ id: channelId, name });
        userStates.set(userId, { type: "idle" });

        if (added) {
          await ctx.reply(
            `✅ Kanal qo'shildi: *${name}* (${channelId})`,
            {
              parse_mode: "Markdown",
              reply_markup: new InlineKeyboard()
                .text("📋 Kanallar ro'yxati", "admin_channels").row()
                .text("⚙️ Admin panel", "admin_panel"),
            }
          );
        } else {
          await ctx.reply(`⚠️ Bu kanal allaqachon mavjud: ${channelId}`, {
            reply_markup: new InlineKeyboard().text("📋 Kanallar ro'yxati", "admin_channels"),
          });
        }
      } catch {
        await ctx.reply(
          "❌ Kanal topilmadi yoki bot kanalda admin emas.\n\nBotni kanalga admin qilib qo'ying va qayta urinib ko'ring.",
          {
            reply_markup: new InlineKeyboard()
              .text("🔄 Qayta urinish", "add_channel").row()
              .text("❌ Bekor qilish", "admin_channels"),
          }
        );
      }
      return;
    }

    // ── Admin: xabar tahrirlash ────────────────────────────────────────────
    if (state.type === "awaiting_message" && isAdmin(userId)) {
      const newMessage = ctx.message.text.trim();
      setWelcomeMessage(newMessage);
      userStates.set(userId, { type: "idle" });

      await ctx.reply(
        "✅ *Xabar matni yangilandi!*\n\nPreview:",
        { parse_mode: "Markdown" }
      );
      await ctx.reply(newMessage, {
        parse_mode: "Markdown",
        reply_markup: buildWelcomeKeyboard(),
      });
      await ctx.reply("Endi barcha foydalanuvchilarga shu matn ko'rsatiladi.", {
        reply_markup: new InlineKeyboard().text("⚙️ Admin panel", "admin_panel"),
      });
      return;
    }

    // ── Qo'llab-quvvatlash xabari ─────────────────────────────────────────
    if (state.type === "awaiting_support") {
      const text = ctx.message.text.trim();
      const fromName = ctx.from.first_name + (ctx.from.last_name ? " " + ctx.from.last_name : "");
      const ticketId = `${userId}_${Date.now()}`;
      supportTickets.set(ticketId, { fromUserId: userId, fromName });
      userStates.set(userId, { type: "idle" });

      await ctx.reply("✅ Xabaringiz adminga yuborildi. Tez orada javob beriladi!", { reply_markup: { remove_keyboard: true } });

      if (ADMIN_ID > 0) {
        const kb = new InlineKeyboard().text("💬 Javob berish", `reply_support:${ticketId}`);
        await bot.api.sendMessage(
          ADMIN_ID,
          `📩 *Yangi murojaat (bot)*\n\n👤 *${fromName}* (ID: \`${userId}\`)\n\n💬 *Xabar:*\n${text}`,
          { parse_mode: "Markdown", reply_markup: kb }
        );
      }
      return;
    }

    // ── Admin: support javob yozish ───────────────────────────────────────
    if (state.type === "awaiting_support_reply" && isAdmin(userId)) {
      const reply = ctx.message.text.trim();
      const ticket = supportTickets.get(state.ticketId);
      userStates.set(userId, { type: "idle" });

      if (ticket) {
        supportTickets.delete(state.ticketId);
        await bot.api.sendMessage(
          ticket.fromUserId,
          `📬 *Admin javobi:*\n\n${reply}`,
          { parse_mode: "Markdown" }
        );
        await ctx.reply(`✅ Javob *${ticket.fromName}* ga yuborildi!`, { parse_mode: "Markdown" });
      } else {
        await ctx.reply("❌ Murojaat topilmadi yoki muddati o'tgan.");
      }
      return;
    }

    await ctx.reply("Boshlash uchun /start yuboring.");
  });

  bot.catch((err) => {
    logger.error({ err: err.error }, "Bot xatoligi");
  });

  // ─── Kundalik ertalab 7:00 (O'zbekiston UTC+5) jadval xabari ────────────────
  setInterval(async () => {
    try {
      const { hour, min } = getTodayUzHourMin();
      const day = getTodayUzDay();
      if (hour === 7 && min < 15 && day >= 1 && day <= 6) {
        if (!(await claimJob(`teacher-morning:${uzDateStr()}`))) return;
        logger.info({ day }, "Kundalik jadval xabarlari yuborilmoqda...");

        const teachers = await query<{ id: string; full_name: string; telegram_id: number; role: string }>(
          "SELECT id, full_name, telegram_id, role FROM staff WHERE telegram_id IS NOT NULL AND role IN ('teacher','sinf_rahbari','director','zam_direktor','zavuch')"
        );

        for (const t of teachers) {
          if (!t.telegram_id) continue;
          try {
            const text = await getTodayScheduleText(t.id);
            const greeting = `☀️ *Xayrli tong, ${t.full_name.split(" ")[1] ?? t.full_name}!*\n\n`;
            const kb = new InlineKeyboard()
              .text("📆 Ertangi jadval", `schedule_tomorrow:${t.id}`)
              .row()
              .url("🌐 Platforma", `${WEBSITE_URL}/dars-jadvali`);
            await bot.api.sendMessage(t.telegram_id, greeting + text, {
              parse_mode: "Markdown",
              reply_markup: kb,
            });
          } catch {
            // Xabar yubormasa — davom etaveradi
          }
        }
        logger.info("Kundalik jadval xabarlari yuborildi ✅");
      }
    } catch (err) {
      logger.error({ err }, "Kundalik xabar yuborishda xatolik");
    }
  }, 60 * 1000);

  return bot;
}
