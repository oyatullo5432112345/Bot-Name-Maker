// Haftalik reyting (baholar bo'yicha).
import { tilda, type Til } from "../lib/til.js";
import type { Composer, Context } from "grammy";
import { query } from "../lib/db.js";
import { esc } from "../lib/tg-shared.js";
import { B } from "./menu.js";
import { whoIs } from "./who.js";

interface TopRow {
  student_login: string;
  student_name: string;
  class_name: string;
  points: number;
  avg: string;
  cnt: number;
}

// Haftalik ball: 5 → 3 ball, 4 → 2, 3 → 1 (oxirgi 7 kun)
export async function weeklyTop(maktabId: number | null, className: string | null, limit: number): Promise<TopRow[]> {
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

export const MEDALS = ["🥇", "🥈", "🥉"];
export function rankIcon(i: number): string {
  return MEDALS[i] ?? `${i + 1}.`;
}

export function topListText(rows: TopRow[], withClass: boolean, til: Til = "uz"): string {
  return rows
    .map(
      (r, i) =>
        `${rankIcon(i)} ${esc(r.student_name)}${withClass ? `, ${esc(r.class_name)}` : ""}: <b>${r.points}</b> ${tilda(til)("ball", "б.")} (${r.avg})`
    )
    .join("\n");
}

export function shortName(full: string): string {
  const parts = full.trim().split(/\s+/);
  const s = parts.slice(0, 2).join(" ");
  return s.length > 22 ? s.slice(0, 21) + "…" : s;
}

export async function sendRating(ctx: Context): Promise<void> {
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
}

export function registerRating(priv: Composer<Context>): void {
  priv.hears(B.rating, sendRating);
  priv.command("reyting", sendRating);
}
