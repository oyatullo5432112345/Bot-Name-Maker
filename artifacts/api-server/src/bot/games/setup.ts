// O'qituvchi uchun sozlash oynalari.
import { InlineKeyboard, type Context } from "grammy";
import { query, queryOne } from "../../lib/db.js";
import { esc } from "../../lib/tg-shared.js";
import { canUseClass, isManagement, whoIs, type Who } from "../who.js";
import { games, srcLabel } from "./game.js";
import { VALID_MON_Q } from "./questions-source.js";
import { MATH_LEVEL_LABEL, suggestLevel } from "./questions.js";
import { getS, loginOf, setups, type GameWho, type Setup } from "./state.js";

interface ChatRow {
  chat_id: number;
  title: string;
  purpose: string;
  class_id: string | null;
  class_name: string | null;
}

export async function chatsFor(who: Who): Promise<ChatRow[]> {
  const rows = await query<ChatRow>(
    `SELECT t.chat_id, t.title, t.purpose, t.class_id, c.name AS class_name
       FROM tg_chats t LEFT JOIN classes c ON c.id = t.class_id
      WHERE t.purpose IN ('class', 'school') AND t.chat_type <> 'channel'
        AND ($1::int IS NULL OR t.maktab_id = $1)`, [who.maktab_id]
  );
  const out: ChatRow[] = [];
  for (const r of rows) {
    if (isManagement(who)) out.push(r);
    else if (r.purpose === "class" && r.class_id && (await canUseClass(who, r.class_id))) out.push(r);
  }
  return out.sort((a, b) => (a.class_name ?? a.title).localeCompare(b.class_name ?? b.title, "uz", { numeric: true }));
}

export async function openSetup(
  ctx: Context,
  who: GameWho,
  pre?: ChatRow,
  opts: { byGroupAdmin?: boolean; starterName?: string } = {}
): Promise<void> {
  const tgId = who.tgId;
  let chat = pre;
  if (!chat) {
    const chats = await chatsFor(who as Who);
    if (chats.length === 0) {
      await ctx.api.sendMessage(
        tgId,
        `🎮 <b>Bilimlar jangi</b>\n\nO'yin sinf guruhida o'tadi, lekin sizda hali ulangan guruh yo'q.\n\n` +
          `1. Botni sinf guruhiga qo'shing\n2. Guruhda <code>/boglash</code> yozing\n3. Keyin shu tugmani qayta bosing`,
        { parse_mode: "HTML" }
      );
      return;
    }
    if (chats.length > 1) {
      const kb = new InlineKeyboard();
      chats.slice(0, 30).forEach((c, i) => {
        kb.text(c.class_name ?? c.title.slice(0, 24), `q:grp:${c.chat_id}`);
        if (i % 3 === 2) kb.row();
      });
      kb.row().text("❌ Bekor qilish", "q:cancel");
      await ctx.api.sendMessage(tgId, "🎮 <b>Bilimlar jangi</b>\n\nQaysi guruhda o'ynaymiz?", { parse_mode: "HTML", reply_markup: kb });
      return;
    }
    chat = chats[0]!;
  }
  if (games.has(chat.chat_id)) {
    await ctx.api.sendMessage(tgId, `⚠️ <b>${esc(chat.class_name ?? chat.title)}</b> guruhida o'yin allaqachon ketmoqda.`, { parse_mode: "HTML" });
    return;
  }
  setups.set(tgId, {
    type: "setup",
    chatId: chat.chat_id,
    chatTitle: chat.title,
    className: chat.class_name ?? chat.title,
    classId: chat.class_id,
    count: 10,
    seconds: 20,
    byGroupAdmin: opts.byGroupAdmin,
    starterName: opts.starterName,
  });
  await showSources(ctx, tgId);
}

