// ═══════════════════════════════════════════════════════════════════════════
//  TELEGRAM FUNKSIYALARI — o'quvchi / o'qituvchi / rahbar menyulari,
//  sinf guruhlari va maktab kanali bilan ishlash, avtomatik postlar.
//
//  bot.ts ichida `registerTelegramFeatures(bot, ...)` eng boshida chaqiriladi:
//   • guruh/kanal update'lari shu yerda to'liq ushlanadi (bot.ts dagi
//     "Boshlash uchun /start yuboring" javobi guruhlarga tushmaydi);
//   • shaxsiy chatdagi yangi tugma/buyruqlar shu yerda, qolganlari
//     bot.ts dagi eski handlerlarga o'tadi (next()).
// ═══════════════════════════════════════════════════════════════════════════

import { Bot, Composer, Context, InlineKeyboard, Keyboard } from "grammy";
import { query, queryOne } from "../lib/db.js";
import { periodTimesFor } from "../lib/period-times.js";
import { logger } from "../lib/logger.js";
import { notifyUser, attendanceNotificationText } from "../lib/notify.js";
import {
  esc, sleep, isRealTelegramId,
  uzDay, uzHourMin, uzDateStr, DAY_NAMES_UZ, nextSchoolDay,
  getLinkedChat, getChatsByPurpose, getClassChats, linkChat, unlinkChat, updateChatSettings,
  sendToChat, claimJob,
  type ChatPurpose, type LinkedChat,
} from "../lib/tg-shared.js";
import { createSessionStore } from "./session-store.js";
import { addChannel, removeChannel, loadSettings } from "./settings.js";
import { faceidGroupSummary, faceidDepartureSummary, faceidUnexcusedNotify, faceidArrivedCount, faceidArchiveToTelegram, faceidChronicNotify, checkHourLimits } from "../modules/faceid/jobs.js";
import { ANNOUNCEMENT_AUDIENCE, ANNOUNCEMENT_MANAGERS } from "../modules/announcements/audience.js";
import { purgeExpiredSchools } from "../modules/admin/archive.js";
import { showChatsGrouped } from "./chats-list.js";
import { registerGames, resetGameSetup } from "./games.js";
import {
  canUseClass, classesFor, classesOfSchool, isManagement, isStaffLike, sameSchool, setAdminId,
  staffLogin, staffName, studentsOfClass, whoIs, type ClassRef, type StaffWho, type Who,
} from "./who.js";

// Kanal "maktab kanali" sifatida ulanganda — uni MAJBURIY a'zolik ro'yxatiga ham
// qo'shadi (o'quvchilar a'zo bo'lishi shart bo'ladi). Qo'shilish havolasini ham
// hisoblaydi: ochiq kanal → t.me/username; yopiq → invite link (bot admin bo'lgani uchun oladi).
async function makeChannelMandatory(api: any, chatId: number, title: string, who: Who): Promise<void> {
  let link: string | undefined;
  try {
    const chat = await api.getChat(chatId);
    if (chat?.username) link = `https://t.me/${chat.username}`;
  } catch { /* jim */ }
  if (!link) {
    try {
      const inv = await api.exportChatInviteLink(chatId); // bot admin bo'lsa oladi
      if (inv) link = inv;
    } catch { /* havolasiz davom etamiz */ }
  }
  // id = raqamli chat id (getChatMember ham, uzish ham shu bilan ishlaydi)
  addChannel({ id: String(chatId), name: title, link, maktabId: who.maktab_id ?? undefined });
}

// ─── Sozlamalar ──────────────────────────────────────────────────────────────

const TAKEN_TEXT = "⛔ Bu kanal yoki guruh boshqa maktabga ulangan. Avval o'sha maktab uni uzsin.";
async function takenByOtherSchool(who: Who, chatId: number): Promise<boolean> {
  const linked = await getLinkedChat(chatId);
  return !!linked && !sameSchool(who, linked.maktab_id);
}

let WEBSITE_URL = "";
let ADMIN_ID = 0;

// Menyu tugmalari (reply keyboard)
const B = {
  lessons: "📅 Darslarim",
  grades: "📊 Baholarim",
  att: "📋 Davomatim",
  rating: "🏆 Reyting",
  news: "📢 E'lonlar",
  help: "❓ Yordam",
  app: "📱 Platforma",
  tSchedule: "📅 Jadvalim",
  tAttendance: "✅ Davomat qilish",
  tMessage: "✉️ Sinfga xabar",
  tClass: "👥 Sinfim",
  mToday: "📊 Maktab bugun",
  mPost: "📣 E'lon yuborish",
  mChats: "🔗 Guruh va kanallar",
  game: "🎮 Sinf o'yini",
  gameProfile: "🎮 O'yin profilim",
} as const;
export const MENU_BUTTONS = new Set<string>(Object.values(B));

// ─── Shaxsiy chat holati (bazada saqlanadi) ──────────────────────────────────

type FState =
  | { type: "idle" }
  | {
      type: "att";
      classId: string;
      className: string;
      date: string;
      logins: string[];
      names: string[];
      marks: Record<string, "a" | "l" | "e">;
      messageId?: number;
    }
  | { type: "cmsg"; classId: string; className: string }
  | { type: "cmsg_confirm"; classId: string; className: string; messageId: number }
  | { type: "cpost" }
  | { type: "cpost_confirm"; messageId: number };

const fstates = createSessionStore<FState>("bot_features", { type: "idle" });
void fstates.loadAll();

function getF(userId: number): FState {
  return fstates.get(userId) ?? { type: "idle" };
}
function setF(userId: number, s: FState): void {
  fstates.set(userId, s);
}

// ─── Ma'lumot so'rovlari ─────────────────────────────────────────────────────

async function classTimetableText(classId: string, className: string, day: number): Promise<string> {
  if (day === 0) return `🎉 Bugun <b>Yakshanba</b> — dam olish kuni!`;
  const rows = await query<{ period: number; subject: string; teacher: string | null; maktab_id: number | null }>(
    `SELECT t.period, t.subject, t.maktab_id, s.full_name AS teacher
       FROM timetable t LEFT JOIN staff s ON s.id = t.teacher_id
      WHERE t.class_id = $1 AND t.day_of_week = $2
      ORDER BY t.period`,
    [classId, day]
  );
  if (rows.length === 0) return `📭 <b>${esc(className)}</b> — ${DAY_NAMES_UZ[day]} kuni dars jadvali kiritilmagan.`;
  const pt = await periodTimesFor(rows[0]!.maktab_id ?? null);
  const lines = rows.map(
    (r) =>
      `<b>${r.period}.</b> ${esc(r.subject)}  <i>${pt[r.period] ?? ""}</i>` +
      (r.teacher ? `\n     👤 ${esc(r.teacher)}` : "")
  );
  return `📅 <b>${esc(className)} — ${DAY_NAMES_UZ[day]}</b>\n\n${lines.join("\n")}`;
}

async function teacherTimetableText(staffId: string, day: number): Promise<string> {
  if (day === 0) return `🎉 Bugun <b>Yakshanba</b> — dam olish kuni!`;
  const rows = await query<{ period: number; subject: string; class_name: string | null; maktab_id: number | null }>(
    `SELECT t.period, t.subject, t.maktab_id, c.name AS class_name
       FROM timetable t LEFT JOIN classes c ON c.id = t.class_id
      WHERE t.teacher_id = $1 AND t.day_of_week = $2
      ORDER BY t.period`,
    [staffId, day]
  );
  if (rows.length === 0) return `📭 <b>${DAY_NAMES_UZ[day]}</b> kuni sizga dars belgilanmagan.`;
  const pt = await periodTimesFor(rows[0]!.maktab_id ?? null);
  const lines = rows.map(
    (r) => `<b>${r.period}.</b> ${esc(r.subject)} — <b>${esc(r.class_name ?? "—")}</b>  <i>${pt[r.period] ?? ""}</i>`
  );
  return `📅 <b>${DAY_NAMES_UZ[day]} — dars jadvalingiz</b>\n\n${lines.join("\n")}`;
}

interface TopRow {
  student_login: string;
  student_name: string;
  class_name: string;
  points: number;
  avg: string;
  cnt: number;
}

// Haftalik ball: 5 → 3 ball, 4 → 2, 3 → 1 (oxirgi 7 kun)
async function weeklyTop(maktabId: number | null, className: string | null, limit: number): Promise<TopRow[]> {
  return query<TopRow>(
    `SELECT g.student_login,
            MAX(u.full_name)  AS student_name,
            MAX(u.class_name) AS class_name,
            SUM(CASE WHEN g.grade = 5 THEN 3 WHEN g.grade = 4 THEN 2 WHEN g.grade = 3 THEN 1 ELSE 0 END)::int AS points,
            ROUND(AVG(g.grade)::numeric, 2)::text AS avg,
            COUNT(*)::int AS cnt
       FROM grades g JOIN users u ON u.login = g.student_login
      WHERE g.created_at >= NOW() - INTERVAL '7 days'
        AND ($1::int IS NULL OR u.maktab_id = $1) AND ($2::text IS NULL OR u.class_name = $2)
      GROUP BY g.student_login
      ORDER BY points DESC, AVG(g.grade) DESC
      LIMIT $3`,
    [maktabId, className, limit]
  );
}

/** Maktab tugmalari (bosh admin uchun): bitta ro'yxatga hamma maktab sinflari sig'maydi */
async function schoolsKeyboard(prefix: string): Promise<InlineKeyboard> {
  const kb = new InlineKeyboard();
  const schools = await query<{ id: number; nom: string }>("SELECT id, nom FROM maktablar WHERE deleted_at IS NULL ORDER BY id");
  schools.forEach((s, i) => { kb.text(`🏫 ${s.nom || `${s.id}-maktab`}`, `${prefix}:${s.id}`); if (i % 2 === 1) kb.row(); });
  return kb;
}

const MEDALS = ["🥇", "🥈", "🥉"];
function rankIcon(i: number): string {
  return MEDALS[i] ?? `${i + 1}.`;
}

function topListText(rows: TopRow[], withClass: boolean): string {
  return rows
    .map(
      (r, i) =>
        `${rankIcon(i)} ${esc(r.student_name)}${withClass ? ` <i>(${esc(r.class_name)})</i>` : ""} — <b>${r.points}</b> ball · ⭐${r.avg}`
    )
    .join("\n");
}

function shortName(full: string): string {
  const parts = full.trim().split(/\s+/);
  const s = parts.slice(0, 2).join(" ");
  return s.length > 22 ? s.slice(0, 21) + "…" : s;
}

// ─── Menyular ────────────────────────────────────────────────────────────────

function appButton(kb: Keyboard): Keyboard {
  if (WEBSITE_URL.startsWith("https://")) return kb.webApp(B.app, WEBSITE_URL);
  return kb.text(B.app);
}

function menuFor(who: Who): Keyboard {
  const kb = new Keyboard();
  if (who.kind === "student") {
    kb.text(B.lessons).text(B.grades).row()
      .text(B.att).text(B.rating).row()
      .text(B.news).text(B.gameProfile).row()
      .text(B.help);
  } else if (isManagement(who)) {
    kb.text(B.mToday).text(B.tAttendance).row()
      .text(B.mPost).text(B.tMessage).row()
      .text(B.game).text(B.mChats).row()
      .text(B.tSchedule).text(B.news).row()
      .text(B.help);
  } else {
    kb.text(B.tSchedule).text(B.tAttendance).row()
      .text(B.tMessage).text(B.tClass).row()
      .text(B.game).text(B.news).row()
      .text(B.help);
  }
  return appButton(kb).resized().persistent();
}

/** Asosiy menyuni ko'rsatish — bot.ts dan ham chaqiriladi (akkaunt ulangandan keyin). */
export async function sendMainMenu(ctx: Context, tgId: number): Promise<void> {
  const who = await whoIs(tgId);
  if (!who) {
    await ctx.reply("Menyudan foydalanish uchun avval akkauntingizni ulang: /start");
    return;
  }
  const title =
    who.kind === "student"
      ? `👨‍🎓 <b>${esc(who.full_name)}</b> · ${esc(who.class_name)} sinf`
      : `👨‍🏫 <b>${esc(staffName(who))}</b>`;
  await ctx.reply(`${title}\n\nQuyidagi menyudan kerakli bo'limni tanlang 👇`, {
    parse_mode: "HTML",
    reply_markup: menuFor(who),
  });
}

function helpText(who: Who | null): string {
  const common =
    `\n\n<b>Umumiy buyruqlar</b>\n` +
    `/menu — asosiy menyu\n/sertifikat — sertifikat olish\n/yordam — adminga savol yozish`;
  if (!who) return "Avval /start orqali akkauntingizni ulang." + common;
  if (who.kind === "student") {
    return (
      `❓ <b>O'quvchi uchun qo'llanma</b>\n\n` +
      `${B.lessons} — bugungi va ertangi darslar\n` +
      `${B.grades} — oxirgi baholar va fanlar bo'yicha o'rtacha\n` +
      `${B.att} — shu oydagi davomatingiz\n` +
      `${B.rating} — sinfdagi haftalik o'rningiz\n` +
      `${B.news} — maktab e'lonlari\n` +
      `${B.app} — to'liq platforma (Telegram ichida ochiladi)\n\n` +
      `🎮 "Bilimlar jangi" — sinf guruhidagi jonli bellashuv. Tez va to'g'ri javob bering: reyting to'playsiz, ligangiz ko'tariladi (Bronza → Afsona), g'oliblar tanga oladi.\n` +
      `${B.gameProfile} — ligangiz, reytingingiz va statistikangiz (/profil), sinf ligasi — /liga\n` +
      `🔔 Baho qo'yilsa yoki darsga kelmagan deb belgilansangiz, bot darhol xabar beradi.` +
      common
    );
  }
  return (
    `❓ <b>O'qituvchi uchun qo'llanma</b>\n\n` +
    `${B.tAttendance} — sinf davomatini 1 daqiqada belgilash (o'quvchilarga avtomatik xabar boradi)\n` +
    `${B.tMessage} — uy vazifasi, rasm, fayl yoki ovozli xabarni sinf guruhiga va har bir o'quvchiga yuborish\n` +
    `${B.tClass} — o'quvchilar ro'yxati, o'rtacha baho, qoldirilgan darslar\n` +
    `${B.tSchedule} — bugungi/ertangi darslaringiz (har kuni 7:00 da o'zi keladi)\n` +
    `${B.game} — "Bilimlar jangi": sinf guruhida jonli bellashuv. Savollarni bot o'zi tuzadi (Tez hisob) yoki o'zingiz yozasiz. G'oliblarga tanga 🪙\n\n` +
    `<b>Sinf guruhini ulash</b>\n` +
    `1. Botni sinf guruhiga qo'shing\n` +
    `2. Bot o'zi "qaysi sinf?" deb so'raydi — sinfni bosing (yoki <code>/boglash 7-A</code> yozing)\n` +
    `Shundan keyin guruhga har kuni ertalab dars jadvali, tug'ilgan kun tabriklari va haftalik reyting chiqadi.\n` +
    `Guruhdagi buyruqlar: /jadval, /reyting, /oyin, /natija, /sozlamalar, /uzish` +
    (isManagement(who)
      ? `\n\n<b>Maktab kanali</b>\nBotni kanalga admin qiling — bot sizga "ulash" tugmasini yuboradi. Yoki: <code>/kanal @kanal_nomi</code>`
      : "") +
    common
  );
}

