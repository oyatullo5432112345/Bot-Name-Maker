// Bot menyulari: tugmalar, rolga mos klaviatura va yordam matni.
import { InlineKeyboard, Keyboard, type Context } from "grammy";
import { query } from "../lib/db.js";
import { esc } from "../lib/tg-shared.js";
import { isManagement, staffName, whoIs, type Who } from "./who.js";

export let WEBSITE_URL = "";
export const setWebsiteUrl = (url: string): void => { WEBSITE_URL = url.replace(/\/$/, ""); };

// Menyu tugmalari (reply keyboard)
export const B = {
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

/** Maktab tugmalari (bosh admin uchun): bitta ro'yxatga hamma maktab sinflari sig'maydi */
export async function schoolsKeyboard(prefix: string): Promise<InlineKeyboard> {
  const kb = new InlineKeyboard();
  const schools = await query<{ id: number; nom: string }>("SELECT id, nom FROM maktablar WHERE deleted_at IS NULL ORDER BY id");
  schools.forEach((s, i) => { kb.text(`🏫 ${s.nom || `${s.id}-maktab`}`, `${prefix}:${s.id}`); if (i % 2 === 1) kb.row(); });
  return kb;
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

export function helpText(who: Who | null): string {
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
