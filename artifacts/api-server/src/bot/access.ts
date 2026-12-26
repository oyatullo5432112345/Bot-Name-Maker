// Kim nimani ko'radi: rol → tugmalar va buyruqlar. Ruxsat yo'q narsa "bunday buyruq yo'q" deb javob oladi —
// maxfiy bo'lim borligi oddiy odamga bilinmaydi.
import type { Context, MiddlewareFn } from "grammy";
import type { BotCommand } from "grammy/types";
import { logger } from "../lib/logger.js";
import { B, MENU_BUTTONS, sendMainMenu } from "./menu.js";
import { isRootAdmin, menuRole, whoIs, type MenuRole } from "./who.js";

const DESCRIPTIONS = {
  start: "Boshlash / platformaga kirish",
  menu: "Asosiy menyu",
  yordam: "Savol yozish",
  jadval: "Dars jadvali",
  baholar: "Baholarim",
  davomat: "Davomat",
  reyting: "Haftalik reyting",
  profil: "O'yin profilim",
  liga: "Sinf o'yin ligasi",
  oyin: "Bilimlar jangi — sinf o'yini",
  xabar: "Sinfga xabar yuborish",
  guruh: "Sinf guruhini ulash",
  sertifikat: "Sertifikat olish",
  kanal: "Maktab kanalini ulash",
  joyla: "Shaxsiy kanalga xabar joylash",
  majburiy: "Majburiy kanallar holati",
  majburiy_yubor: "Kanalga a'zolik eslatmasini yuborish",
  admin: "Sozlamalar",
} as const;
type Command = keyof typeof DESCRIPTIONS;

const GUEST: Command[] = ["start", "yordam"];
const PUPIL: Command[] = ["menu", "jadval", "baholar", "davomat", "reyting", "profil", "liga", "sertifikat", ...GUEST];
const TEACHER: Command[] = ["menu", "jadval", "davomat", "xabar", "guruh", "oyin", "reyting", "sertifikat", ...GUEST];
const BOSS: Command[] = ["menu", "davomat", "xabar", "guruh", "jadval", "oyin", "reyting", "kanal", "majburiy", "sertifikat", ...GUEST];

/** Telegramning "/" ro'yxatida ko'rinadigan buyruqlar */
const COMMANDS: Record<MenuRole, Command[]> = {
  guest: GUEST,
  student: PUPIL,
  teacher: TEACHER,
  head: TEACHER,
  staff: ["menu", "sertifikat", ...GUEST],
  boss: BOSS,
  tuman: ["menu", ...GUEST],
  admin: ["menu", "davomat", "xabar", "guruh", "oyin", "reyting", "kanal", "joyla", "majburiy", ...GUEST],
};
const ROOT_COMMANDS: Command[] = ["majburiy_yubor", "admin"];

// Ro'yxatda ko'rinmaydi, lekin ishlaydi
const HIDDEN: Partial<Record<MenuRole, string[]>> = {
  student: ["oyin"], teacher: ["profil", "liga"], head: ["profil", "liga"], boss: ["profil", "liga"], admin: ["profil", "liga", "sertifikat"],
};
const FOR_ALL = new Set(["start", "yordam", "menu", "id", "ariza"]);

const EVERYONE: string[] = [B.register, B.help, B.app, B.ariza, B.ota];
const WORK: string[] = [B.tSchedule, B.tAttendance, B.tMessage, B.tClass, B.ulash, B.game, B.news];
/**
 * Ruxsat berilgan tugmalar. Menyudan kengroq: eski klaviatura odamlarning ekranida qolgan,
 * o'z roliga tegishli eski tugma ham ishlashi kerak.
 */
const BUTTONS: Record<MenuRole, string[]> = {
  guest: [],
  student: [B.lessons, B.grades, B.att, B.rating, B.news, B.games, B.gameProfile],
  teacher: WORK,
  head: WORK,
  staff: [B.news],
  boss: [...WORK, B.mToday, B.mPost, B.mChats, B.mStaff],
  tuman: [],
  admin: [...WORK, B.mToday, B.mPost, B.mChats, B.inbox],
};

function allowed(text: string, role: MenuRole, root: boolean): boolean {
  if (MENU_BUTTONS.has(text)) {
    return EVERYONE.includes(text) || BUTTONS[role].includes(text) || (root && text === B.settings);
  }
  const command = /^\/([A-Za-z0-9_]+)/.exec(text)?.[1] ?? "";
  if (FOR_ALL.has(command) || (COMMANDS[role] as string[]).includes(command) || HIDDEN[role]?.includes(command)) return true;
  return root && (command === "eslatma" || (ROOT_COMMANDS as string[]).includes(command));
}

/** Noma'lum buyruq, tushunarsiz matn va ruxsat yo'q bo'lim — hammasiga bir xil javob */
export async function replyUnknown(ctx: Context): Promise<void> {
  if (ctx.from) await sendMainMenu(ctx, ctx.from.id, "Buni tushunmadim. Kerakli tugmani tanlang 👇");
}

// Kimga qaysi "/" ro'yxati o'rnatilgani; server yangilansa, birinchi xabarda qayta o'rnatiladi
const installed = new Map<number, string>();
async function installCommands(ctx: Context, role: MenuRole, root: boolean): Promise<void> {
  const id = ctx.from!.id;
  const key = `${role}:${root}`;
  if (installed.get(id) === key) return;
  installed.set(id, key);
  const scope = { type: "chat", chat_id: id } as const;
  try {
    if (role === "guest") await ctx.api.deleteMyCommands({ scope });
    else await ctx.api.setMyCommands(commandList([...COMMANDS[role], ...(root ? ROOT_COMMANDS : [])]), { scope });
  } catch (err) {
    installed.delete(id);
    logger.warn({ reason: err instanceof Error ? err.message : "noma'lum" }, "Buyruqlar ro'yxatini o'rnatib bo'lmadi");
  }
}
const commandList = (names: Command[]): BotCommand[] => names.map((command) => ({ command, description: DESCRIPTIONS[command] }));
/** Bot hali tanimaydigan odam ko'radigan ro'yxat */
export const GUEST_COMMANDS = commandList(GUEST);

/** Shaxsiy chatda buyruq va menyu tugmalarini rolga qarab o'tkazadi */
export const requireRoleAccess: MiddlewareFn<Context> = async (ctx, next) => {
  const text = ctx.message?.text;
  if (ctx.chat?.type !== "private" || !ctx.from || !text || !(text.startsWith("/") || MENU_BUTTONS.has(text))) return next();
  const role = menuRole(await whoIs(ctx.from.id));
  const root = isRootAdmin(ctx.from.id);
  void installCommands(ctx, role, root);
  if (allowed(text, role, root)) await next();
  else await replyUnknown(ctx);
};