// ─── Davomat klaviaturasi ────────────────────────────────────────────────────

const MARK_ICON: Record<string, string> = { p: "✅", a: "❌", l: "⏰", e: "📝" };
const MARK_STATUS: Record<string, string> = { p: "present", a: "absent", l: "late", e: "excused" };

function attText(s: Extract<FState, { type: "att" }>): string {
  const total = s.logins.length;
  const marks = Object.values(s.marks);
  const absent = marks.filter((m) => m === "a").length;
  const late = marks.filter((m) => m === "l").length;
  const excused = marks.filter((m) => m === "e").length;
  return (
    `✅ <b>${esc(s.className)} — davomat</b> (${s.date})\n\n` +
    `Ismni bosib holatni almashtiring:\n✅ keldi → ❌ kelmadi → ⏰ kechikdi → 📝 sababli\n\n` +
    `👥 Jami: <b>${total}</b> · ✅ ${total - absent - late - excused} · ❌ ${absent} · ⏰ ${late} · 📝 ${excused}`
  );
}

function attKeyboard(s: Extract<FState, { type: "att" }>): InlineKeyboard {
  const kb = new InlineKeyboard();
  s.names.forEach((name, i) => {
    const m = s.marks[String(i)] ?? "p";
    kb.text(`${MARK_ICON[m]} ${shortName(name)}`, `f:at:${i}`);
    if (i % 2 === 1) kb.row();
  });
  if (s.names.length % 2 === 1) kb.row();
  kb.text("♻️ Hammasi keldi", "f:atall").text("💾 Saqlash", "f:atsave").row();
  kb.text("❌ Bekor qilish", "f:cancel");
  return kb;
}

// ─── Ro'yxatdan o'tish ───────────────────────────────────────────────────────

