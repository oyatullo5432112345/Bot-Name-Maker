// Rahbar uchun: maktab bugun.
import { InlineKeyboard, type Composer, type Context } from "grammy";
import { query, queryOne } from "../lib/db.js";
import { esc, uzDateStr } from "../lib/tg-shared.js";
import { B, schoolsKeyboard } from "./menu.js";
import { isManagement, sameSchool, whoIs } from "./who.js";

export function registerSchoolToday(priv: Composer<Context>): void {
  const schoolToday = async (ctx: Context, maktabId: number, details = false) => {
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
    if (details) {
      const notMarked = sorted.filter((r) => r.marked === 0 && r.total > 0);
      const parts = [
        marked.length ? `<b>Sinflar</b>\n${marked.map((r) => `• ${esc(r.name)}: ${r.present}/${r.marked}`).join("\n")}` : "",
        notMarked.length ? `<b>Davomat belgilanmagan</b>\n${notMarked.map((r) => esc(r.name)).join(", ")}` : "",
      ].filter(Boolean);
      await ctx.reply(parts.join("\n\n") || "Bu maktabda hali sinf yo'q.", { parse_mode: "HTML" });
      return;
    }
    const totalMarked = marked.reduce((a, r) => a + r.marked, 0);
    const totalPresent = marked.reduce((a, r) => a + r.present, 0);
    const pct = totalMarked ? ` (${Math.round((totalPresent / totalMarked) * 100)}%)` : "";
    await ctx.reply(
      `📊 <b>${esc(school?.nom || "Maktab")} bugun</b>\n\n` +
      `Davomat belgilandi: <b>${marked.length}</b> / ${sorted.length} sinf\n` +
      `Darsda: <b>${totalPresent}</b> / ${totalMarked}${pct}\n` +
      `Qo'yilgan baholar: <b>${gradesToday?.n ?? 0}</b>`,
      { parse_mode: "HTML", reply_markup: new InlineKeyboard().text("Batafsil", `f:today:${maktabId}:b`) }
    );
  };
  priv.hears(B.mToday, async (ctx) => {
    const who = await whoIs(ctx.from!.id);
    if (!isManagement(who)) { await ctx.reply("Bu bo'lim faqat maktab rahbariyati uchun."); return; }
    if (who.maktab_id === null) await ctx.reply("🏫 Qaysi maktab?", { reply_markup: await schoolsKeyboard("f:today") });
    else await schoolToday(ctx, who.maktab_id);
  });
  priv.callbackQuery(/^f:today:(\d+)(:b)?$/, async (ctx) => {
    const who = await whoIs(ctx.from.id);
    const maktabId = Number(ctx.match[1]);
    if (!isManagement(who) || !sameSchool(who, maktabId)) { await ctx.answerCallbackQuery("⛔"); return; }
    await ctx.answerCallbackQuery();
    await schoolToday(ctx, maktabId, Boolean(ctx.match[2]));
  });
}
