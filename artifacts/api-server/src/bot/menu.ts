// Bot menyulari: tugmalar, rolga mos klaviatura va yordam matni.
import { InlineKeyboard, Keyboard, type Context } from "grammy";
import { query } from "../lib/db.js";
import { siteUrl } from "../lib/site-url.js";
import { esc } from "../lib/tg-shared.js";
import { ulanmaganlar } from "../modules/students/guruh-ulash.js";
import { kutilayotganBor } from "../modules/tuman/rahbarlar.js";
import { farzandlar } from "../modules/ota-ona/telegram.js";
import { isRootAdmin, menuRole, staffName, whoIs, type MenuRole, type Who } from "./who.js";

export const WEBSITE_URL = siteUrl();
/** Saytga olib boradigan tugma. Manzil sozlanmagan bo'lsa tugmasiz: aks holda Telegram butun xabarni rad etadi */
export const siteButton = (label: string, path = ""): InlineKeyboard =>
  WEBSITE_URL ? new InlineKeyboard().url(label, WEBSITE_URL + path) : new InlineKeyboard();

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
  ulash: "🔗 Sinf guruhini ulash",
  game: "🎮 Sinf o'yini",
  gameProfile: "🎮 O'yin profilim",
  games: "🎮 O'yinlar",
  mStaff: "👥 Xodimlar",
  inbox: "📨 Murojaatlar",
  settings: "⚙️ Sozlamalar",
  ariza: "✍️ Ariza yuborish",
  register: "📝 Ro'yxatdan o'tish",
  ota: "👨‍👩‍👧 Men ota-onaman",
} as const;
/** Admin raqami bilan qo'shgan rahbar o'zini shu tugma bilan tasdiqlaydi */
export const RAQAM_TUGMA = "📱 Raqamim bilan kirish";
export const MENU_BUTTONS = new Set<string>(Object.values(B));

/** Maktab tugmalari (bosh admin uchun): bitta ro'yxatga hamma maktab sinflari sig'maydi */
export async function schoolsKeyboard(prefix: string): Promise<InlineKeyboard> {
  const kb = new InlineKeyboard();
  const schools = await query<{ id: number; nom: string }>("SELECT id, nom FROM maktablar WHERE deleted_at IS NULL ORDER BY id");
  schools.forEach((s, i) => { kb.text(`🏫 ${s.nom || `${s.id}-maktab`}`, `${prefix}:${s.id}`); if (i % 2 === 1) kb.row(); });
  return kb;
}

// ─── Menyular ────────────────────────────────────────────────────────────────

// Har rolning menyusi, qatorma-qator. Ruxsatlar access.ts da
const MENUS: Record<MenuRole, string[][]> = {
  guest: [[B.register], [B.ota], [B.help]],
  student: [[B.lessons, B.grades], [B.att, B.games], [B.help, B.app]],
  teacher: [[B.tSchedule, B.tAttendance], [B.tMessage, B.game], [B.news, B.help], [B.app]],
  head: [[B.tClass, B.tAttendance], [B.tSchedule, B.tMessage], [B.game, B.news], [B.help, B.app]],
  staff: [[B.news, B.help], [B.app]],
  boss: [[B.mToday, B.mStaff], [B.mPost, B.mChats], [B.help, B.app]],
  tuman: [[B.help, B.app]],
  admin: [[B.mToday, B.mPost], [B.inbox, B.mChats], [B.app]],
};

function menuFor(role: MenuRole, root: boolean, otaOna: boolean, guruhsiz: boolean, raqam: boolean): Keyboard {
  const kb = new Keyboard();
  if (raqam) kb.requestContact(RAQAM_TUGMA).row();
  if (guruhsiz) kb.text(B.ulash).row();
  if (otaOna) kb.text(B.ariza).row();
  const rows = otaOna ? MENUS[role].filter(([b]) => b !== B.ota) : root ? [...MENUS[role].slice(0, -1), [B.settings, ...MENUS[role].at(-1)!]] : MENUS[role];
  for (const row of rows) {
    for (const label of row) {
      if (label === B.app && WEBSITE_URL.startsWith("https://")) kb.webApp(label, WEBSITE_URL);
      else kb.text(label);
    }
    kb.row();
  }
  return kb.resized().persistent();
}