export function registerTelegramFeatures(bot: Bot, opts: { websiteUrl: string; adminId: number }): void {
  WEBSITE_URL = opts.websiteUrl.replace(/\/$/, "");
  ADMIN_ID = opts.adminId;
  setAdminId(ADMIN_ID);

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
  registerPrivate(priv);
  registerGroup(group);
  registerGames(priv, group, {
    whoIs: (id) => whoIs(id),
    groupAuth: (ctx) => groupAuth(ctx),
    canUseClass: (w, classId) => canUseClass(w as Who, classId),
    isManagement: (w) => isManagement(w as Who | null),
    menuButtons: MENU_BUTTONS,
    gameButton: B.game,
    profileButton: B.gameProfile,
  });
  startScheduler();

  // Buyruqlar ro'yxati va Mini App tugmasi (xato bo'lsa — jim)
  void (async () => {
    try {
      await bot.api.setMyCommands(
        [
          { command: "start", description: "Boshlash / platformaga kirish" },
          { command: "menu", description: "Asosiy menyu" },
          { command: "jadval", description: "Bugungi dars jadvali" },
          { command: "baholar", description: "Baholarim" },
          { command: "davomat", description: "Davomat" },
          { command: "reyting", description: "Haftalik reyting" },
          { command: "oyin", description: "Bilimlar jangi — sinf o'yini (o'qituvchi)" },
          { command: "profil", description: "O'yin profilim: liga va reyting" },
          { command: "liga", description: "Sinf o'yin ligasi" },
          { command: "sertifikat", description: "Sertifikat olish" },
          { command: "yordam", description: "Adminga savol yozish" },
        ],
        { scope: { type: "all_private_chats" } }
      );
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
  })();
}

// ═══════════════════════════════════════════════════════════════════════════
//  SHAXSIY CHAT
// ═══════════════════════════════════════════════════════════════════════════

function registerPrivate(priv: Composer<Context>): void {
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
      : who.kind === "admin" ? "👑 Administrator (ADMIN_ID)"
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
    const who = await whoIs(ctx.from.id);
    await ctx.reply(helpText(who), { parse_mode: "HTML" });
  });

  priv.hears(B.app, async (ctx) => {
    await ctx.reply("🌐 Platformani ochish:", {
      reply_markup: new InlineKeyboard().url("🌐 Platforma", WEBSITE_URL || "https://t.me"),
    });
  });

  // ── O'quvchi: darslar ──────────────────────────────────────────────────────
  const lessons = async (ctx: Context, day?: number) => {
    if (!ctx.from) return;
    const who = await whoIs(ctx.from.id);
    if (!who) { await ctx.reply("Avval /start orqali akkauntingizni ulang."); return; }
    if (who.kind !== "student") { await showTeacherSchedule(ctx, who, day); return; }
    if (!who.class_id) { await ctx.reply("Sinfingiz tizimda topilmadi. Sinf rahbaringizga murojaat qiling."); return; }
    const d = day ?? uzDay();
    const text = await classTimetableText(who.class_id, who.class_name, d);
    await ctx.reply(text, {
      parse_mode: "HTML",
      reply_markup: new InlineKeyboard().text(`➡️ ${DAY_NAMES_UZ[nextSchoolDay(d)]}`, `f:les:${nextSchoolDay(d)}`),
    });
  };
  priv.hears([B.lessons, B.tSchedule], (ctx) => lessons(ctx));
  priv.command("jadval", (ctx) => lessons(ctx));
  // Ilgarigi ertalabki xabarlardagi "Ertangi jadval" tugmasi
  priv.callbackQuery(/^schedule_tomorrow:/, async (ctx) => {
    await ctx.answerCallbackQuery();
    await lessons(ctx, nextSchoolDay(uzDay()));
  });
  priv.callbackQuery(/^f:les:(\d)$/, async (ctx) => {
    await ctx.answerCallbackQuery();
    await lessons(ctx, Number(ctx.match[1]));
  });

  // ── O'quvchi: baholar ──────────────────────────────────────────────────────
  const grades = async (ctx: Context) => {
    if (!ctx.from) return;
    const who = await whoIs(ctx.from.id);
    if (who?.kind !== "student") {
      await ctx.reply(who ? `Sinf baholarini ko'rish uchun "${B.tClass}" tugmasini bosing.` : "Avval /start orqali akkauntingizni ulang.");
      return;
    }
    const [recent, bySubject] = await Promise.all([
      query<{ subject: string; grade: number; teacher_name: string; created_at: string }>(
        `SELECT subject, grade, teacher_name, created_at FROM grades
          WHERE student_login = $1 ORDER BY created_at DESC LIMIT 10`,
        [who.login]
      ),
      query<{ subject: string; avg: string; cnt: number }>(
        `SELECT subject, ROUND(AVG(grade)::numeric, 1)::text AS avg, COUNT(*)::int AS cnt
           FROM grades WHERE student_login = $1 AND created_at >= NOW() - INTERVAL '30 days'
          GROUP BY subject ORDER BY AVG(grade) DESC`,
        [who.login]
      ),
    ]);
    if (recent.length === 0) {
      await ctx.reply("📊 Hozircha baholaringiz yo'q.");
      return;
    }
    const gi = (g: number) => (g >= 5 ? "🌟" : g >= 4 ? "✅" : g >= 3 ? "📘" : "⚠️");
    let text = `📊 <b>Oxirgi baholaringiz</b>\n\n`;
    text += recent
      .map((r) => `${gi(r.grade)} <b>${r.grade}</b> — ${esc(r.subject)} <i>(${String(r.created_at).slice(5, 10).split("-").reverse().join(".")})</i>`)
      .join("\n");
    if (bySubject.length) {
      text += `\n\n📈 <b>30 kunlik o'rtacha</b>\n`;
      text += bySubject.map((s) => `• ${esc(s.subject)}: <b>${s.avg}</b> (${s.cnt} ta)`).join("\n");
    }
    await ctx.reply(text, { parse_mode: "HTML" });
  };
  priv.hears(B.grades, grades);
  priv.command("baholar", grades);

  // ── O'quvchi: davomat ──────────────────────────────────────────────────────
  const myAttendance = async (ctx: Context) => {
    if (!ctx.from) return;
    const who = await whoIs(ctx.from.id);
    if (!who) { await ctx.reply("Avval /start orqali akkauntingizni ulang."); return; }
    if (who.kind !== "student") { await pickClass(ctx, "att"); return; }
    const monthStart = uzDateStr().slice(0, 8) + "01";
    const stats = await queryOne<{ p: number; a: number; l: number; e: number }>(
      `SELECT COUNT(*) FILTER (WHERE status = 'present')::int AS p,
              COUNT(*) FILTER (WHERE status = 'absent')::int  AS a,
              COUNT(*) FILTER (WHERE status = 'late')::int    AS l,
              COUNT(*) FILTER (WHERE status = 'excused')::int AS e
         FROM attendance WHERE student_login = $1 AND date >= $2::date`,
      [who.login, monthStart]
    );
    const misses = await query<{ date: string; status: string }>(
      `SELECT date::text AS date, status FROM attendance
        WHERE student_login = $1 AND status <> 'present' ORDER BY date DESC LIMIT 5`,
      [who.login]
    );
    const s = stats ?? { p: 0, a: 0, l: 0, e: 0 };
    const total = s.p + s.a + s.l + s.e;
    const pct = total ? Math.round(((s.p + s.l) / total) * 100) : 100;
    let text =
      `📋 <b>Shu oydagi davomatingiz</b>\n\n` +
      `✅ Keldi: <b>${s.p}</b>\n❌ Kelmadi: <b>${s.a}</b>\n⏰ Kechikdi: <b>${s.l}</b>\n📝 Sababli: <b>${s.e}</b>\n\n` +
      `📈 Qatnashish: <b>${pct}%</b>`;
    if (misses.length) {
      const lbl: Record<string, string> = { absent: "❌ kelmagan", late: "⏰ kechikkan", excused: "📝 sababli" };
      text += `\n\n<b>Oxirgi qoldirilganlar:</b>\n` + misses.map((m) => `• ${m.date.split("-").reverse().join(".")} — ${lbl[m.status] ?? m.status}`).join("\n");
    }
    await ctx.reply(text, { parse_mode: "HTML" });
  };
  priv.hears(B.att, myAttendance);
  priv.command("davomat", myAttendance);

  // ── Reyting ────────────────────────────────────────────────────────────────
  const rating = async (ctx: Context) => {
    if (!ctx.from) return;
    const who = await whoIs(ctx.from.id);
    if (who?.kind === "student") {
      const rows = await weeklyTop(who.maktab_id, who.class_name, 200);
      const pos = rows.findIndex((r) => r.student_login === who.login);
      let text = `🏆 <b>${esc(who.class_name)} — haftalik reyting</b>\n<i>(5 → 3 ball, 4 → 2, 3 → 1; oxirgi 7 kun)</i>\n\n`;
      text += rows.length ? topListText(rows.slice(0, 10), false) : "Bu hafta hali baho qo'yilmagan.";
      text += pos >= 0
        ? `\n\n📍 Sizning o'rningiz: <b>${pos + 1}</b> / ${rows.length} (${rows[pos]!.points} ball)`
        : `\n\n📍 Bu hafta sizda hali baho yo'q — birinchi bahoni oling! 💪`;
      await ctx.reply(text, { parse_mode: "HTML" });
      return;
    }
    if (!who) { await ctx.reply("Avval /start orqali akkauntingizni ulang."); return; }
    const rows = await weeklyTop(who.maktab_id, null, 15);
    await ctx.reply(
      `🏆 <b>${who.maktab_id === null ? "Barcha maktablar" : "Maktab"} bo'yicha haftalik TOP-15</b>\n\n` + (rows.length ? topListText(rows, true) : "Bu hafta hali baho qo'yilmagan."),
      { parse_mode: "HTML" }
    );
  };
  priv.hears(B.rating, rating);
  priv.command("reyting", rating);

  // ── E'lonlar ───────────────────────────────────────────────────────────────
  priv.hears(B.news, async (ctx) => {
    const who = await whoIs(ctx.from!.id);
    if (!who) { await ctx.reply("Avval /start orqali akkauntingizni ulang."); return; }
    const role = who.kind === "staff" ? who.role : who.kind;
    const rows = await query<{ title: string; content: string; author_name: string; created_at: string }>(
      `SELECT title, COALESCE(NULLIF(content, ''), body, '') AS content, author_name, created_at
         FROM announcements
        WHERE ($1::int IS NULL OR maktab_id = $1)
          AND ($2 OR role_filter IS NULL OR role_filter = 'all' OR role_filter = ANY($3::text[]))
        ORDER BY pinned DESC, announcements.created_at DESC LIMIT 5`,
      [who.maktab_id, ANNOUNCEMENT_MANAGERS.includes(role), ANNOUNCEMENT_AUDIENCE[role] ?? [role]]
    ).catch(() => []);
    if (rows.length === 0) { await ctx.reply("📢 Hozircha e'lonlar yo'q."); return; }
    const text = rows
      .map((a) => {
        const body = a.content.length > 350 ? a.content.slice(0, 350) + "…" : a.content;
        return `📌 <b>${esc(a.title)}</b>\n${esc(body)}\n<i>— ${esc(a.author_name)}, ${String(a.created_at).slice(0, 10).split("-").reverse().join(".")}</i>`;
      })
      .join("\n\n");
    await ctx.reply(`📢 <b>So'nggi e'lonlar</b>\n\n${text}`, {
      parse_mode: "HTML",
      reply_markup: WEBSITE_URL ? new InlineKeyboard().url("Barchasi →", `${WEBSITE_URL}/announcements`) : undefined,
    });
  });

  // ── Sinf tanlash (davomat / xabar / sinfim) ────────────────────────────────
  const PICK_TITLE = {
    att: "✅ Qaysi sinf davomatini belgilaysiz?",
    msg: "✉️ Qaysi sinfga xabar yuborasiz?",
    cls: "👥 Qaysi sinfni ko'rasiz?",
  };
  type PickAction = keyof typeof PICK_TITLE;

  const pickClass = async (ctx: Context, action: PickAction, maktabId?: number) => {
    if (!ctx.from) return;
    const who = await whoIs(ctx.from.id);
    if (!isStaffLike(who)) { await ctx.reply("Bu bo'lim faqat o'qituvchilar uchun."); return; }
    setF(ctx.from.id, { type: "idle" });
    if (who.maktab_id === null && maktabId === undefined) {
      await ctx.reply("🏫 Qaysi maktab?", { reply_markup: await schoolsKeyboard(`f:psch:${action}`) });
      return;
    }
    const classes = maktabId !== undefined && who.maktab_id === null ? await classesOfSchool(maktabId) : await classesFor(who);
    if (classes.length === 0) {
      await ctx.reply(isManagement(who)
        ? "Bu maktabda hali sinf yaratilmagan."
        : "Sizga hali sinf biriktirilmagan (dars jadvali yoki sinf rahbarligi). Admin bilan bog'laning.");
      return;
    }
    if (classes.length === 1) { await runClassAction(ctx, who, action, classes[0]!.id); return; }
    const kb = new InlineKeyboard();
    const own = who.kind === "staff" ? who.class_id : null;
    classes.forEach((c, i) => {
      kb.text(`${c.id === own ? "⭐ " : ""}${c.name}`, `f:pick:${action}:${c.id}`);
      if (i % 3 === 2) kb.row();
    });
    await ctx.reply(PICK_TITLE[action], { reply_markup: kb });
  };

  priv.callbackQuery(/^f:psch:(att|msg|cls):(\d+)$/, async (ctx) => {
    await ctx.answerCallbackQuery();
    await ctx.deleteMessage().catch(() => {});
    await pickClass(ctx, ctx.match[1] as PickAction, Number(ctx.match[2]));
  });

  priv.hears(B.tAttendance, (ctx) => pickClass(ctx, "att"));
  priv.hears(B.tMessage, (ctx) => pickClass(ctx, "msg"));
  priv.hears(B.tClass, (ctx) => pickClass(ctx, "cls"));

  priv.callbackQuery(/^f:pick:(att|msg|cls):(.+)$/, async (ctx) => {
    await ctx.answerCallbackQuery();
    const who = await whoIs(ctx.from.id);
    if (!isStaffLike(who)) return;
    const action = ctx.match[1] as PickAction;
    const classId = ctx.match[2]!;
    if (!(await canUseClass(who, classId))) {
      await ctx.reply("⛔ Bu sinf sizga biriktirilmagan.");
      return;
    }
    await ctx.deleteMessage().catch(() => {});
    await runClassAction(ctx, who, action, classId);
  });

  // ── Davomat belgilash ──────────────────────────────────────────────────────
  priv.callbackQuery(/^f:at:(\d+)$/, async (ctx) => {
    const s = getF(ctx.from.id);
    if (s.type !== "att") { await ctx.answerCallbackQuery("Sessiya tugagan, qaytadan boshlang."); return; }
    const i = ctx.match[1]!;
    const cur = (s.marks[i] ?? "p") as "p" | "a" | "l" | "e";
    const next = cur === "p" ? "a" : cur === "a" ? "l" : cur === "l" ? "e" : "p";
    const marks = { ...s.marks };
    if (next === "p") delete marks[i];
    else marks[i] = next;
    const ns = { ...s, marks };
    setF(ctx.from.id, ns);
    await ctx.answerCallbackQuery(`${MARK_ICON[next]} ${shortName(s.names[Number(i)] ?? "")}`);
    await ctx.editMessageText(attText(ns), { parse_mode: "HTML", reply_markup: attKeyboard(ns) }).catch(() => {});
  });

  priv.callbackQuery("f:atall", async (ctx) => {
    const s = getF(ctx.from.id);
    if (s.type !== "att") { await ctx.answerCallbackQuery("Sessiya tugagan."); return; }
    const ns = { ...s, marks: {} };
    setF(ctx.from.id, ns);
    await ctx.answerCallbackQuery("Hammasi ✅");
    await ctx.editMessageText(attText(ns), { parse_mode: "HTML", reply_markup: attKeyboard(ns) }).catch(() => {});
  });

  priv.callbackQuery("f:atsave", async (ctx) => {
    const s = getF(ctx.from.id);
    if (s.type !== "att") { await ctx.answerCallbackQuery("Sessiya tugagan."); return; }
    const who = await whoIs(ctx.from.id);
    if (!isStaffLike(who)) { await ctx.answerCallbackQuery("⛔"); return; }
    if (!(await canUseClass(who, s.classId))) { await ctx.answerCallbackQuery("⛔ Bu sinf sizga biriktirilmagan"); return; }
    await ctx.answerCallbackQuery("Saqlanmoqda...");
    setF(ctx.from.id, { type: "idle" });

    // Sinf ro'yxati ochilgandan keyin boshqa sinf yoki maktabga o'tgan o'quvchi yozilmaydi
    await query(
      `INSERT INTO attendance (class_id, class_name, student_login, student_name, date, status, note, teacher_login, maktab_id)
       SELECT c.id, c.name, u.login, u.full_name, $2::date, x.status, '', $3, c.maktab_id
         FROM unnest($4::text[], $5::text[]) AS x(login, status)
         JOIN users u ON u.login = x.login
         JOIN classes c ON c.id::text = $1 AND c.name = u.class_name AND c.maktab_id = u.maktab_id
       ON CONFLICT (student_login, date) DO UPDATE
         SET status = EXCLUDED.status, teacher_login = EXCLUDED.teacher_login,
             class_id = EXCLUDED.class_id, class_name = EXCLUDED.class_name, maktab_id = EXCLUDED.maktab_id`,
      [s.classId, s.date, staffLogin(who), s.logins, s.logins.map((_, i) => MARK_STATUS[s.marks[String(i)] ?? "p"]!)]
    );

    const missing = s.names
      .map((n, i) => ({ n, m: s.marks[String(i)] }))
      .filter((x) => x.m);
    const present = s.logins.length - missing.filter((x) => x.m === "a").length;
    const lbl: Record<string, string> = { a: "❌", l: "⏰", e: "📝" };
    const summary =
      `✅ <b>${esc(s.className)}</b> davomati saqlandi (${s.date})\n\n` +
      `👥 ${present} / ${s.logins.length} o'quvchi darsda` +
      (missing.length ? `\n\n` + missing.map((x) => `${lbl[x.m!]} ${esc(x.n)}`).join("\n") : "\n\n🎉 Hammasi keldi!");
    await ctx.editMessageText(summary, { parse_mode: "HTML" }).catch(async () => {
      await ctx.reply(summary, { parse_mode: "HTML" });
    });

    // O'quvchilarga xabar (kelmagan/kechikkan/sababli)
    void (async () => {
      for (let i = 0; i < s.logins.length; i++) {
        const m = s.marks[String(i)];
        if (!m) continue;
        const u = await queryOne<{ telegram_id: number }>("SELECT telegram_id FROM users WHERE login = $1", [s.logins[i]]);
        if (u && isRealTelegramId(u.telegram_id)) {
          await notifyUser(u.telegram_id, attendanceNotificationText(s.className, MARK_STATUS[m]!, s.date));
          await sleep(50);
        }
      }
      // Sinf rahbariga (agar davomatni boshqa o'qituvchi qilgan bo'lsa)
      const heads = await query<{ telegram_id: number }>(
        "SELECT telegram_id FROM staff WHERE class_id = $1 AND telegram_id IS NOT NULL AND telegram_id <> $2",
        [s.classId, ctx.from.id]
      );
      for (const h of heads) {
        await sendToChat(h.telegram_id, `ℹ️ ${esc(staffName(who))} davomat belgiladi:\n\n${summary}`);
      }
    })().catch((err) => logger.warn({ err }, "Davomat xabarlarida xato"));
  });

  priv.callbackQuery("f:cancel", async (ctx) => {
    setF(ctx.from.id, { type: "idle" });
    await ctx.answerCallbackQuery("Bekor qilindi");
    await ctx.editMessageText("❌ Bekor qilindi.").catch(() => {});
  });

  // ── Sinfga xabar: tasdiqlash ───────────────────────────────────────────────
  priv.callbackQuery(/^f:cm:(both|grp|dm)$/, async (ctx) => {
    const s = getF(ctx.from.id);
    if (s.type !== "cmsg_confirm") { await ctx.answerCallbackQuery("Sessiya tugagan."); return; }
    const who = await whoIs(ctx.from.id);
    if (!isStaffLike(who)) { await ctx.answerCallbackQuery("⛔"); return; }
    if (!(await canUseClass(who, s.classId))) { await ctx.answerCallbackQuery("⛔ Bu sinf sizga biriktirilmagan"); return; }
    const mode = ctx.match[1]!;
    setF(ctx.from.id, { type: "idle" });
    await ctx.answerCallbackQuery("Yuborilmoqda...");
    await ctx.editMessageText("⏳ Yuborilmoqda...").catch(() => {});

    const header = `✉️ <b>${esc(s.className)} sinfi uchun xabar</b>\n👤 ${esc(staffName(who))}`;
    let groupsSent = 0;
    let dmSent = 0;
    let dmTotal = 0;

    if (mode !== "dm") {
      for (const chat of await getClassChats(s.classId)) {
        try {
          await ctx.api.sendMessage(chat.chat_id, header, { parse_mode: "HTML" });
          await ctx.api.copyMessage(chat.chat_id, ctx.from.id, s.messageId);
          groupsSent++;
        } catch (err) {
          logger.warn({ err, chat: chat.chat_id }, "Sinf guruhiga yuborilmadi");
        }
      }
    }
    if (mode !== "grp") {
      const students = await studentsOfClass(s.classId);
      for (const st of students) {
        if (!st.telegram_id || !isRealTelegramId(st.telegram_id)) continue;
        dmTotal++;
        try {
          await ctx.api.sendMessage(st.telegram_id, header, { parse_mode: "HTML" });
          await ctx.api.copyMessage(st.telegram_id, ctx.from.id, s.messageId);
          dmSent++;
        } catch { /* bloklagan bo'lishi mumkin */ }
        await sleep(70);
      }
    }
    await ctx.editMessageText(
      `✅ <b>Xabar yuborildi — ${esc(s.className)}</b>\n\n` +
        (mode !== "dm" ? `👥 Guruhlar: ${groupsSent}\n` : "") +
        (mode !== "grp" ? `👤 O'quvchilar: ${dmSent} / ${dmTotal} (botga ulanganlar)` : ""),
      { parse_mode: "HTML" }
    ).catch(() => {});
  });

  // ── Rahbar: maktab bugun ───────────────────────────────────────────────────
  const schoolToday = async (ctx: Context, maktabId: number) => {
    const today = uzDateStr();
    const rows = await query<{ name: string; total: number; marked: number; present: number }>(
      `SELECT c.name,
              (SELECT COUNT(*) FROM users u WHERE u.class_name = c.name AND u.maktab_id = c.maktab_id)::int AS total,
              COUNT(a.id)::int AS marked,
              COUNT(a.id) FILTER (WHERE a.status IN ('present','late'))::int AS present
         FROM classes c LEFT JOIN attendance a ON a.class_id::text = c.id::text AND a.date = $1::date
        WHERE c.maktab_id = $2
        GROUP BY c.id`,
      [today, maktabId]
    );
    const gradesToday = await queryOne<{ n: number }>(
      `SELECT COUNT(*)::int AS n FROM grades g JOIN users u ON u.login = g.student_login
        WHERE (g.created_at AT TIME ZONE 'Asia/Tashkent')::date = $1::date AND u.maktab_id = $2`,
      [today, maktabId]
    );
    const school = await queryOne<{ nom: string }>("SELECT nom FROM maktablar WHERE id = $1", [maktabId]);
    const sorted = rows.sort((a, b) => a.name.localeCompare(b.name, "uz", { numeric: true }));
    const marked = sorted.filter((r) => r.marked > 0);
    const notMarked = sorted.filter((r) => r.marked === 0 && r.total > 0);
    const totalMarked = marked.reduce((a, r) => a + r.marked, 0);
    const totalPresent = marked.reduce((a, r) => a + r.present, 0);
    const pct = totalMarked ? Math.round((totalPresent / totalMarked) * 100) : 0;

    let text =
      `📊 <b>${esc(school?.nom || "Maktab")} bugun</b> — ${today.split("-").reverse().join(".")}\n\n` +
      `✅ Davomat belgilangan sinflar: <b>${marked.length}</b> / ${sorted.length}\n` +
      `👥 Darsda: <b>${totalPresent}</b> / ${totalMarked} (${pct}%)\n` +
      `📝 Bugun qo'yilgan baholar: <b>${gradesToday?.n ?? 0}</b>`;
    if (marked.length) {
      text += `\n\n<b>Sinflar:</b>\n` + marked.map((r) => `• ${esc(r.name)}: ${r.present}/${r.marked}`).join("\n");
    }
    if (notMarked.length) {
      text += `\n\n⚠️ <b>Davomat belgilanmagan:</b> ` + notMarked.map((r) => esc(r.name)).join(", ");
    }
    await ctx.reply(text, { parse_mode: "HTML" });
  };
  priv.hears(B.mToday, async (ctx) => {
    const who = await whoIs(ctx.from!.id);
    if (!isManagement(who)) { await ctx.reply("Bu bo'lim faqat maktab rahbariyati uchun."); return; }
    if (who.maktab_id === null) await ctx.reply("🏫 Qaysi maktab?", { reply_markup: await schoolsKeyboard("f:today") });
    else await schoolToday(ctx, who.maktab_id);
  });
  priv.callbackQuery(/^f:today:(\d+)$/, async (ctx) => {
    const who = await whoIs(ctx.from.id);
    const maktabId = Number(ctx.match[1]);
    if (!isManagement(who) || !sameSchool(who, maktabId)) { await ctx.answerCallbackQuery("⛔"); return; }
    await ctx.answerCallbackQuery();
    await schoolToday(ctx, maktabId);
  });

  // ══════════════════════════════════════════════════════════════════════════
  //  E'LON YUBORISH — faqat GURUHLARGA (sinf va ustozlar guruhi) yoki bitta o'quvchiga.
  //  Kanal (purpose='school') ga yubormaydi.
  //   • Admin: barcha maktablarning barcha guruhlari, bitta maktab, maktab sinfi, o'quvchi
  //   • Rahbariyat (direktor/zavuch/MMTB): o'z maktabi — barcha guruhlar, sinf yoki o'quvchi
  //   • O'qituvchi/sinf rahbari: o'z sinflari — sinf guruhi yoki o'quvchi
  // ══════════════════════════════════════════════════════════════════════════
  type AnnActor = { who: Who; admin: boolean; mgmt: boolean; mid: number | null };
  type AnnTarget =
    | { kind: "all" }
    | { kind: "school"; maktabId: number }
    | { kind: "class"; classId: string; className: string }
    | { kind: "student"; tgId: number; name: string; className: string };
  type AnnState =
    | { step: "idle" }
    | { step: "await_msg"; target: AnnTarget }
    | { step: "confirm"; target: AnnTarget; messageId: number };

  const annStates = createSessionStore<AnnState>("bot_announce", { step: "idle" });
  void annStates.loadAll();
  const getA = (id: number): AnnState => annStates.get(id) ?? { step: "idle" };
  const setA = (id: number, s: AnnState): void => annStates.set(id, s);

  async function annActor(tgId: number): Promise<AnnActor | null> {
    const who = await whoIs(tgId);
    if (!who || who.kind === "student") return null;
    return { who, admin: who.maktab_id === null, mgmt: isManagement(who), mid: who.maktab_id };
  }

  const annClasses = (a: AnnActor, mid: number | null) => (a.admin ? classesOfSchool(mid) : classesFor(a.who));
  const annCanClass = (a: AnnActor, classId: string) => canUseClass(a.who, classId);

  async function annCanStudent(a: AnnActor, tgId: number): Promise<boolean> {
    if (a.admin) return true;
    const u = await queryOne<{ class_name: string; maktab_id: number | null }>(
      "SELECT class_name, maktab_id FROM users WHERE telegram_id = $1", [tgId]);
    if (!u) return false;
    const c = await queryOne<{ id: string }>(
      "SELECT id FROM classes WHERE name = $1 AND maktab_id IS NOT DISTINCT FROM $2", [u.class_name, u.maktab_id]);
    if (!c) return false;
    return annCanClass(a, c.id);
  }

  async function annCanTarget(a: AnnActor, t: AnnTarget): Promise<boolean> {
    if (t.kind === "all") return a.admin;
    if (t.kind === "school") return a.admin || (a.mgmt && t.maktabId === a.mid);
    if (t.kind === "class") return annCanClass(a, t.classId);
    return annCanStudent(a, t.tgId);
  }

  async function annRecipients(t: AnnTarget): Promise<{ chats: number[]; students: number[] }> {
    if (t.kind === "student") return { chats: [], students: [t.tgId] };
    if (t.kind === "class") {
      const r = await query<{ chat_id: number }>("SELECT chat_id FROM tg_chats WHERE purpose = 'class' AND class_id = $1", [t.classId]);
      return { chats: r.map((x) => Number(x.chat_id)), students: [] };
    }
    if (t.kind === "school") {
      const r = await query<{ chat_id: number }>(
        "SELECT chat_id FROM tg_chats WHERE purpose IN ('class','teachers') AND maktab_id = $1", [t.maktabId]);
      return { chats: r.map((x) => Number(x.chat_id)), students: [] };
    }
    const r = await query<{ chat_id: number }>("SELECT chat_id FROM tg_chats WHERE purpose IN ('class','teachers')");
    return { chats: r.map((x) => Number(x.chat_id)), students: [] };
  }

  async function annLabel(t: AnnTarget): Promise<string> {
    if (t.kind === "all") return "🌐 Barcha maktablarning barcha guruhlari";
    if (t.kind === "school") {
      const m = await queryOne<{ nom: string }>("SELECT nom FROM maktablar WHERE id = $1", [t.maktabId]);
      return `🏫 ${esc(m?.nom ?? `${t.maktabId}-maktab`)} — barcha guruhlari`;
    }
    if (t.kind === "class") return `👥 ${esc(t.className)} sinf guruhi`;
    return `👤 ${esc(t.name)} (${esc(t.className)}) — shaxsiy xabar`;
  }

  async function annSummary(t: AnnTarget): Promise<string> {
    const r = await annRecipients(t);
    return `📣 <b>E'lon tayyor</b>\n\nKimga: ${await annLabel(t)}\n` +
      `Qabul qiluvchilar: ${r.chats.length} ta guruh` + (r.students.length ? `, ${r.students.length} ta o'quvchi` : "") +
      `\n\nYuboramizmi?`;
  }

  const annConfirmKb = () => new InlineKeyboard().text("✅ Yuborish", "an:go").row().text("❌ Bekor qilish", "an:x");

  priv.hears(B.mPost, async (ctx) => {
    const a = await annActor(ctx.from!.id);
    if (!a) { await ctx.reply("Bu bo'lim faqat rahbariyat va o'qituvchilar uchun."); return; }
    setA(ctx.from!.id, { step: "idle" });
    const kb = new InlineKeyboard();
    if (a.admin) {
      kb.text("🌐 Barcha maktablar — barcha guruhlar", "an:all").row()
        .text("🏫 Maktabni tanlash", "an:ps").row();
    } else if (a.mgmt) {
      kb.text("🏫 Maktabimning barcha guruhlari", `an:sa:${a.mid}`).row()
        .text("👥 Bitta sinf guruhi", `an:cl:${a.mid}:g`).row()
        .text("👤 Bitta o'quvchi", `an:cl:${a.mid}:s`).row();
    } else {
      kb.text("👥 Mening sinflarim — guruh", "an:cl:x:g").row()
        .text("👤 Bitta o'quvchi", "an:cl:x:s").row();
    }
    kb.text("❌ Bekor qilish", "an:x");
    await ctx.reply("📣 <b>E'lon yuborish</b>\n\nE'lon kimga yuborilsin?", { parse_mode: "HTML", reply_markup: kb });
  });

  // Maktab tanlash (admin)
  priv.callbackQuery("an:ps", async (ctx) => {
    const a = await annActor(ctx.from.id);
    if (!a?.admin) { await ctx.answerCallbackQuery("⛔"); return; }
    await ctx.answerCallbackQuery();
    const schools = await query<{ id: number; nom: string }>("SELECT id, nom FROM maktablar WHERE deleted_at IS NULL ORDER BY id");
    const kb = new InlineKeyboard();
    for (const s of schools) kb.text(`🏫 ${s.nom}`.slice(0, 60), `an:sm:${s.id}`).row();
    kb.text("❌ Bekor", "an:x");
    await ctx.editMessageText("🏫 <b>Maktabni tanlang</b>", { parse_mode: "HTML", reply_markup: kb }).catch(() => {});
  });

  // Maktab bo'yicha menyu (admin)
  priv.callbackQuery(/^an:sm:(\d+)$/, async (ctx) => {
    const a = await annActor(ctx.from.id);
    if (!a?.admin) { await ctx.answerCallbackQuery("⛔"); return; }
    await ctx.answerCallbackQuery();
    const mid = Number(ctx.match[1]);
    const m = await queryOne<{ nom: string }>("SELECT nom FROM maktablar WHERE id = $1", [mid]);
    const kb = new InlineKeyboard()
      .text("🏫 Maktabning barcha guruhlari", `an:sa:${mid}`).row()
      .text("👥 Bitta sinf guruhi", `an:cl:${mid}:g`).row()
      .text("👤 Bitta o'quvchi", `an:cl:${mid}:s`).row()
      .text("🔙 Orqaga", "an:ps").text("❌ Bekor", "an:x");
    await ctx.editMessageText(`🏫 <b>${esc(m?.nom ?? `${mid}-maktab`)}</b>\n\nKimga yuboramiz?`, { parse_mode: "HTML", reply_markup: kb }).catch(() => {});
  });

  // Sinflar ro'yxati: g = guruh, s = o'quvchi
  priv.callbackQuery(/^an:cl:(x|\d+):(g|s)$/, async (ctx) => {
    const a = await annActor(ctx.from.id);
    if (!a) { await ctx.answerCallbackQuery("⛔"); return; }
    await ctx.answerCallbackQuery();
    const mid = ctx.match[1] === "x" ? null : Number(ctx.match[1]);
    const mode = ctx.match[2];
    const classes = await annClasses(a, mid);
    if (classes.length === 0) { await ctx.reply("Sinf topilmadi."); return; }
    const kb = new InlineKeyboard();
    let inRow = 0;
    for (const c of classes.slice(0, 60)) {
      kb.text(c.name, mode === "g" ? `an:cg:${c.id}` : `an:sl:${c.id}`);
      if (++inRow === 4) { kb.row(); inRow = 0; }
    }
    if (inRow) kb.row();
    kb.text("🔙 Orqaga", a.admin && mid !== null ? `an:sm:${mid}` : "an:x").text("❌ Bekor", "an:x");
    await ctx.editMessageText(mode === "g" ? "👥 <b>Qaysi sinf guruhiga?</b>" : "👤 <b>Qaysi sinf o'quvchisiga?</b>",
      { parse_mode: "HTML", reply_markup: kb }).catch(() => {});
  });

  // Sinfdagi botga ulangan o'quvchilar
  priv.callbackQuery(/^an:sl:(.+)$/, async (ctx) => {
    const a = await annActor(ctx.from.id);
    if (!a || !(await annCanClass(a, ctx.match[1]!))) { await ctx.answerCallbackQuery("⛔"); return; }
    await ctx.answerCallbackQuery();
    const c = await queryOne<{ name: string; maktab_id: number | null }>("SELECT name, maktab_id FROM classes WHERE id = $1", [ctx.match[1]!]);
    const students = await query<{ full_name: string; telegram_id: number }>(
      "SELECT full_name, telegram_id FROM users WHERE class_name = $1 AND maktab_id IS NOT DISTINCT FROM $2 ORDER BY full_name",
      [c?.name ?? "", c?.maktab_id ?? null]);
    const linked = students.filter((s) => isRealTelegramId(s.telegram_id));
    const kb = new InlineKeyboard();
    for (const s of linked.slice(0, 60)) kb.text(s.full_name.slice(0, 40), `an:st:${s.telegram_id}`).row();
    kb.text("❌ Bekor", "an:x");
    const note = linked.length ? "" : "\n\n⚠️ Bu sinfda botga ulangan o'quvchi yo'q.";
    await ctx.editMessageText(`👤 <b>${esc(c?.name ?? "")}</b> — botga ulangan o'quvchilar: ${linked.length} / ${students.length}${note}`,
      { parse_mode: "HTML", reply_markup: kb }).catch(() => {});
  });

  // Maqsad tanlandi → endi matn/rasm/fayl so'raladi
  async function annSetTarget(ctx: Context, t: AnnTarget): Promise<void> {
    setA(ctx.from!.id, { step: "await_msg", target: t });
    const text = `✍️ <b>E'lon matnini yuboring</b>\n\nKimga: ${await annLabel(t)}\n\n` +
      "Matn, rasm, video, fayl yoki ovozli xabar bo'lishi mumkin.";
    const kb = new InlineKeyboard().text("❌ Bekor qilish", "an:x");
    await ctx.editMessageText(text, { parse_mode: "HTML", reply_markup: kb }).catch(() => ctx.reply(text, { parse_mode: "HTML", reply_markup: kb }));
  }

  priv.callbackQuery("an:all", async (ctx) => {
    const a = await annActor(ctx.from.id);
    if (!a?.admin) { await ctx.answerCallbackQuery("⛔"); return; }
    await ctx.answerCallbackQuery();
    await annSetTarget(ctx, { kind: "all" });
  });

  priv.callbackQuery(/^an:sa:(\d+)$/, async (ctx) => {
    const a = await annActor(ctx.from.id);
    const mid = Number(ctx.match[1]);
    if (!a || !(await annCanTarget(a, { kind: "school", maktabId: mid }))) { await ctx.answerCallbackQuery("⛔"); return; }
    await ctx.answerCallbackQuery();
    await annSetTarget(ctx, { kind: "school", maktabId: mid });
  });

  priv.callbackQuery(/^an:cg:(.+)$/, async (ctx) => {
    const a = await annActor(ctx.from.id);
    const classId = ctx.match[1]!;
    if (!a || !(await annCanClass(a, classId))) { await ctx.answerCallbackQuery("⛔"); return; }
    await ctx.answerCallbackQuery();
    const c = await queryOne<{ name: string }>("SELECT name FROM classes WHERE id = $1", [classId]);
    await annSetTarget(ctx, { kind: "class", classId, className: c?.name ?? "" });
  });

  priv.callbackQuery(/^an:st:(\d+)$/, async (ctx) => {
    const a = await annActor(ctx.from.id);
    const tgId = Number(ctx.match[1]);
    if (!a || !(await annCanStudent(a, tgId))) { await ctx.answerCallbackQuery("⛔"); return; }
    await ctx.answerCallbackQuery();
    const u = await queryOne<{ full_name: string; class_name: string }>("SELECT full_name, class_name FROM users WHERE telegram_id = $1", [tgId]);
    await annSetTarget(ctx, { kind: "student", tgId, name: u?.full_name ?? "", className: u?.class_name ?? "" });
  });

  priv.callbackQuery("an:x", async (ctx) => {
    setA(ctx.from.id, { step: "idle" });
    await ctx.answerCallbackQuery();
    await ctx.editMessageText("❌ E'lon bekor qilindi.").catch(() => {});
  });

  // E'lon matnini qabul qilish (faqat shu holatda, qolgan xabarlar keyingi handlerga)
  priv.on("message", async (ctx, next) => {
    const st = getA(ctx.from.id);
    if (st.step !== "await_msg" && st.step !== "confirm") { await next(); return; }
    const text = ctx.message.text ?? "";
    if (text.startsWith("/") || MENU_BUTTONS.has(text)) { await next(); return; }
    const target = st.target;
    const a = await annActor(ctx.from.id);
    if (!a || !(await annCanTarget(a, target))) {
      setA(ctx.from.id, { step: "idle" });
      await ctx.reply("⛔ Bu manzilga e'lon yuborishga ruxsatingiz yo'q.");
      return;
    }
    setA(ctx.from.id, { step: "confirm", target, messageId: ctx.message.message_id });
    await ctx.reply(await annSummary(target), {
      parse_mode: "HTML",
      reply_parameters: { message_id: ctx.message.message_id },
      reply_markup: annConfirmKb(),
    });
  });

  priv.callbackQuery("an:go", async (ctx) => {
    const st = getA(ctx.from.id);
    if (st.step !== "confirm") { await ctx.answerCallbackQuery("Sessiya tugagan."); return; }
    const a = await annActor(ctx.from.id);
    if (!a || !(await annCanTarget(a, st.target))) { await ctx.answerCallbackQuery("⛔"); return; }
    setA(ctx.from.id, { step: "idle" });
    await ctx.answerCallbackQuery("Yuborilmoqda...");
    const r = await annRecipients(st.target);
    let ok = 0;
    for (const chatId of r.chats) {
      try { await ctx.api.copyMessage(chatId, ctx.from.id, st.messageId); ok++; }
      catch (err) { logger.warn({ err, chat: chatId }, "E'lon guruhga yuborilmadi"); }
      await sleep(60);
    }
    for (const tgId of r.students) {
      try { await ctx.api.copyMessage(tgId, ctx.from.id, st.messageId); ok++; }
      catch (err) { logger.warn({ err, tg: tgId }, "E'lon o'quvchiga yuborilmadi"); }
      await sleep(60);
    }
    const total = r.chats.length + r.students.length;
    await ctx.editMessageText(`✅ E'lon ${ok} / ${total} ta qabul qiluvchiga yuborildi.`).catch(() => {});
  });

  // ── Rahbar: guruh va kanallar ro'yxati ─────────────────────────────────────
  priv.hears(B.mChats, async (ctx) => {
    const who = await whoIs(ctx.from!.id);
    if (!isManagement(who)) { await ctx.reply("Bu bo'lim faqat maktab rahbariyati uchun."); return; }
    await showChatsGrouped(ctx, who.maktab_id);
  });

  priv.callbackQuery(/^f:unl:(-?\d+)$/, async (ctx) => {
    const who = await whoIs(ctx.from.id);
    const chatId = Number(ctx.match[1]);
    const linked = await getLinkedChat(chatId);
    if (!linked) { await ctx.answerCallbackQuery("Bu guruh allaqachon uzilgan"); return; }
    const allowed = isManagement(who) ? sameSchool(who, linked.maktab_id) : !!who && !!linked.class_id && (await canUseClass(who, linked.class_id));
    if (!allowed) { await ctx.answerCallbackQuery("⛔"); return; }
    await unlinkChat(chatId);
    removeChannel(String(chatId)); // majburiy a'zolik ro'yxatidan ham olib tashlaymiz
    await ctx.answerCallbackQuery("Uzildi");
    await sendToChat(chatId, "ℹ️ Bu guruh maktab platformasidan uzildi.");
    if (isManagement(who)) {
      await ctx.deleteMessage().catch(() => {});
      await showChatsGrouped(ctx, who.maktab_id);
    } else {
      await ctx.editMessageText(`✖️ «${esc(linked.title)}» guruhi uzildi.`, { parse_mode: "HTML" }).catch(() => {});
    }
  });

  // Bot kanalga qo'shilganda yuborilgan "ulash" tugmasi
  priv.callbackQuery(/^f:lnk:(school|teachers):(-?\d+)$/, async (ctx) => {
    const who = await whoIs(ctx.from.id);
    if (!isManagement(who)) { await ctx.answerCallbackQuery("⛔ Faqat rahbariyat"); return; }
    const purpose = ctx.match[1] as ChatPurpose;
    const chatId = Number(ctx.match[2]);
    if (await takenByOtherSchool(who, chatId)) { await ctx.answerCallbackQuery({ text: TAKEN_TEXT, show_alert: true }); return; }
    try {
      const chat = await ctx.api.getChat(chatId);
      const title = "title" in chat && chat.title ? chat.title : String(chatId);
      await linkChat({ chatId, chatType: chat.type, title, purpose, linkedBy: ctx.from.id });
      let extra = "";
      if (purpose === "school") {
        await makeChannelMandatory(ctx.api, chatId, title, who);
        // Majburiy a'zolik ishlashi uchun bot a'zolikni tekshira olishi SHART (kanalда admin bo'lishi).
        let can = false;
        try {
          const me = await ctx.api.getChatMember(chatId, ctx.me.id);
          can = me.status === "administrator" || me.status === "creator" || me.status === "member";
        } catch { can = false; }
        extra = can
          ? "\n\n📢 Bu kanal endi <b>majburiy</b> — o'quvchilar botdan foydalanish uchun unga a'zo bo'lishi shart."
          : "\n\n⚠️ <b>Diqqat:</b> bot bu kanalda a'zolikni tekshira olmayapti (admin emas). Majburiy a'zolik ishlashi uchun botni kanalga <b>ADMIN</b> qiling, so'ng <code>/majburiy</code> bilan tekshiring.";
      }
      await ctx.answerCallbackQuery("✅ Ulandi");
      await ctx.editMessageText(`✅ <b>${esc(title)}</b> ${purpose === "school" ? "maktab kanali" : "ustozlar guruhi"} sifatida ulandi.${extra}`, { parse_mode: "HTML" });
    } catch {
      await ctx.answerCallbackQuery("❌ Chat topilmadi");
    }
  });

  priv.callbackQuery("f:noop", (ctx) => ctx.answerCallbackQuery());

  // /kanal @username — maktab kanalini qo'lda ulash
  priv.command("kanal", async (ctx) => {
    const who = await whoIs(ctx.from!.id);
    if (!isManagement(who)) { await ctx.reply("⛔ Faqat maktab rahbariyati uchun."); return; }
    const arg = (typeof ctx.match === "string" ? ctx.match : "").trim();
    if (!arg) {
      await ctx.reply("Foydalanish: <code>/kanal @kanal_nomi</code> yoki <code>/kanal -100123...</code>\nBot kanalda admin bo'lishi kerak.", { parse_mode: "HTML" });
      return;
    }
    const id = arg.startsWith("@") || arg.startsWith("-") ? arg : `@${arg}`;
    let chat;
    try {
      chat = await ctx.api.getChat(id);
    } catch {
      await ctx.reply(
        "❌ Kanal/guruh topilmadi.\n\n" +
        "• Username to'g'rimi? Masalan: <code>/kanal @maktab3</code>\n" +
        "• Yopiq kanal bo'lsa, username o'rniga uning <b>-100...</b> ID sini yuboring\n" +
        "• Botni avval kanalga <b>admin</b> qilib qo'shing",
        { parse_mode: "HTML" }
      );
      return;
    }
    try {
      const me = await ctx.api.getChatMember(chat.id, ctx.me.id);
      if (me.status !== "administrator" && me.status !== "creator") {
        await ctx.reply(
          `❌ Bot bu kanalda <b>admin emas</b> (holati: <code>${me.status}</code>).\n\n` +
          "Kanal sozlamalari → Administratorlar → botni qo'shing, so'ng qayta <code>/kanal</code> yuboring.",
          { parse_mode: "HTML" }
        );
        return;
      }
    } catch {
      await ctx.reply("❌ Bot a'zolikni tekshira olmadi — botni kanalga <b>admin</b> qilib qo'shganingizni tekshiring.", { parse_mode: "HTML" });
      return;
    }
    if (await takenByOtherSchool(who, chat.id)) { await ctx.reply(TAKEN_TEXT); return; }
    const title = "title" in chat && chat.title ? chat.title : id;
    await linkChat({ chatId: chat.id, chatType: chat.type, title, purpose: "school", linkedBy: ctx.from!.id });
    await makeChannelMandatory(ctx.api, chat.id, title, who);
    await ctx.reply(
      `✅ <b>${esc(title)}</b> maktab kanali sifatida <b>ulandi</b> va <b>MAJBURIY a'zolik</b> yoqildi.\n\n` +
      "O'quvchilar endi unga a'zo bo'lishi shart. Tekshirish uchun: /majburiy",
      { parse_mode: "HTML" }
    );
  });

  // /majburiy — majburiy a'zolik holatini ko'rsatadi va nega ishlamayotganini aytadi (diagnostika)
  priv.command("majburiy", async (ctx) => {
    const who = await whoIs(ctx.from!.id);
    if (!isManagement(who)) { await ctx.reply("⛔ Faqat maktab rahbariyati uchun."); return; }
    const chans = loadSettings().channels.filter((c) => c.maktabId === undefined || sameSchool(who, c.maktabId));
    if (chans.length === 0) {
      await ctx.reply(
        "❌ <b>Hozircha majburiy kanal/guruh YO'Q.</b>\n\n" +
        "Ro'yxat bo'sh — shuning uchun o'quvchilardan a'zolik <b>so'ralmaydi</b>.\n\n" +
        "<b>Qanday qo'shiladi:</b>\n" +
        "1️⃣ Botni kanal/guruhga <b>ADMIN</b> qilib qo'shing\n" +
        "2️⃣ Shu yerda: <code>/kanal @kanal_nomi</code> (yoki <code>/kanal -100...</code>)\n\n" +
        "⚠️ Faqat <b>«maktab kanali»</b> qilib ulangan kanal majburiy bo'ladi. Oddiy «sinf guruhi» majburiy emas.",
        { parse_mode: "HTML" }
      );
      return;
    }
    const lines: string[] = [];
    let okCount = 0;
    for (const ch of chans) {
      try {
        const me = await ctx.api.getChatMember(ch.id, ctx.me.id);
        if (me.status === "administrator" || me.status === "creator") {
          lines.push(`✅ <b>${esc(ch.name)}</b> — bot admin, ishlaydi`);
          okCount++;
        } else if (me.status === "member") {
          lines.push(`⚠️ <b>${esc(ch.name)}</b> — bot a'zo, lekin admin emas (kanal bo'lsa admin shart)`);
          okCount++;
        } else {
          lines.push(`❌ <b>${esc(ch.name)}</b> — bot holati: <code>${me.status}</code> → ISHLAMAYDI`);
        }
      } catch {
        lines.push(`❌ <b>${esc(ch.name)}</b> (<code>${ch.id}</code>) — bot tekshira olmayapti (admin emas/chatdan chiqarilgan) → bu kanal uchun majburiy a'zolik ISHLAMAYDI`);
      }
    }
    await ctx.reply(
      `📋 <b>Majburiy a'zolik holati</b> (${chans.length} ta)\n\n` +
      lines.join("\n") +
      `\n\n━━━━━━━━━━\n` +
      (okCount > 0
        ? "ℹ️ <b>Muhim:</b> majburiy a'zolik faqat oddiy <b>o'quvchilarga</b> ta'sir qiladi. <b>Admin akkaunt doim o'tkaziladi</b> — shuning uchun o'zingiz bilan sinasangiz a'zolik so'ralmaydi. Sinash uchun <b>oddiy o'quvchi akkaunti</b> bilan botga <code>/start</code> bosing."
        : "❗️ Hech bir kanal to'g'ri sozlanmagan — ❌ larni to'g'rilang (botni ADMIN qiling), keyin qayta <code>/kanal</code> qiling."),
      { parse_mode: "HTML" }
    );
  });

  // ── Kutish holatidagi xabarlar (sinfga xabar / kanalga e'lon) ──────────────
  priv.on("message", async (ctx, next) => {
    const s = getF(ctx.from.id);
    const text = ctx.message.text ?? "";
    if (s.type === "idle" || s.type === "att" || text.startsWith("/") || MENU_BUTTONS.has(text)) {
      await next();
      return;
    }
    if (s.type === "cmsg" || s.type === "cmsg_confirm") {
      setF(ctx.from.id, { type: "cmsg_confirm", classId: s.classId, className: s.className, messageId: ctx.message.message_id });
      const groups = await getClassChats(s.classId);
      const students = await studentsOfClass(s.classId);
      const linked = students.filter((x) => isRealTelegramId(x.telegram_id)).length;
      const kb = new InlineKeyboard();
      if (groups.length) kb.text("👥+👤 Guruh va o'quvchilarga", "f:cm:both").row().text("👥 Faqat guruhga", "f:cm:grp").row();
      kb.text("👤 Faqat o'quvchilarga", "f:cm:dm").row().text("❌ Bekor qilish", "f:cancel");
      await ctx.reply(
        `📨 <b>${esc(s.className)}</b> — xabar tayyor.\n\n` +
          `👥 Ulangan guruh: ${groups.length}\n👤 Botga ulangan o'quvchilar: ${linked} / ${students.length}\n\nQayerga yuboramiz?`,
        { parse_mode: "HTML", reply_markup: kb, reply_parameters: { message_id: ctx.message.message_id } }
      );
      return;
    }
    if (s.type === "cpost" || s.type === "cpost_confirm") {
      setF(ctx.from.id, { type: "cpost_confirm", messageId: ctx.message.message_id });
      await ctx.reply("📣 Qayerga yuboramiz?", {
        reply_parameters: { message_id: ctx.message.message_id },
        reply_markup: new InlineKeyboard()
          .text("🏫 Maktab kanali", "f:cp:school").row()
          .text("🏫+👥 Kanal + barcha sinf guruhlari", "f:cp:all").row()
          .text("👨‍🏫 Faqat ustozlar guruhi", "f:cp:teachers").row()
          .text("❌ Bekor qilish", "f:cancel"),
      });
      return;
    }
    await next();
  });
}

