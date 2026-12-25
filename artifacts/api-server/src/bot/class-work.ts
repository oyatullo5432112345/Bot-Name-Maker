// Sinf bilan ishlash: sinf tanlash, sinfga xabar, sinf ro'yxati.
import { InlineKeyboard, type Composer, type Context } from "grammy";
import { query, queryOne } from "../lib/db.js";
import { logger } from "../lib/logger.js";
import { esc, getClassChats, isRealTelegramId, sleep, uzDateStr } from "../lib/tg-shared.js";
import { maktabNomi, rasmiyXabar } from "../lib/xabar.js";
import { ikkiTilda, sinfTili, tilda } from "../lib/til.js";
import { attKeyboard, attText } from "./attendance.js";
import { ulanmaganlar, ulashHavola } from "../modules/students/guruh-ulash.js";
import { B, MENU_BUTTONS, schoolsKeyboard } from "./menu.js";
import { getF, setF, type FState } from "./state.js";
import {
  canUseClass, classesFor, classesOfSchool, isManagement, isStaffLike, staffName, studentsOfClass, whoIs,
  type StaffWho,
} from "./who.js";

async function runClassAction(ctx: Context, who: StaffWho, action: "att" | "msg" | "cls", classId: string): Promise<void> {
  const tgId = ctx.from!.id;
  const cls = await queryOne<{ id: string; name: string }>("SELECT id, name FROM classes WHERE id = $1", [classId]);
  if (!cls) { await ctx.reply("Sinf topilmadi."); return; }

  if (action === "att") {
    const students = await studentsOfClass(cls.id);
    if (students.length === 0) { await ctx.reply(`${cls.name} sinfida o'quvchi yo'q.`); return; }
    const date = uzDateStr();
    const existing = await query<{ student_login: string; status: string }>(
      "SELECT student_login, status FROM attendance WHERE class_id::text = $1 AND date = $2::date",
      [cls.id, date]
    );
    const exMap = new Map(existing.map((e) => [e.student_login, e.status]));
    const rev: Record<string, "a" | "l" | "e"> = { absent: "a", late: "l", excused: "e" };
    const marks: Record<string, "a" | "l" | "e"> = {};
    students.forEach((s, i) => {
      const st = exMap.get(s.login);
      if (st && rev[st]) marks[String(i)] = rev[st]!;
    });
    const state: Extract<FState, { type: "att" }> = {
      type: "att",
      classId: cls.id,
      className: cls.name,
      date,
      logins: students.map((s) => s.login),
      names: students.map((s) => s.full_name),
      marks,
      sababli: isManagement(who),
    };
    setF(tgId, state);
    await ctx.reply(attText(state) + (existing.length ? "\n\n<i>ℹ️ Bugungi davomat avval kiritilgan — tahrirlayapsiz.</i>" : ""), {
      parse_mode: "HTML",
      reply_markup: attKeyboard(state),
    });
    return;
  }

  if (action === "msg") {
    setF(tgId, { type: "cmsg", classId: cls.id, className: cls.name });
    await ctx.reply(
      `✉️ <b>${esc(cls.name)}</b> sinfiga xabar\n\n` +
        `Xabarni yuboring: matn, rasm, fayl (PDF, Word), video yoki ovozli xabar.\n` +
        `Masalan: uy vazifasi, test fayli, ota-onalar majlisi haqida e'lon.`,
      { parse_mode: "HTML", reply_markup: new InlineKeyboard().text("❌ Bekor qilish", "f:cancel") }
    );
    return;
  }

  // action === "cls" — sinf holati
  const rows = await query<{ full_name: string; telegram_id: number; avg: string | null; absent: number }>(
    `SELECT u.full_name, u.telegram_id,
            (SELECT ROUND(AVG(g.grade)::numeric, 1)::text FROM grades g
              WHERE g.student_login = u.login AND g.created_at >= NOW() - INTERVAL '30 days') AS avg,
            (SELECT COUNT(*) FROM attendance a
              WHERE a.student_login = u.login AND a.status = 'absent'
                AND a.date >= (NOW() - INTERVAL '30 days')::date)::int AS absent
       FROM users u JOIN classes c ON c.name = u.class_name AND c.maktab_id = u.maktab_id
      WHERE c.id::text = $1 ORDER BY u.full_name`,
    [cls.id]
  );
  if (rows.length === 0) { await ctx.reply(`${cls.name} sinfida o'quvchi yo'q.`); return; }
  const linked = rows.filter((r) => isRealTelegramId(r.telegram_id)).length;
  const lines = rows.map(
    (r, i) =>
      `${i + 1}. ${isRealTelegramId(r.telegram_id) ? "🤖" : "⚪"} ${esc(r.full_name)} — ⭐${r.avg ?? "—"}${r.absent ? ` · ❌${r.absent}` : ""}`
  );
  const head =
    `👥 <b>${esc(cls.name)}</b> — ${rows.length} o'quvchi\n` +
    `🤖 Botga ulangan: ${linked} / ${rows.length}\n` +
    `<i>⭐ 30 kunlik o'rtacha baho · ❌ kelmagan kunlar</i>\n\n`;
  const botLink = `https://t.me/${ctx.me.username}`;
  const kb = new InlineKeyboard()
    .url("📤 Botni o'quvchilarga ulashish", `https://t.me/share/url?url=${encodeURIComponent(botLink)}&text=${encodeURIComponent("Maktab botiga ulaning — baholar, davomat va dars jadvali shu yerda!")}`)
    .row()
    .text("✅ Davomat qilish", `f:pick:att:${cls.id}`)
    .text("✉️ Xabar yuborish", `f:pick:msg:${cls.id}`);
  if ((await ulanmaganlar([cls])).length) kb.row().url("🔗 Sinf guruhini ulash", ulashHavola(ctx.me.username, cls.id));
  let chunk = head;
  for (const line of lines) {
    if (chunk.length + line.length > 3800) {
      await ctx.reply(chunk, { parse_mode: "HTML" });
      chunk = "";
    }
    chunk += line + "\n";
  }
  await ctx.reply(chunk, { parse_mode: "HTML", reply_markup: kb });
}

