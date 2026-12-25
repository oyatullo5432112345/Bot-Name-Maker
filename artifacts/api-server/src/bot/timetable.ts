// Dars jadvali: matni va /jadval.
import { InlineKeyboard, type Composer, type Context } from "grammy";
import { query } from "../lib/db.js";
import { SHIFT_SQL, shiftTimesFor } from "../lib/period-times.js";
import { fanRu } from "../lib/fanlar-ru.js";
import type { Til } from "../lib/til.js";
import { schoolShifts } from "../modules/timetable/shifts.js";
import { DAY_NAMES_UZ, esc, nextSchoolDay, uzDay } from "../lib/tg-shared.js";
import { B } from "./menu.js";
import { whoIs, type Who } from "./who.js";

/** "2-smena: 13:00 – 18:00"; bir smenali maktabda bo'sh */
async function shiftTitle(mid: number | null, shift: number, til: Til = "uz"): Promise<string> {
  if (!shift) return "";
  const s = await schoolShifts(mid);
  const { start, end } = (shift === 2 && s.second) || s.first;
  return til === "ru" ? `🕐 ${shift}-я смена: ${end ? `${start} – ${end}` : `с ${start}`}\n` : `🕐 ${shift}-smena: ${start}${end ? ` – ${end}` : " dan"}\n`;
}

/** Sinfning kunlik darslari; jadval kiritilmagan bo'lsa null */
export async function sinfDarslari(classId: string, day: number, til: Til = "uz"): Promise<{ smena: string; qatorlar: string[] } | null> {
  const rows = await query<{ period: number; subject: string; teacher: string | null; maktab_id: number | null; smena: number }>(
    `SELECT t.period, t.subject, t.maktab_id, s.full_name AS teacher, ${SHIFT_SQL} AS smena
       FROM timetable t LEFT JOIN staff s ON s.id = t.teacher_id
       LEFT JOIN classes c ON c.id = t.class_id LEFT JOIN maktablar m ON m.id = c.maktab_id
      WHERE t.class_id = $1 AND t.day_of_week = $2
      ORDER BY t.period`,
    [classId, day]
  );
  if (rows.length === 0) return null;
  const { maktab_id: mid, smena } = rows[0]!;
  const pt = await shiftTimesFor(mid, smena);
  return {
    smena: await shiftTitle(mid, smena, til),
    qatorlar: rows.map((r) => `<b>${r.period}. ${esc(til === "ru" ? fanRu(r.subject) : r.subject)}</b>${pt[r.period] ? `  <i>${pt[r.period]}</i>` : ""}${r.teacher ? `\n     ${esc(r.teacher)}` : ""}`),
  };
}

export async function classTimetableText(classId: string, className: string, day: number): Promise<string> {
  if (day === 0) return `🎉 Bugun <b>Yakshanba</b> — dam olish kuni!`;
  const d = await sinfDarslari(classId, day);
  if (!d) return `📭 <b>${esc(className)}</b> — ${DAY_NAMES_UZ[day]} kuni dars jadvali kiritilmagan.`;
  return `📅 <b>${esc(className)} — ${DAY_NAMES_UZ[day]}</b>\n${d.smena}\n${d.qatorlar.join("\n")}`;
}

export async function teacherTimetableText(staffId: string, day: number): Promise<string> {
  if (day === 0) return `🎉 Bugun <b>Yakshanba</b> — dam olish kuni!`;
  const rows = await query<{ period: number; subject: string; class_name: string | null; maktab_id: number | null; smena: number }>(
    `SELECT t.period, t.subject, t.maktab_id, c.name AS class_name, COALESCE(${SHIFT_SQL}, 0) AS smena
       FROM timetable t LEFT JOIN classes c ON c.id = t.class_id LEFT JOIN maktablar m ON m.id = c.maktab_id
      WHERE t.teacher_id = $1 AND t.day_of_week = $2
      ORDER BY smena, t.period`,
    [staffId, day]
  );
  if (rows.length === 0) return `📭 <b>${DAY_NAMES_UZ[day]}</b> kuni sizga dars belgilanmagan.`;
  const parts: string[] = [];
  for (const shift of new Set(rows.map((r) => r.smena))) {
    const mine = rows.filter((r) => r.smena === shift);
    const pt = await shiftTimesFor(mine[0]!.maktab_id, shift);
    parts.push(await shiftTitle(mine[0]!.maktab_id, shift) + mine.map(
      (r) => `<b>${r.period}.</b> ${esc(r.subject)} — <b>${esc(r.class_name ?? "—")}</b>  <i>${pt[r.period] ?? ""}</i>`
    ).join("\n"));
  }
  return `📅 <b>${DAY_NAMES_UZ[day]} — dars jadvalingiz</b>\n\n${parts.join("\n\n")}`;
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