export async function showSources(ctx: Context, tgId: number, editMsg = false): Promise<void> {
  const s = getS(tgId);
  if (s.type !== "setup") return;
  const who = await whoIs(tgId);
  const login = who ? loginOf(who) : "";
  const mgmt = isManagement(who);

  const [sets, mons, rid] = await Promise.all([
    queryOne<{ n: number }>("SELECT COUNT(*)::int AS n FROM tg_quiz_sets WHERE owner_tg = $1", [tgId]).catch(() => null),
    queryOne<{ n: number }>(
      `SELECT COUNT(DISTINCT t.id)::int AS n FROM monitoring_tests t JOIN monitoring_questions q ON q.test_id = t.id
        WHERE t.status <> 'open' AND ($2::boolean OR t.created_by_login = $1) AND ${VALID_MON_Q}`,
      [login, mgmt]
    ).catch(() => null),
    queryOne<{ n: number }>("SELECT COUNT(DISTINCT question)::int AS n FROM riddle_questions").catch(() => null),
  ]);

  const lvl = suggestLevel(s.className);
  const kb = new InlineKeyboard()
    .text(`🧮 Tez hisob — tayyorgarliksiz`, "q:src:math").row()
    .text("✍️ O'z savollarimni yozaman", "q:src:own").row();
  if ((sets?.n ?? 0) > 0) kb.text(`📚 Saqlangan to'plamlarim (${sets!.n})`, "q:src:sets").row();
  if ((mons?.n ?? 0) > 0) kb.text(`📋 Platformadagi testdan (${mons!.n})`, "q:src:mon").row();
  if ((rid?.n ?? 0) >= 5) kb.text("🧠 Topishmoq va mantiq", "q:src:rid").row();
  kb.text("❌ Bekor qilish", "q:cancel");

  const text =
    `🎮 <b>Bilimlar jangi — ${esc(s.className)}</b>\n\n` +
    `Savollarni qayerdan olamiz?\n\n` +
    `🧮 <b>Tez hisob</b> — bot o'zi misol tuzadi (tavsiya: ${MATH_LEVEL_LABEL[lvl]})\n` +
    `✍️ <b>O'z savollaringiz</b> — oddiy matn bilan yozasiz, keyingi safar uchun saqlanadi`;
  if (editMsg) {
    await ctx.editMessageText(text, { parse_mode: "HTML", reply_markup: kb }).catch(async () => {
      await ctx.api.sendMessage(tgId, text, { parse_mode: "HTML", reply_markup: kb });
    });
  } else {
    await ctx.api.sendMessage(tgId, text, { parse_mode: "HTML", reply_markup: kb });
  }
}

function readyKeyboard(s: Extract<Setup, { type: "setup" }>): InlineKeyboard {
  const max = s.src && s.src.kind !== "math" ? s.src.total : 50;
  const kb = new InlineKeyboard().text("🚀 BOSHLASH", "q:go").row();
  const counts = [...new Set([...[5, 10, 15, 20].filter((n) => n < max), Math.min(max, 20)])];
  for (const n of counts) {
    kb.text(`${s.count === n ? "✅ " : ""}${n} ta`, `q:cnt:${n}`);
  }
  kb.row();
  for (const sec of [15, 20, 30, 45]) kb.text(`${s.seconds === sec ? "✅ " : ""}${sec} s`, `q:sec:${sec}`);
  kb.row().text("🔙 Boshqa savollar", "q:back").text("❌ Bekor", "q:cancel");
  return kb;
}

function readyText(s: Extract<Setup, { type: "setup" }>): string {
  const count = s.src && s.src.kind !== "math" ? Math.min(s.count, s.src.total) : s.count;
  const minutes = Math.max(1, Math.round((count * (s.seconds + 6) + 10) / 60));
  return (
    `🎮 <b>Tayyor!</b>\n\n` +
    `👥 Guruh: <b>${esc(s.className)}</b>\n` +
    `📚 Savollar: ${esc(s.src ? srcLabel(s.src) : "—")}\n` +
    `❓ ${count} ta savol · ⏱ har biriga ${s.seconds} soniya\n` +
    `🕐 Taxminan ${minutes} daqiqa\n\n` +
    `<i>Kerak bo'lsa savollar soni va vaqtni o'zgartiring, keyin 🚀 BOSHLASH ni bosing.</i>`
  );
}

export async function showReady(ctx: Context, tgId: number, edit: boolean): Promise<void> {
  const s = getS(tgId);
  if (s.type !== "setup" || !s.src) return;
  if (s.src.kind !== "math" && s.count > s.src.total) {
    s.count = Math.max(1, s.src.total);
    setups.set(tgId, s);
  }
  const opts = { parse_mode: "HTML" as const, reply_markup: readyKeyboard(s) };
  if (edit) {
    await ctx.editMessageText(readyText(s), opts).catch(() => {});
  } else {
    await ctx.api.sendMessage(tgId, readyText(s), opts);
  }
}