const PICK_TITLE = {
  att: "✅ Qaysi sinf davomatini belgilaysiz?",
  msg: "✉️ Qaysi sinfga xabar yuborasiz?",
  cls: "👥 Qaysi sinfni ko'rasiz?",
};
type PickAction = keyof typeof PICK_TITLE;

export async function pickClass(ctx: Context, action: PickAction, maktabId?: number): Promise<void> {
  if (!ctx.from) return;
  const who = await whoIs(ctx.from.id);
  if (!isStaffLike(who)) { await ctx.reply("Bu bo'lim faqat o'qituvchilar uchun."); return; }
  setF(ctx.from.id, { type: "idle" });
  if (who.maktab_id === null && maktabId === undefined) {
    await ctx.reply("🏫 Qaysi maktab?", { reply_markup: await schoolsKeyboard(`f:psch:${action}`) });
    return;
  }
  const classes = maktabId !== undefined && who.maktab_id === null ? await classesOfSchool(maktabId) : await classesFor(who);
  if (classes.length === 0) {
    await ctx.reply(isManagement(who)
      ? "Bu maktabda hali sinf yaratilmagan."
      : "Sizga hali sinf biriktirilmagan (dars jadvali yoki sinf rahbarligi). Maktab rahbariyatiga murojaat qiling.");
    return;
  }
  if (classes.length === 1) { await runClassAction(ctx, who, action, classes[0]!.id); return; }
  const kb = new InlineKeyboard();
  const own = who.kind === "staff" ? who.class_id : null;
  classes.forEach((c, i) => {
    kb.text(`${c.id === own ? "⭐ " : ""}${c.name}`, `f:pick:${action}:${c.id}`);
    if (i % 3 === 2) kb.row();
  });
  await ctx.reply(PICK_TITLE[action], { reply_markup: kb });
}

export function registerClassPicker(priv: Composer<Context>): void {
  priv.callbackQuery(/^f:psch:(att|msg|cls):(\d+)$/, async (ctx) => {
    await ctx.answerCallbackQuery();
    await ctx.deleteMessage().catch(() => {});
    await pickClass(ctx, ctx.match[1] as PickAction, Number(ctx.match[2]));
  });

  priv.hears(B.tAttendance, (ctx) => pickClass(ctx, "att"));
  priv.hears(B.tMessage, (ctx) => pickClass(ctx, "msg"));
  priv.command("xabar", (ctx) => pickClass(ctx, "msg"));
  priv.hears(B.tClass, (ctx) => pickClass(ctx, "cls"));

  priv.callbackQuery(/^f:pick:(att|msg|cls):(.+)$/, async (ctx) => {
    await ctx.answerCallbackQuery();
    const who = await whoIs(ctx.from.id);
    if (!isStaffLike(who)) return;
    const action = ctx.match[1] as PickAction;
    const classId = ctx.match[2]!;
    if (!(await canUseClass(who, classId))) {
      await ctx.reply("⛔ Bu sinf sizga biriktirilmagan.");
      return;
    }
    await ctx.deleteMessage().catch(() => {});
    await runClassAction(ctx, who, action, classId);
  });
}

