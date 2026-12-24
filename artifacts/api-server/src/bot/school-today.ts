// Rahbar uchun: maktab bugun.
import type { Composer, Context } from "grammy";
import { query, queryOne } from "../lib/db.js";
import { esc, uzDateStr } from "../lib/tg-shared.js";
import { B, schoolsKeyboard } from "./menu.js";
import { isManagement, sameSchool, whoIs } from "./who.js";

export function registerSchoolToday(priv: Composer<Context>): void {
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
}
