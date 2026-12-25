// O'qituvchi davomatni bot orqali belgilaydi.
import { IS_HEAD } from "../modules/staff/class-teacher.js";
import { InlineKeyboard, type Composer, type Context } from "grammy";
import { excusedSql } from "../modules/faceid/excuses.js";
import { query, queryOne } from "../lib/db.js";
import { logger } from "../lib/logger.js";
import { attendanceNotificationText, notifyUser } from "../lib/notify.js";
import { esc, isRealTelegramId, sendToChat, sleep } from "../lib/tg-shared.js";
import { shortName } from "./rating.js";
import { getF, setF, type FState } from "./state.js";
import { canUseClass, isManagement, isStaffLike, staffLogin, staffName, whoIs } from "./who.js";

const MARK_ICON: Record<string, string> = { p: "✅", a: "❌", l: "⏰", e: "📝" };
const MARK_STATUS: Record<string, string> = { p: "present", a: "absent", l: "late", e: "excused" };

export function attText(s: Extract<FState, { type: "att" }>): string {
  const total = s.logins.length;
  const marks = Object.values(s.marks);
  const absent = marks.filter((m) => m === "a").length;
  const late = marks.filter((m) => m === "l").length;
  const excused = marks.filter((m) => m === "e").length;
  return (
    `✅ <b>${esc(s.className)} — davomat</b> (${s.date})\n\n` +
    `Ismni bosib holatni almashtiring:\n✅ keldi → ❌ kelmadi → ⏰ kechikdi${s.sababli ? " → 📝 sababli" : ""}\n${s.sababli ? "" : "📝 Sababli rahbariyat tasdiqlagach o'zi qo'yiladi.\n"}\n` +
    `👥 Jami: <b>${total}</b> · ✅ ${total - absent - late - excused} · ❌ ${absent} · ⏰ ${late} · 📝 ${excused}`
  );
}

export function attKeyboard(s: Extract<FState, { type: "att" }>): InlineKeyboard {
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

export function registerAttendance(priv: Composer<Context>): void {
  priv.callbackQuery(/^f:at:(\d+)$/, async (ctx) => {
    const s = getF(ctx.from.id);
    if (s.type !== "att") { await ctx.answerCallbackQuery("Sessiya tugagan, qaytadan boshlang."); return; }
    const i = ctx.match[1]!;
    const cur = (s.marks[i] ?? "p") as "p" | "a" | "l" | "e";
    const next = cur === "p" ? "a" : cur === "a" ? "l" : cur === "l" && s.sababli ? "e" : "p";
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

    // Sinf ro'yxati ochilgandan keyin boshqa sinf yoki maktabga o'tgan o'quvchi yozilmaydi.
    // Rahbariyat ruxsat bergan bola "kelmadi" deb belgilansa ham sababli yoziladi; ruxsatsiz "sababli"ni o'qituvchi qo'ya olmaydi
    const yozildi = await query<{ login: string; status: string }>(
      `INSERT INTO attendance (class_id, class_name, student_login, student_name, date, status, note, teacher_login, maktab_id)
       SELECT c.id, c.name, u.login, u.full_name, $2::date,
              CASE WHEN x.status IN ('absent', 'excused') AND (${excusedSql("u.login", "$2::date")} OR (old.status = 'excused' AND NOT $6)) THEN 'excused'
                   WHEN x.status = 'excused' AND NOT $6 THEN 'absent' ELSE x.status END, '', $3, c.maktab_id
         FROM unnest($4::text[], $5::text[]) AS x(login, status)
         JOIN users u ON u.login = x.login
         JOIN classes c ON c.id::text = $1 AND c.name = u.class_name AND c.maktab_id = u.maktab_id
         LEFT JOIN face_checkins fc ON fc.student_login = u.login AND fc.date = $2::date
         LEFT JOIN attendance old ON old.student_login = u.login AND old.date = $2::date
       ON CONFLICT (student_login, date) DO UPDATE
         SET status = EXCLUDED.status, teacher_login = EXCLUDED.teacher_login,
             class_id = EXCLUDED.class_id, class_name = EXCLUDED.class_name, maktab_id = EXCLUDED.maktab_id
       RETURNING student_login AS login, status`,
      [s.classId, s.date, staffLogin(who), s.logins, s.logins.map((_, i) => MARK_STATUS[s.marks[String(i)] ?? "p"]!), isManagement(who)]
    );
    const BELGI: Record<string, "a" | "l" | "e"> = { absent: "a", late: "l", excused: "e" };
    const natija = new Map(yozildi.map((y) => [y.login, BELGI[y.status]]));

    const missing = s.names
      .map((n, i) => ({ n, m: natija.get(s.logins[i]!) }))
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
        const m = natija.get(s.logins[i]!);
        if (!m) continue;
        const u = await queryOne<{ telegram_id: number }>("SELECT telegram_id FROM users WHERE login = $1", [s.logins[i]]);
        if (u && isRealTelegramId(u.telegram_id)) {
          await notifyUser(u.telegram_id, attendanceNotificationText(s.className, MARK_STATUS[m]!, s.date));
          await sleep(50);
        }
      }
      // Sinf rahbariga (agar davomatni boshqa o'qituvchi qilgan bo'lsa)
      const heads = await query<{ telegram_id: number }>(
        `SELECT s.telegram_id FROM classes c JOIN staff s ON ${IS_HEAD} WHERE c.id = $1 AND s.telegram_id IS NOT NULL AND s.telegram_id <> $2`,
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
}