/** Asosiy menyu. text berilmasa — odamning ismi va qisqa taklif */
export async function sendMainMenu(ctx: Context, tgId: number, text?: string): Promise<void> {
  const who = await whoIs(tgId);
  const otaOna = (await farzandlar(tgId)).length > 0;
  const role = menuRole(who);
  // Rahbarning sinfi guruhga ulanmagan bo'lsa, tugma yuqorida turadi; ulangach yo'qoladi
  const guruhsiz = role === "head" && who?.kind === "staff" && !!who.class_id && (await ulanmaganlar([{ id: who.class_id }])).length > 0;
  const title = !who
    ? otaOna ? "👨‍👩‍👧 <b>Ota-ona</b>" : "Boshlash uchun ro'yxatdan o'ting."
    : who.kind === "student"
      ? `👨‍🎓 <b>${esc(who.full_name)}</b> · ${esc(who.class_name)} sinf`
      : `👨‍🏫 <b>${esc(staffName(who))}</b>`;
  await ctx.reply(text ?? `${title}\n\nKerakli bo'limni tanlang 👇`, {
    parse_mode: "HTML",
    reply_markup: menuFor(role, isRootAdmin(tgId), otaOna, guruhsiz, role === "guest" && !otaOna && await kutilayotganBor()),
  });
}

const APP_HELP = `${B.app} — to'liq platforma`;
const CLASS_GROUP_HELP =
  `\n\n<b>Sinf guruhini ulash</b>\n` +
  `/guruh yozing, sinfni bosing va guruhingizni tanlang. Bot guruhga o'zi qo'shiladi va ulanadi.`;
const TEACHER_HELP = [
  `${B.tAttendance} — sinf davomatini 1 daqiqada belgilash`,
  `${B.tMessage} — uy vazifasi, rasm yoki faylni sinfga yuborish`,
  `${B.tSchedule} — bugungi va ertangi darslaringiz`,
  `${B.game} — sinf guruhida "Bilimlar jangi"`,
  `${B.news} — maktab e'lonlari`,
  APP_HELP,
];
const HELP: Record<MenuRole, string> = {
  guest: `Botdan foydalanish uchun "${B.register}" tugmasini bosing va maktab bergan ID bilan kiring.\n\nID yo'qmi? Sinf rahbaringizdan so'rang.\n\nOta-ona bo'lsangiz, "${B.ota}" tugmasini bosing: ID kerak emas.`,
  student: [
    `${B.lessons} — bugungi va ertangi darslar`,
    `${B.grades} — oxirgi baholar va o'rtacha`,
    `${B.att} — shu oydagi davomatingiz`,
    `${B.games} — o'yin profili, sinf ligasi va haftalik reyting`,
    APP_HELP,
  ].join("\n"),
  teacher: TEACHER_HELP.join("\n") + CLASS_GROUP_HELP,
  head: [`${B.tClass} — o'quvchilar, o'rtacha baho, qoldirilgan darslar`, ...TEACHER_HELP].join("\n") + CLASS_GROUP_HELP,
  staff: `${B.news} — maktab e'lonlari\n${APP_HELP}`,
  boss: [
    `${B.mToday} — davomat va baholar bir qarashda`,
    `${B.mStaff} — xodimlar soni va rahbarsiz sinflar`,
    `${B.mPost} — sinf va ustozlar guruhlariga e'lon`,
    `${B.mChats} — ulangan guruh va kanallar`,
    APP_HELP,
    `\n/davomat — davomat belgilash\n/xabar — sinfga xabar\n/kanal — maktab kanalini ulash`,
  ].join("\n"),
  tuman: `${B.app} — tumandagi maktablar: davomat, sinflar va faollik`,
  admin: "Hamma bo'lim menyuda. Qo'shimcha buyruqlar chatdagi / ro'yxatida.",
};
export const helpText = (role: MenuRole): string => `❓ <b>Yordam</b>\n\n${HELP[role]}\n\nSavolingiz bo'lsa, pastdagi tugmani bosing.`;
