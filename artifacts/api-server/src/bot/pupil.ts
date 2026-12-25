// O'quvchi bo'limlari: baholar, davomat, e'lonlar.
import { InlineKeyboard, type Composer, type Context } from "grammy";
import { query, queryOne } from "../lib/db.js";
import { esc, uzDateStr } from "../lib/tg-shared.js";
import { pickClass } from "./class-work.js";
import { ANNOUNCEMENT_AUDIENCE, ANNOUNCEMENT_MANAGERS } from "../modules/announcements/audience.js";
import { ISH_NOMI, bolaMezoni, chorakOf } from "../modules/mezon/hisob.js";
import { B, WEBSITE_URL } from "./menu.js";
import { whoIs } from "./who.js";

export function registerPupil(priv: Composer<Context>): void {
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
    const { yil, chorak } = chorakOf(uzDateStr()), mezon = await bolaMezoni(who.login, yil, chorak);
    if (mezon.length) {
      await ctx.reply(`📊 <b>${chorak}-chorak ballaringiz</b>\n\n${mezon.map((f) => `<b>${esc(f.fan)}</b>: ${f.jami} / ${f.mumkin}${f.baho ? `, baho ${f.baho}` : ""}\n${[f.fb !== null && `${ISH_NOMI.uz.fb} ${f.fb}/10`, f.bsb !== null && `BSB ${f.bsb}/${f.bsb_max}`, f.chsb !== null && `CHSB ${f.chsb}/40`].filter(Boolean).join(", ")}`).join("\n\n")}`, { parse_mode: "HTML" });
      if (!recent.length) return;
    }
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
}