async function showTeacherSchedule(ctx: Context, who: Who, day?: number): Promise<void> {
  if (who.kind !== "staff") {
    await ctx.reply("Sizga shaxsiy dars jadvali biriktirilmagan.");
    return;
  }
  const d = day ?? uzDay();
  const text = await teacherTimetableText(who.id, d);
  await ctx.reply(text, {
    parse_mode: "HTML",
    reply_markup: new InlineKeyboard().text(`➡️ ${DAY_NAMES_UZ[nextSchoolDay(d)]}`, `f:les:${nextSchoolDay(d)}`),
  });
}

async function runClassAction(ctx: Context, who: StaffWho, action: "att" | "msg" | "cls", classId: string): Promise<void> {
  const tgId = ctx.from!.id;
  const cls = await queryOne<{ id: string; name: string }>("SELECT id, name FROM classes WHERE id = $1", [classId]);
  if (!cls) { await ctx.reply("Sinf topilmadi."); return; }

  if (action === "att") {
    const students = await studentsOfClass(cls.id);
    if (students.length === 0) { await ctx.reply(`${cls.name} sinfida o'quvchi yo'q.`); return; }
    const date = uzDateStr();
    const existing = await query<{ student_login: string; status: string }>(
      "SELECT student_login, status FROM attendance WHERE class_id::text = $1 AND date = $2::date",
      [cls.id, date]
    );
    const exMap = new Map(existing.map((e) => [e.student_login, e.status]));
    const rev: Record<string, "a" | "l" | "e"> = { absent: "a", late: "l", excused: "e" };
    const marks: Record<string, "a" | "l" | "e"> = {};
    students.forEach((s, i) => {
      const st = exMap.get(s.login);
      if (st && rev[st]) marks[String(i)] = rev[st]!;
    });
    const state: Extract<FState, { type: "att" }> = {
      type: "att",
      classId: cls.id,
      className: cls.name,
      date,
      logins: students.map((s) => s.login),
      names: students.map((s) => s.full_name),
      marks,
    };
    setF(tgId, state);
    await ctx.reply(attText(state) + (existing.length ? "\n\n<i>ℹ️ Bugungi davomat avval kiritilgan — tahrirlayapsiz.</i>" : ""), {
      parse_mode: "HTML",
      reply_markup: attKeyboard(state),
    });
    return;
  }

  if (action === "msg") {
    setF(tgId, { type: "cmsg", classId: cls.id, className: cls.name });
    await ctx.reply(
      `✉️ <b>${esc(cls.name)}</b> sinfiga xabar\n\n` +
        `Xabarni yuboring: matn, rasm, fayl (PDF, Word), video yoki ovozli xabar.\n` +
        `Masalan: uy vazifasi, test fayli, ota-onalar majlisi haqida e'lon.`,
      { parse_mode: "HTML", reply_markup: new InlineKeyboard().text("❌ Bekor qilish", "f:cancel") }
    );
    return;
  }

  // action === "cls" — sinf holati
  const rows = await query<{ full_name: string; telegram_id: number; avg: string | null; absent: number }>(
    `SELECT u.full_name, u.telegram_id,
            (SELECT ROUND(AVG(g.grade)::numeric, 1)::text FROM grades g
              WHERE g.student_login = u.login AND g.created_at >= NOW() - INTERVAL '30 days') AS avg,
            (SELECT COUNT(*) FROM attendance a
              WHERE a.student_login = u.login AND a.status = 'absent'
                AND a.date >= (NOW() - INTERVAL '30 days')::date)::int AS absent
       FROM users u JOIN classes c ON c.name = u.class_name AND c.maktab_id = u.maktab_id
      WHERE c.id::text = $1 ORDER BY u.full_name`,
    [cls.id]
  );
  if (rows.length === 0) { await ctx.reply(`${cls.name} sinfida o'quvchi yo'q.`); return; }
  const linked = rows.filter((r) => isRealTelegramId(r.telegram_id)).length;
  const lines = rows.map(
    (r, i) =>
      `${i + 1}. ${isRealTelegramId(r.telegram_id) ? "🤖" : "⚪"} ${esc(r.full_name)} — ⭐${r.avg ?? "—"}${r.absent ? ` · ❌${r.absent}` : ""}`
  );
  const head =
    `👥 <b>${esc(cls.name)}</b> — ${rows.length} o'quvchi\n` +
    `🤖 Botga ulangan: ${linked} / ${rows.length}\n` +
    `<i>⭐ 30 kunlik o'rtacha baho · ❌ kelmagan kunlar</i>\n\n`;
  const botLink = `https://t.me/${ctx.me.username}`;
  const kb = new InlineKeyboard()
    .url("📤 Botni o'quvchilarga ulashish", `https://t.me/share/url?url=${encodeURIComponent(botLink)}&text=${encodeURIComponent("Maktab botiga ulaning — baholar, davomat va dars jadvali shu yerda!")}`)
    .row()
    .text("✅ Davomat qilish", `f:pick:att:${cls.id}`)
    .text("✉️ Xabar yuborish", `f:pick:msg:${cls.id}`);
  let chunk = head;
  for (const line of lines) {
    if (chunk.length + line.length > 3800) {
      await ctx.reply(chunk, { parse_mode: "HTML" });
      chunk = "";
    }
    chunk += line + "\n";
  }
  await ctx.reply(chunk, { parse_mode: "HTML", reply_markup: kb });
}

