// Dars jadvali: matni va /jadval.
import { InlineKeyboard, type Composer, type Context } from "grammy";
import { query } from "../lib/db.js";
import { periodTimesFor } from "../lib/period-times.js";
import { DAY_NAMES_UZ, esc, nextSchoolDay, uzDay } from "../lib/tg-shared.js";
import { B } from "./menu.js";
import { whoIs, type Who } from "./who.js";

export async function classTimetableText(classId: string, className: string, day: number): Promise<string> {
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

export async function teacherTimetableText(staffId: string, day: number): Promise<string> {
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

export function registerTimetable(priv: Composer<Context>): void {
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
}