export function registerClassMessage(priv: Composer<Context>): void {
  priv.callbackQuery(/^f:cm:(both|grp|dm)$/, async (ctx) => {
    const s = getF(ctx.from.id);
    if (s.type !== "cmsg_confirm") { await ctx.answerCallbackQuery("Sessiya tugagan."); return; }
    const who = await whoIs(ctx.from.id);
    if (!isStaffLike(who)) { await ctx.answerCallbackQuery("⛔"); return; }
    if (!(await canUseClass(who, s.classId))) { await ctx.answerCallbackQuery("⛔ Bu sinf sizga biriktirilmagan"); return; }
    const mode = ctx.match[1]!;
    setF(ctx.from.id, { type: "idle" });
    await ctx.answerCallbackQuery("Yuborilmoqda...");
    await ctx.editMessageText("⏳ Yuborilmoqda...").catch(() => {});

    const mid = (await queryOne<{ maktab_id: number }>("SELECT maktab_id FROM classes WHERE id::text = $1", [s.classId]))?.maktab_id;
    const maktab = mid ? await maktabNomi(mid) : "Maktab";
    const header = ikkiTilda(await sinfTili(s.classId), (til) => rasmiyXabar({ til, maktab, sinf: s.className, nom: tilda(til)("✉️ O'qituvchidan xabar", "✉️ Сообщение от учителя") }, [`👤 ${esc(staffName(who))}`]))[0]!;
    let groupsSent = 0;
    let dmSent = 0;
    let dmTotal = 0;

    if (mode !== "dm") {
      for (const chat of await getClassChats(s.classId)) {
        try {
          await ctx.api.sendMessage(chat.chat_id, header, { parse_mode: "HTML" });
          await ctx.api.copyMessage(chat.chat_id, ctx.from.id, s.messageId);
          groupsSent++;
        } catch (err) {
          logger.warn({ err, chat: chat.chat_id }, "Sinf guruhiga yuborilmadi");
        }
      }
    }
    if (mode !== "grp") {
      const students = await studentsOfClass(s.classId);
      for (const st of students) {
        if (!st.telegram_id || !isRealTelegramId(st.telegram_id)) continue;
        dmTotal++;
        try {
          await ctx.api.sendMessage(st.telegram_id, header, { parse_mode: "HTML" });
          await ctx.api.copyMessage(st.telegram_id, ctx.from.id, s.messageId);
          dmSent++;
        } catch { /* bloklagan bo'lishi mumkin */ }
        await sleep(70);
      }
    }
    await ctx.editMessageText(
      `✅ <b>Xabar yuborildi — ${esc(s.className)}</b>\n\n` +
        (mode !== "dm" ? `👥 Guruhlar: ${groupsSent}\n` : "") +
        (mode !== "grp" ? `👤 O'quvchilar: ${dmSent} / ${dmTotal} (botga ulanganlar)` : ""),
      { parse_mode: "HTML" }
    ).catch(() => {});
  });
}

/** Sinfga yuboriladigan xabar matnini qabul qiladi. Oxirida ulanadi: holat bo'lmasa keyingisiga o'tkazadi */
export function registerPendingMessage(priv: Composer<Context>): void {
  priv.on("message", async (ctx, next) => {
    const s = getF(ctx.from.id);
    const text = ctx.message.text ?? "";
    if (s.type === "idle" || s.type === "att" || text.startsWith("/") || MENU_BUTTONS.has(text)) {
      await next();
      return;
    }
    if (s.type === "cmsg" || s.type === "cmsg_confirm") {
      setF(ctx.from.id, { type: "cmsg_confirm", classId: s.classId, className: s.className, messageId: ctx.message.message_id });
      const groups = await getClassChats(s.classId);
      const students = await studentsOfClass(s.classId);
      const linked = students.filter((x) => isRealTelegramId(x.telegram_id)).length;
      const kb = new InlineKeyboard();
      if (groups.length) kb.text("👥+👤 Guruh va o'quvchilarga", "f:cm:both").row().text("👥 Faqat guruhga", "f:cm:grp").row();
      kb.text("👤 Faqat o'quvchilarga", "f:cm:dm").row();
      if (!groups.length) kb.url("🔗 Sinf guruhini ulash", ulashHavola(ctx.me.username, s.classId)).row();
      kb.text("❌ Bekor qilish", "f:cancel");
      await ctx.reply(
        `📨 <b>${esc(s.className)}</b> — xabar tayyor.\n\n` +
          `👥 Sinf guruhi: ${groups.length ? "ulangan" : "ulanmagan"}\n👤 Botga ulangan o'quvchilar: ${linked} / ${students.length}\n\nQayerga yuboramiz?`,
        { parse_mode: "HTML", reply_markup: kb, reply_parameters: { message_id: ctx.message.message_id } }
      );
      return;
    }
    await next();
  });
}