// ═══════════════════════════════════════════════════════════════════════════
//  GURUH VA KANALLAR
// ═══════════════════════════════════════════════════════════════════════════

function normClass(s: string): string {
  return s.toLowerCase().replace(/[\s\-–_"'«».]/g, "").replace(/sinf$/, "");
}

// Guruhda "anonim admin" bo'lib yozilsa, Telegram botga haqiqiy odamni emas,
// @GroupAnonymousBot ni ko'rsatadi. Bunday xabar faqat guruh adminidan keladi.
const ANON_ADMIN_BOT_ID = 1087968824;

function isAnonymousAdmin(ctx: Context): boolean {
  return ctx.from?.id === ANON_ADMIN_BOT_ID || (!!ctx.senderChat && ctx.senderChat.id === ctx.chat?.id);
}

export interface GroupAuth {
  ok: boolean;           // guruhni boshqarishga ruxsat bormi
  who: Who | null;       // platformadagi akkaunt (bo'lsa)
  staff: boolean;        // platforma o'qituvchisi / rahbari
  groupAdmin: boolean;   // Telegram guruhining admini yoki egasi
  anonymous: boolean;
  name: string;
}

/** Guruhda kim yozyapti: platforma o'qituvchisi yoki guruh admini/egasi (anonim ham) */
export async function groupAuth(ctx: Context): Promise<GroupAuth> {
  const none: GroupAuth = { ok: false, who: null, staff: false, groupAdmin: false, anonymous: false, name: "" };
  const chat = ctx.chat;
  if (!chat || chat.type === "private") return none;
  if (isAnonymousAdmin(ctx)) {
    return { ok: true, who: null, staff: false, groupAdmin: true, anonymous: true, name: "Guruh admini" };
  }
  if (!ctx.from) return none;
  const who = await whoIs(ctx.from.id);
  let groupAdmin = false;
  try {
    const m = await ctx.api.getChatMember(chat.id, ctx.from.id);
    groupAdmin = m.status === "creator" || m.status === "administrator";
  } catch { /* bot a'zolarni ko'ra olmasa — faqat platforma roli hisoblanadi */ }
  // Boshqa maktab xodimi bu guruhda oddiy a'zo
  const linked = await getLinkedChat(chat.id);
  const staff = isStaffLike(who) && (!linked || sameSchool(who, linked.maktab_id));
  const tgName = [ctx.from.first_name, ctx.from.last_name].filter(Boolean).join(" ");
  return {
    ok: staff || groupAdmin,
    who,
    staff,
    groupAdmin,
    anonymous: false,
    name: staff && who ? staffName(who) : tgName,
  };
}

/** Sinf tugmalari ro'yxatidan klaviatura (g:bind) */
function classKbFrom(list: ClassRef[], withSchool = false): InlineKeyboard {
  const kb = new InlineKeyboard();
  list.slice(0, 60).forEach((c, i) => {
    kb.text(withSchool ? `${c.name} · ${c.school}` : c.name, `g:bind:${c.id}`);
    if (withSchool || i % 4 === 3) kb.row();
  });
  return kb;
}

/** Guruhni ulash uchun tanlov klaviaturasi.
 *  Bir nechta maktab bo'lsa — AVVAL maktab tanlanadi (g:sch), keyin shu maktab sinflari.
 *  Shunda turli maktablarning bir xil nomli sinflari (8-A) chalkashmaydi. */
async function classPicker(auth: GroupAuth): Promise<InlineKeyboard | null> {
  // Maktab xodimi — faqat o'z maktabi sinflari, to'g'ridan-to'g'ri
  if (!auth.groupAdmin && auth.who && auth.who.maktab_id !== null) {
    const mine = await classesFor(auth.who);
    return mine.length ? classKbFrom(mine) : null;
  }
  // Maktablar sonini MAKTABLAR jadvalidan olamiz (sinflarning maktab_id si bo'yicha emas).
  // Shunda 2+ maktab bo'lsa — sinflar qanday taqsimlangandan qat'i nazar, avval maktab so'raladi.
  const schoolRows = await query<{ id: number; nom: string }>(
    "SELECT id, nom FROM maktablar WHERE deleted_at IS NULL ORDER BY nom"
  ).catch(() => [] as { id: number; nom: string }[]);
  if (schoolRows.length >= 2) {
    const kb = new InlineKeyboard();
    schoolRows.forEach((s, i) => { kb.text(`🏫 ${s.nom || `${s.id}-maktab`}`, `g:sch:${s.id}`); if (i % 2 === 1) kb.row(); });
    return kb;
  }
  // Bitta (yoki nol) maktab — to'g'ridan-to'g'ri sinflar
  const all = await classesOfSchool(null);
  return all.length ? classKbFrom(all) : null;
}


const NO_CLASSES_TEXT =
  "Saytda hali birorta sinf yaratilmagan. Admin saytga kirib, <b>Sinflar</b> bo'limida sinf qo'shsin, keyin /boglash yozing.";

function registerGroup(group: Composer<Context>): void {
  // Bot guruh/kanalga qo'shildi yoki chiqarildi
  group.on("my_chat_member", async (ctx) => {
    const upd = ctx.myChatMember;
    const chat = upd.chat;
    const newStatus = upd.new_chat_member.status;
    const oldStatus = upd.old_chat_member.status;
    const title = "title" in chat && chat.title ? chat.title : String(chat.id);

    if (newStatus === "left" || newStatus === "kicked") {
      await unlinkChat(chat.id).catch(() => {});
      return;
    }
    const wasOut = oldStatus === "left" || oldStatus === "kicked";

    if (chat.type === "channel") {
      if (newStatus !== "administrator") return;
      const adder = upd.from?.id ?? 0;
      const who = adder ? await whoIs(adder) : null;
      // Rahbariyat yoki admin qo'shgan bo'lsa — DARHOL maktab kanali qilib ulaymiz
      // va majburiy a'zolik qilamiz (tugma yo'qolib qolmasin — ko'p odam shunda uzilib qolardi).
      if (isManagement(who)) {
        if (await takenByOtherSchool(who, chat.id)) return;
        await linkChat({ chatId: chat.id, chatType: chat.type, title, purpose: "school", linkedBy: adder }).catch(() => {});
        await makeChannelMandatory(ctx.api, chat.id, title, who).catch(() => {});
        if (adder) {
          await ctx.api
            .sendMessage(
              adder,
              `✅ <b>${esc(title)}</b> maktab kanali sifatida <b>ulandi</b> va <b>MAJBURIY a'zolik</b> qilib belgilandi.\n\nTekshirish: /majburiy`,
              { parse_mode: "HTML" }
            )
            .catch(() => {});
        }
        return;
      }
      // Qo'shgan odam tanilmadi — super-adminga tasdiqlash tugmasini yuboramiz
      if (ADMIN_ID) {
        await ctx.api
          .sendMessage(
            ADMIN_ID,
            `📢 Bot <b>${esc(title)}</b> kanaliga admin qilindi.\n\nUni maktab kanali sifatida ulaymi? Ulansa, saytdagi e'lonlar shu kanalga chiqadi va u majburiy a'zolik bo'ladi.`,
            {
              parse_mode: "HTML",
              reply_markup: new InlineKeyboard().text("🏫 Ha, maktab kanali", `f:lnk:school:${chat.id}`).row().text("❌ Yo'q", "f:noop"),
            }
          )
          .catch(() => {});
      }
      return;
    }

    // Guruhga qo'shildi yoki admin qilindi — ulanmagan bo'lsa, darhol sinf so'raymiz
    const promoted = newStatus === "administrator" && oldStatus !== "administrator";
    if (!wasOut && !promoted) return;
    if (await getLinkedChat(chat.id)) return;
    const kb = await classPicker({ ok: true, who: null, staff: false, groupAdmin: true, anonymous: false, name: "" });
    await ctx.reply(
      `👋 Assalomu alaykum! Men maktab platformasi botiman.\n\n` +
        (kb
          ? `<b>Bu guruh qaysi sinfniki?</b> Guruh admini yoki o'qituvchi tanlasin — avval maktab, so'ng sinf 👇`
          : NO_CLASSES_TEXT) +
        `\n\nUlangandan keyin: har kuni ertalab dars jadvali 📅, tug'ilgan kun tabriklari 🎂, haftalik reyting 🏆, o'qituvchi xabarlari ✉️ va 🎮 "Bilimlar jangi" o'yini.`,
      { parse_mode: "HTML", reply_markup: kb ?? undefined }
    ).catch(() => {});
  });

  // Supergroup'ga aylanganda chat ID o'zgaradi
  group.on("message:migrate_to_chat_id", async (ctx) => {
    const newId = ctx.message.migrate_to_chat_id;
    await query("UPDATE tg_chats SET chat_id = $2, chat_type = 'supergroup' WHERE chat_id = $1", [ctx.chat.id, newId]).catch(() => {});
  });

  // Guruhga yangi a'zo qo'shildi — botga ulanish havolasi
  group.on("message:new_chat_members", async (ctx) => {
    const linked = await getLinkedChat(ctx.chat.id);
    if (!linked || linked.purpose !== "class") return;
    const people = ctx.message.new_chat_members.filter((m) => !m.is_bot);
    if (people.length === 0) return;
    const names = people.map((p) => esc(p.first_name)).join(", ");
    await ctx.reply(
      `👋 Xush kelibsiz, ${names}!\n\nBaholaringiz, davomat va dars jadvalini shaxsiy xabarda olish uchun botga ulaning 👇`,
      {
        parse_mode: "HTML",
        reply_markup: new InlineKeyboard().url("🤖 Botga ulanish", `https://t.me/${ctx.me.username}?start=sinf`),
      }
    ).catch(() => {});
  });

  group.command(["start", "yordam", "help"], async (ctx) => {
    const linked = await getLinkedChat(ctx.chat.id);
    const status = linked
      ? `✅ Bu guruh ulangan: <b>${linked.purpose === "class" ? "sinf guruhi" : linked.purpose === "school" ? "maktab guruhi" : linked.purpose === "tuman" ? "tuman davomat guruhi" : "ustozlar guruhi"}</b>`
      : "⚪ Bu guruh hali ulanmagan. Guruh admini yoki o'qituvchi /boglash yozsin.";
    await ctx.reply(
      `${status}\n\n/jadval — bugungi darslar\n/reyting — haftalik reyting\n/natija — o'yindagi hisob\n/oyin, /boglash, /uzish, /sozlamalar — guruh adminlari va o'qituvchilar uchun`,
      {
        parse_mode: "HTML",
        reply_markup: new InlineKeyboard().url("🤖 Shaxsiy botga o'tish", `https://t.me/${ctx.me.username}?start=grp`),
      }
    );
  });

  group.command("boglash", async (ctx) => {
    const auth = await groupAuth(ctx);
    if (!auth.ok) {
      await ctx.reply("⛔ Guruhni faqat shu guruhning admini (yoki egasi) yoki maktab o'qituvchisi ulay oladi.");
      return;
    }
    const title = "title" in ctx.chat && ctx.chat.title ? ctx.chat.title : String(ctx.chat.id);
    const arg = (typeof ctx.match === "string" ? ctx.match : "").trim();
    const a = normClass(arg);
    const by = ctx.from && !auth.anonymous ? ctx.from.id : null;

    // #7: butun tuman uchun yagona "kunlik davomat" guruhi — barcha maktablarning
    //     kunlik Face ID davomati (08:00 / 10:00 / 14:30 va hisobot fayli) shu guruhga tushadi.
    const argLow = arg.toLowerCase().replace(/\s+/g, "");
    if (argLow === "tuman" || argLow === "davomat" || argLow === "tumandavomat") {
      if (!(auth.groupAdmin || isManagement(auth.who))) {
        await ctx.reply("⛔ Tuman davomat guruhini faqat guruh admini yoki maktab rahbariyati ulay oladi.");
        return;
      }
      await linkChat({ chatId: ctx.chat.id, chatType: ctx.chat.type, title, purpose: "tuman", linkedBy: by });
      await ctx.reply(
        "✅ Guruh <b>tuman kunlik davomat guruhi</b> sifatida ulandi.\n\n" +
        "Barcha maktablarning kunlik Face ID davomati (08:00 / 10:00 / 14:30 xulosalari va hisobot fayli) shu guruhga avtomatik, maktab nomi bilan tushadi.",
        { parse_mode: "HTML" }
      );
      await notifyLinked(ctx, title, "tuman davomat guruhi", null, auth);
      return;
    }

    // Maktab / ustozlar guruhi — ichki e'lonlar keladi, shuning uchun faqat maktab xodimi
    if (a === "maktab" || a === "ustozlar" || a === "oqituvchilar" || a === "o'qituvchilar") {
      const purpose: ChatPurpose = a === "maktab" ? "school" : "teachers";
      const allowed = purpose === "school" ? isManagement(auth.who) : auth.staff;
      if (!allowed) {
        await ctx.reply("⛔ Maktab/ustozlar guruhini faqat botga ulangan maktab xodimi ulay oladi (ichki e'lonlar keladi).");
        return;
      }
      await linkChat({ chatId: ctx.chat.id, chatType: ctx.chat.type, title, purpose, linkedBy: by });
      await ctx.reply(`✅ Guruh <b>${purpose === "school" ? "maktab umumiy guruhi" : "ustozlar guruhi"}</b> sifatida ulandi.`, { parse_mode: "HTML" });
      await notifyLinked(ctx, title, purpose === "school" ? "maktab guruhi" : "ustozlar guruhi", null, auth);
      return;
    }

    let classId: string | null = null;
    if (a) {
      const mine = auth.who?.maktab_id ?? null;
      const all = await classesOfSchool(auth.staff ? mine : null);
      if (all.length === 0) { await ctx.reply(NO_CLASSES_TEXT, { parse_mode: "HTML" }); return; }
      const found = all.filter((c) => normClass(c.name) === a);
      if (found.length === 0) {
        const kb = await classPicker(auth);
        await ctx.reply(`❌ "${esc(arg)}" sinfi topilmadi. Ro'yxatdan tanlang 👇`, { parse_mode: "HTML", reply_markup: kb ?? undefined });
        return;
      }
      if (found.length > 1) {
        await ctx.reply(`"${esc(arg)}" sinfi bir nechta maktabda bor. Qaysi biri? 👇`, { parse_mode: "HTML", reply_markup: classKbFrom(found, true) });
        return;
      }
      classId = found[0]!.id;
    } else if (!auth.groupAdmin && auth.who?.kind === "staff" && auth.who.class_id) {
      classId = auth.who.class_id;
    }

    if (!classId) {
      const kb = await classPicker(auth);
      if (!kb) { await ctx.reply(NO_CLASSES_TEXT, { parse_mode: "HTML" }); return; }
      await ctx.reply("<b>Bu guruh qaysi sinfniki?</b> Tanlang (avval maktab, so'ng sinf) 👇", { parse_mode: "HTML", reply_markup: kb });
      return;
    }
    if (!(await mayBindClass(auth, classId))) { await ctx.reply("⛔ Bu sinf sizga biriktirilmagan."); return; }
    await bindClass(ctx, classId, title, auth);
  });

  group.callbackQuery(/^g:bind:(.+)$/, async (ctx) => {
    const auth = await groupAuth(ctx);
    const classId = ctx.match[1]!;
    if (!auth.ok || !(await mayBindClass(auth, classId))) {
      await ctx.answerCallbackQuery({ text: "⛔ Faqat guruh admini yoki shu sinf o'qituvchisi tanlay oladi", show_alert: true });
      return;
    }
    await ctx.answerCallbackQuery("✅");
    await ctx.deleteMessage().catch(() => {});
    const title = ctx.chat && "title" in ctx.chat && ctx.chat.title ? ctx.chat.title : "";
    await bindClass(ctx, classId, title, auth);
  });

  // Maktab tanlandi → shu maktab sinflari ko'rsatiladi
  group.callbackQuery(/^g:sch:(\d+)$/, async (ctx) => {
    const mid = Number(ctx.match[1]);
    await ctx.answerCallbackQuery().catch(() => {});
    const classes = await classesOfSchool(mid);
    if (classes.length === 0) {
      await ctx.editMessageText(
        "Bu maktabda hali sinf yo'q (yoki sinflar boshqa maktabga biriktirilgan). Saytda <b>Sinflar</b> bo'limida shu maktabga sinf qo'shing.",
        { parse_mode: "HTML", reply_markup: new InlineKeyboard().text("⬅️ Boshqa maktab", "g:schback") }
      ).catch(() => {});
      return;
    }
    const kb = classKbFrom(classes);
    kb.row().text("⬅️ Boshqa maktab", "g:schback");
    await ctx.editMessageText("<b>Qaysi sinf?</b> Tanlang 👇", { parse_mode: "HTML", reply_markup: kb })
      .catch(async () => { await ctx.editMessageReplyMarkup({ reply_markup: kb }).catch(() => {}); });
  });

  // "Boshqa maktab" → maktab tanlashga qaytish
  group.callbackQuery("g:schback", async (ctx) => {
    const kb = await classPicker({ ok: true, who: null, staff: false, groupAdmin: true, anonymous: false, name: "" });
    await ctx.answerCallbackQuery().catch(() => {});
    if (!kb) { await ctx.editMessageText(NO_CLASSES_TEXT, { parse_mode: "HTML" }).catch(() => {}); return; }
    await ctx.editMessageText("<b>Bu guruh qaysi maktabniki?</b> Tanlang 👇", { parse_mode: "HTML", reply_markup: kb })
      .catch(async () => { await ctx.editMessageReplyMarkup({ reply_markup: kb }).catch(() => {}); });
  });

  group.command("uzish", async (ctx) => {
    const auth = await groupAuth(ctx);
    if (!auth.ok) { await ctx.reply("⛔ Faqat guruh admini yoki o'qituvchi."); return; }
    await unlinkChat(ctx.chat.id);
    await ctx.reply("✅ Guruh platformadan uzildi. Avtomatik xabarlar endi kelmaydi. Qayta ulash: /boglash");
  });

  group.command("jadval", async (ctx) => {
    const linked = await getLinkedChat(ctx.chat.id);
    if (!linked?.class_id) { await ctx.reply("Bu guruh sinfga ulanmagan. O'qituvchi /boglash yozsin."); return; }
    const cls = await queryOne<{ name: string }>("SELECT name FROM classes WHERE id = $1", [linked.class_id]);
    const d = uzDay();
    const text = await classTimetableText(linked.class_id, cls?.name ?? "", d);
    await ctx.reply(text, {
      parse_mode: "HTML",
      reply_markup: new InlineKeyboard().text(`➡️ ${DAY_NAMES_UZ[nextSchoolDay(d)]}`, `g:tt:${nextSchoolDay(d)}`),
    });
  });

  group.callbackQuery(/^g:tt:(\d)$/, async (ctx) => {
    await ctx.answerCallbackQuery();
    if (!ctx.chat) return;
    const linked = await getLinkedChat(ctx.chat.id);
    if (!linked?.class_id) return;
    const cls = await queryOne<{ name: string }>("SELECT name FROM classes WHERE id = $1", [linked.class_id]);
    const d = Number(ctx.match[1]);
    const text = await classTimetableText(linked.class_id, cls?.name ?? "", d);
    await ctx.editMessageText(text, {
      parse_mode: "HTML",
      reply_markup: new InlineKeyboard().text(`➡️ ${DAY_NAMES_UZ[nextSchoolDay(d)]}`, `g:tt:${nextSchoolDay(d)}`),
    }).catch(() => {});
  });

  group.command("reyting", async (ctx) => {
    const linked = await getLinkedChat(ctx.chat.id);
    if (linked?.class_id) {
      const cls = await queryOne<{ name: string }>("SELECT name FROM classes WHERE id = $1", [linked.class_id]);
      const rows = await weeklyTop(linked.maktab_id, cls?.name ?? "", 10);
      await ctx.reply(
        `🏆 <b>${esc(cls?.name ?? "")} — haftalik TOP-10</b>\n\n` + (rows.length ? topListText(rows, false) : "Bu hafta hali baho qo'yilmagan."),
        { parse_mode: "HTML" }
      );
      return;
    }
    if (!linked) { await ctx.reply("Bu guruh ulanmagan. O'qituvchi /boglash yozsin."); return; }
    const rows = await weeklyTop(linked.purpose === "tuman" ? null : linked.maktab_id, null, 10);
    await ctx.reply(`🏆 <b>${linked.purpose === "tuman" ? "Tuman" : "Maktab"} — haftalik TOP-10</b>\n\n` + (rows.length ? topListText(rows, true) : "Bu hafta hali baho qo'yilmagan."), {
      parse_mode: "HTML",
    });
  });

  const settingsKb = (s: LinkedChat["settings"]) => {
    const on = (v: boolean | undefined) => (v === false ? "⚪" : "✅");
    return new InlineKeyboard()
      .text(`${on(s.morning_schedule)} Ertalabki dars jadvali`, "g:set:morning_schedule").row()
      .text(`${on(s.birthdays)} Tug'ilgan kun tabriklari`, "g:set:birthdays").row()
      .text(`${on(s.weekly_top)} Haftalik reyting (shanba)`, "g:set:weekly_top");
  };

  group.command("sozlamalar", async (ctx) => {
    const auth = await groupAuth(ctx);
    if (!auth.ok) { await ctx.reply("⛔ Faqat guruh admini yoki o'qituvchi."); return; }
    const linked = await getLinkedChat(ctx.chat.id);
    if (!linked) { await ctx.reply("Avval guruhni ulang: /boglash"); return; }
    await ctx.reply("⚙️ <b>Avtomatik xabarlar</b>\nYoqish/o'chirish uchun bosing:", { parse_mode: "HTML", reply_markup: settingsKb(linked.settings ?? {}) });
  });

  group.callbackQuery(/^g:set:(morning_schedule|birthdays|weekly_top)$/, async (ctx) => {
    const auth = await groupAuth(ctx);
    if (!auth.ok || !ctx.chat) { await ctx.answerCallbackQuery({ text: "⛔ Faqat guruh admini yoki o'qituvchi", show_alert: true }); return; }
    const linked = await getLinkedChat(ctx.chat.id);
    if (!linked) { await ctx.answerCallbackQuery(); return; }
    const key = ctx.match[1] as "morning_schedule" | "birthdays" | "weekly_top";
    const cur = (linked.settings ?? {})[key] !== false;
    await updateChatSettings(ctx.chat.id, { [key]: !cur });
    await ctx.answerCallbackQuery(cur ? "O'chirildi" : "Yoqildi");
    await ctx.editMessageReplyMarkup({ reply_markup: settingsKb({ ...(linked.settings ?? {}), [key]: !cur }) }).catch(() => {});
  });

  // Qolgan barcha guruh xabarlari — e'tiborsiz (spam qilmaymiz)
}

async function mayBindClass(auth: GroupAuth, classId: string): Promise<boolean> {
  if (auth.groupAdmin) return true;
  return !!auth.who && (await canUseClass(auth.who, classId));
}

/** Maktab adminiga va sinf rahbariga: "guruh ulandi" + ✖️ Uzish tugmasi (nazorat uchun) */
async function notifyLinked(ctx: Context, title: string, target: string, classId: string | null, auth: GroupAuth): Promise<void> {
  if (!ctx.chat) return;
  const chatId = ctx.chat.id;
  const byWho = auth.staff ? `${esc(auth.name)} (o'qituvchi)` : auth.anonymous ? "anonim guruh admini" : `${esc(auth.name)} (guruh admini)`;
  const text = `🔗 <b>Guruh ulandi</b>\n\n👥 «${esc(title)}» → <b>${esc(target)}</b>\n👤 Ulagan: ${byWho}\n\nNotanish guruh bo'lsa — uzib qo'ying.`;
  const kb = { inline_keyboard: [[{ text: "✖️ Uzish", callback_data: `f:unl:${chatId}` }]] };
  const targets = new Set<number>();
  if (ADMIN_ID > 0) targets.add(ADMIN_ID);
  if (classId) {
    const heads = await query<{ telegram_id: number }>(
      "SELECT telegram_id FROM staff WHERE class_id = $1 AND telegram_id IS NOT NULL",
      [classId]
    ).catch(() => [] as { telegram_id: number }[]);
    heads.forEach((h) => targets.add(Number(h.telegram_id)));
  }
  if (ctx.from && !auth.anonymous) targets.delete(ctx.from.id); // o'zi ulagan bo'lsa — o'ziga yubormaymiz
  for (const t of targets) await sendToChat(t, text, { reply_markup: kb });
}

async function bindClass(ctx: Context, classId: string, title: string, auth: GroupAuth): Promise<void> {
  const cls = await queryOne<{ name: string }>("SELECT name FROM classes WHERE id = $1", [classId]);
  if (!cls || !ctx.chat) return;
  const by = ctx.from && !auth.anonymous ? ctx.from.id : null;
  await linkChat({ chatId: ctx.chat.id, chatType: ctx.chat.type, title, purpose: "class", classId, linkedBy: by });
  await ctx.reply(
    `✅ Guruh <b>${esc(cls.name)}</b> sinfiga ulandi!\n\n` +
      `Endi bu yerga avtomatik keladi:\n📅 har kuni 7:05 da dars jadvali\n🎂 tug'ilgan kun tabriklari\n🏆 shanba kuni haftalik reyting\n✉️ o'qituvchilar xabarlari\n\n` +
      `🎮 <b>/oyin</b> — "Bilimlar jangi" o'yinini boshlash\n` +
      `⚙️ /sozlamalar — avtomatik xabarlarni yoqish/o'chirish`,
    {
      parse_mode: "HTML",
      reply_markup: new InlineKeyboard().url("🤖 O'quvchilar: botga ulaning", `https://t.me/${ctx.me.username}?start=sinf`),
    }
  );
  await notifyLinked(ctx, title, `${cls.name} sinfi`, classId, auth);
}

// ═══════════════════════════════════════════════════════════════════════════
//  REJALASHTIRILGAN XABARLAR (O'zbekiston vaqti)
// ═══════════════════════════════════════════════════════════════════════════

function inWindow(hour: number, min: number, h: number, m: number, width = 15): boolean {
  const now = hour * 60 + min;
  const start = h * 60 + m;
  return now >= start && now < start + width;
}

function startScheduler(): void {
  let running = false;
  setInterval(async () => {
    if (running) return;
    running = true;
    try {
      const { hour, min } = uzHourMin();
      const day = uzDay();
      const date = uzDateStr();
      const schoolDay = day >= 1 && day <= 6;

      if (schoolDay && inWindow(hour, min, 7, 0) && (await claimJob(`teacher-morning:${date}`))) {
        await jobTeacherSchedules(day);
      }
      if (schoolDay && inWindow(hour, min, 7, 5) && (await claimJob(`cls-morning:${date}`))) {
        await jobMorningSchedules(day);
      }
      if (inWindow(hour, min, 8, 0) && (await claimJob(`bday:${date}`))) {
        await jobBirthdays();
      }
      if (schoolDay && inWindow(hour, min, 15, 30) && (await claimJob(`att-remind:${date}`))) {
        await jobAttendanceReminder(date);
      }
      // Face ID — har MAKTAB uchun alohida ishlaydi (ko'p-maktab).
      // Faol maktablar; bo'lmasa/jadval bo'sh bo'lsa — 3-maktab (standart).
      const faceSchools = async (): Promise<number[]> => {
        const rows = await query<{ id: number }>("SELECT id FROM maktablar WHERE is_active ORDER BY id").catch(() => [] as { id: number }[]);
        return rows.length ? rows.map((r) => r.id) : [3];
      };
      // 08:00: darslar boshlandi, maktab guruhiga kelganlar soni (qisqa snapshot)
      if (schoolDay && inWindow(hour, min, 8, 0)) {
        for (const mid of await faceSchools()) {
          if (await claimJob(`faceid-arrived:${date}:${mid}`)) {
            await faceidArrivedCount(mid).catch((err) => logger.warn({ err, mid }, "faceid 08:00 kelganlar soni"));
          }
        }
      }
      // 10:00: to'liq xulosa (keldi/kech/sababli/sababsiz) + muntazam kelmaydiganlar
      if (schoolDay && inWindow(hour, min, 10, 0)) {
        for (const mid of await faceSchools()) {
          if (await claimJob(`faceid-summary:${date}:${mid}`)) {
            await faceidGroupSummary(mid).catch((err) => logger.warn({ err, mid }, "faceid 10:00 to'liq xulosa"));
            await faceidUnexcusedNotify(mid).catch((err) => logger.warn({ err, mid }, "faceid sababsizlar (o'qituvchilarga)"));
            await faceidChronicNotify(mid).catch((err) => logger.warn({ err, mid }, "faceid muntazam kelmaydiganlar"));
          }
        }
      }
      // 14:30: kun yakuni (ketgan/qochgan/javob so'ragan) + kunlik arxiv (Word) Telegramga
      if (schoolDay && inWindow(hour, min, 14, 30)) {
        for (const mid of await faceSchools()) {
          if (await claimJob(`faceid-departures:${date}:${mid}`)) {
            await faceidDepartureSummary(mid).catch((err) => logger.warn({ err, mid }, "faceid 14:30 kun yakuni"));
            await faceidArchiveToTelegram(mid).catch((err) => logger.warn({ err, mid }, "faceid kunlik arxiv"));
          }
        }
      }
      // #11: har kuni 14:40 da — chorakda 36 soat chegarasidan o'tganlarni tekshirish
      if (schoolDay && inWindow(hour, min, 14, 40)) {
        for (const mid of await faceSchools()) {
          if (await claimJob(`faceid-hourlimit:${date}:${mid}`)) {
            await checkHourLimits(mid).catch((err) => logger.warn({ err, mid }, "faceid 36 soat chegara"));
          }
        }
      }
      if (day === 6 && inWindow(hour, min, 16, 0) && (await claimJob(`weekly:${date}`))) {
        await jobWeeklyTop();
      }
      // #4: har kuni 03:10 da — 15 kundan oshган arxiv maktablarni butunlay o'chirish
      if (inWindow(hour, min, 3, 10) && (await claimJob(`purge-schools:${date}`))) {
        await purgeExpiredSchools().catch((err) => logger.warn({ err }, "arxiv maktablarni tozalash"));
      }
    } catch (err) {
      logger.error({ err }, "Rejalashtirilgan Telegram xabarida xato");
    } finally {
      running = false;
    }
  }, 60 * 1000);
}

/** O'qituvchiga bugungi darslari; darsi yo'q odam bezovta qilinmaydi */
async function jobTeacherSchedules(day: number): Promise<void> {
  const teachers = await query<{ id: string; full_name: string; telegram_id: number }>(
    `SELECT id, full_name, telegram_id FROM staff s
      WHERE telegram_id IS NOT NULL AND EXISTS (SELECT 1 FROM timetable t WHERE t.teacher_id = s.id AND t.day_of_week = $1)`, [day]);
  for (const t of teachers) {
    const kb = new InlineKeyboard().text("📆 Ertangi jadval", `f:les:${nextSchoolDay(day)}`);
    if (WEBSITE_URL) kb.row().url("🌐 Platforma", `${WEBSITE_URL}/dars-jadvali`);
    await sendToChat(
      t.telegram_id,
      `☀️ <b>Xayrli tong, ${esc(t.full_name.split(" ")[1] ?? t.full_name)}!</b>\n\n${await teacherTimetableText(t.id, day)}`,
      { reply_markup: kb }
    );
    await sleep(60);
  }
  logger.info({ count: teachers.length }, "O'qituvchilarga ertalabki jadval yuborildi");
}

async function jobMorningSchedules(day: number): Promise<void> {
  const chats = await getChatsByPurpose("class");
  let sent = 0;
  for (const chat of chats) {
    if (!chat.class_id || chat.settings?.morning_schedule === false) continue;
    const cls = await queryOne<{ name: string }>("SELECT name FROM classes WHERE id = $1", [chat.class_id]);
    if (!cls) continue;
    // Bu kunga jadval kiritilmagan bo'lsa, guruhni bezovta qilmaymiz
    if (!(await queryOne("SELECT 1 FROM timetable WHERE class_id = $1 AND day_of_week = $2 LIMIT 1", [chat.class_id, day]))) continue;
    const text = await classTimetableText(chat.class_id, cls.name, day);
    sent++;
    await sendToChat(chat.chat_id, `☀️ <b>Xayrli tong!</b>\n\n${text}\n\nBugun ham omad! 💪`);
    await sleep(80);
  }
  logger.info({ count: sent }, "Sinf guruhlariga ertalabki jadval yuborildi");
}

async function jobBirthdays(): Promise<void> {
  const md = uzDateStr().slice(5); // MM-DD
  const students = await query<{ full_name: string; class_id: string | null; telegram_id: number }>(
    `SELECT u.full_name, c.id AS class_id, u.telegram_id
       FROM users u LEFT JOIN classes c ON c.name = u.class_name AND c.maktab_id = u.maktab_id
      WHERE u.birthday IS NOT NULL AND to_char(u.birthday, 'MM-DD') = $1`,
    [md]
  );
  const staff = await query<{ full_name: string; telegram_id: number | null; maktab_id: number | null }>(
    "SELECT full_name, telegram_id, maktab_id FROM staff WHERE birthday IS NOT NULL AND to_char(birthday, 'MM-DD') = $1",
    [md]
  );
  if (students.length === 0 && staff.length === 0) return;

  // O'quvchilar → sinf guruhi + shaxsiy tabrik
  const byClass = new Map<string, string[]>();
  for (const s of students) {
    if (s.class_id) byClass.set(s.class_id, [...(byClass.get(s.class_id) ?? []), s.full_name]);
    if (isRealTelegramId(s.telegram_id)) {
      await sendToChat(s.telegram_id, `🎂 <b>Tug'ilgan kuningiz bilan, ${esc(s.full_name.split(" ")[1] ?? s.full_name)}!</b>\n\nMaktabingiz sizni chin dildan tabriklaydi. Bilim, omad va quvonch tilaymiz! 🎉`);
    }
  }
  const classChats = await getChatsByPurpose("class");
  for (const chat of classChats) {
    if (!chat.class_id || chat.settings?.birthdays === false) continue;
    const names = byClass.get(chat.class_id);
    if (!names?.length) continue;
    await sendToChat(
      chat.chat_id,
      `🎉 <b>Bugun tug'ilgan kun!</b>\n\n${names.map((n) => `🎂 ${esc(n)}`).join("\n")}\n\nSinfdoshlar, tabriklashni unutmang! 🥳`
    );
    await sleep(80);
  }

  // Xodimlar → ustozlar guruhi
  if (staff.length) {
    for (const chat of await getChatsByPurpose("teachers")) {
      const colleagues = staff.filter((s) => s.maktab_id === chat.maktab_id);
      if (colleagues.length === 0) continue;
      await sendToChat(chat.chat_id, `🎉 <b>Bugun hamkasbimizning tug'ilgan kuni!</b>\n\n${colleagues.map((s) => `💐 ${esc(s.full_name)}`).join("\n")}`);
    }
    for (const s of staff) {
      if (s.telegram_id) await sendToChat(s.telegram_id, `💐 <b>Tug'ilgan kuningiz muborak, ${esc(s.full_name)}!</b>\n\nJamoamiz sizga sog'lik va zafarlar tilaydi.`);
    }
  }
}

async function jobAttendanceReminder(date: string): Promise<void> {
  const heads = await query<{ telegram_id: number; class_id: string; class_name: string; full_name: string }>(
    `SELECT s.telegram_id, s.class_id, c.name AS class_name, s.full_name
       FROM staff s JOIN classes c ON c.id = s.class_id
      WHERE s.telegram_id IS NOT NULL
        AND NOT EXISTS (SELECT 1 FROM attendance a WHERE a.class_id::text = s.class_id::text AND a.date = $1::date)
        AND EXISTS (SELECT 1 FROM users u WHERE u.class_name = c.name AND u.maktab_id = c.maktab_id)`,
    [date]
  );
  for (const h of heads) {
    await sendToChat(h.telegram_id, `⏰ <b>${esc(h.class_name)}</b> sinfining bugungi davomati hali belgilanmagan.\n\n1 daqiqada belgilab qo'yasizmi?`, {
      reply_markup: { inline_keyboard: [[{ text: "✅ Davomat qilish", callback_data: `f:pick:att:${h.class_id}` }]] },
    });
    await sleep(60);
  }
}

async function jobWeeklyTop(): Promise<void> {
  for (const chat of await getChatsByPurpose("school")) {
    const top = await weeklyTop(chat.maktab_id, null, 10);
    if (top.length === 0) continue;
    const bestClasses = await query<{ class_name: string; avg: string }>(
      `SELECT u.class_name, ROUND(AVG(g.grade)::numeric, 2)::text AS avg
         FROM grades g JOIN users u ON u.login = g.student_login
        WHERE g.created_at >= NOW() - INTERVAL '7 days' AND u.maktab_id = $1
        GROUP BY u.class_name HAVING COUNT(*) >= 10
        ORDER BY AVG(g.grade) DESC LIMIT 3`, [chat.maktab_id]
    );
    await sendToChat(chat.chat_id,
      `🏆 <b>Haftaning eng yaxshi o'quvchilari</b>\n\n${topListText(top, true)}` +
      (bestClasses.length
        ? `\n\n🏫 <b>Eng kuchli sinflar</b> (o'rtacha baho)\n` + bestClasses.map((c, i) => `${rankIcon(i)} ${esc(c.class_name)} — ⭐${c.avg}`).join("\n")
        : "") +
      `\n\n<i>Ball: 5 → 3, 4 → 2, 3 → 1. Yangi hafta — yangi imkoniyat!</i>`);
    await sleep(80);
  }
  for (const chat of await getChatsByPurpose("class")) {
    if (!chat.class_id || chat.settings?.weekly_top === false) continue;
    const cls = await queryOne<{ name: string }>("SELECT name FROM classes WHERE id = $1", [chat.class_id]);
    if (!cls) continue;
    const rows = await weeklyTop(chat.maktab_id, cls.name, 5);
    if (rows.length === 0) continue;
    await sendToChat(chat.chat_id, `🏆 <b>${esc(cls.name)} — haftaning TOP-5</b>\n\n${topListText(rows, false)}\n\nTabriklaymiz! 👏`);
    await sleep(80);
  }
}
