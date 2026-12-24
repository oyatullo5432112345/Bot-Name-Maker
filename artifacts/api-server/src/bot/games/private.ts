// Shaxsiy chat: o'yinni sozlash, savollarni yozib yuborish, profil va liga.
import { InlineKeyboard, type Composer, type Context } from "grammy";
import { query, queryOne } from "../../lib/db.js";
import { esc, getLinkedChat } from "../../lib/tg-shared.js";
import { B, MENU_BUTTONS } from "../menu.js";
import { sendRating } from "../rating.js";
import { isManagement, whoIs } from "../who.js";
import { onAnswer } from "./engine.js";
import { sendClassLeague, sendProfile } from "./league.js";
import { VALID_MON_Q } from "./questions-source.js";
import { MATH_LEVEL_LABEL, parseQuestions, QUESTION_FORMAT_EXAMPLE, suggestLevel, type MathLevel } from "./questions.js";
import { chatsFor, openSetup, showReady, showSources } from "./setup.js";
import { getS, isStaff, loginOf, setups, type GameWho } from "./state.js";

export function registerGameSetup(priv: Composer<Context>): void {
  // ── Javoblar (poll_answer update'larida chat yo'q → shaxsiy composer'ga tushadi)
  priv.on("poll_answer", async (ctx) => {
    const a = ctx.pollAnswer;
    if (!a.user) return;
    await onAnswer(a.poll_id, a.user, a.option_ids);
  });

  // ── Kirish: menyu tugmasi yoki /oyin
  const entry = async (ctx: Context) => {
    if (!ctx.from) return;
    const who = await whoIs(ctx.from.id);
    if (!isStaff(who)) {
      await ctx.reply("🎮 O'yin sinf guruhida boshlanadi: guruh admini yoki o'qituvchi guruhda /oyin yozsin. Savollar o'sha yerda chiqadi!");
      return;
    }
    await openSetup(ctx, who);
  };
  priv.hears(B.game, entry);
  priv.command("oyin", entry);

  // ── Profil va liga
  const profile = async (ctx: Context) => {
    if (ctx.from) await sendProfile(ctx, ctx.from.id);
  };
  priv.command("profil", profile);
  priv.hears(B.gameProfile, profile);
  const league = async (ctx: Context) => {
    if (!ctx.from) return;
    const st = await queryOne<{ class_name: string }>("SELECT class_name FROM tg_player_stats WHERE tg_id = $1", [ctx.from.id]).catch(() => null);
    const who = await whoIs(ctx.from.id);
    const cls = st?.class_name || (who?.kind === "student" ? (who as GameWho & { class_name?: string }).class_name : "") || "";
    if (!cls) { await ctx.reply("Sinfingiz aniqlanmadi. Sinf guruhida /liga yozing."); return; }
    await sendClassLeague(ctx, cls, who?.maktab_id ?? null);
  };
  priv.command("liga", league);

  // O'quvchining "O'yinlar" bo'limi
  priv.hears(B.games, (ctx) => ctx.reply(
    "🎮 <b>O'yinlar</b>\n\n\"Bilimlar jangi\" sinf guruhida o'tadi. Tez va to'g'ri javob bering — ligangiz ko'tariladi.",
    {
      parse_mode: "HTML",
      reply_markup: new InlineKeyboard().text("👤 Profilim", "g:profil").text("🥇 Sinf ligasi", "g:liga").row().text("🏆 Haftalik reyting", "g:reyting"),
    }
  ));
  const sections = { profil: profile, liga: league, reyting: sendRating };
  priv.callbackQuery(/^g:(profil|liga|reyting)$/, async (ctx) => {
    await ctx.answerCallbackQuery();
    await sections[ctx.match[1] as keyof typeof sections](ctx);
  });

  // Guruhdan "Botni ochish" havolasi: /start oyin_<chatId>
  priv.command("start", async (ctx, next) => {
    const payload = typeof ctx.match === "string" ? ctx.match.trim() : "";
    const m = /^oyin_(-?\d+)$/.exec(payload);
    if (!m || !ctx.from) { await next(); return; }
    const chatId = Number(m[1]);
    const linked = await getLinkedChat(chatId);
    if (!linked) { await ctx.reply("Bu guruh hali ulanmagan. Guruhda /boglash yozing."); return; }
    const who = await whoIs(ctx.from.id);
    let groupAdmin = false;
    try {
      const mem = await ctx.api.getChatMember(chatId, ctx.from.id);
      groupAdmin = mem.status === "creator" || mem.status === "administrator";
    } catch { /* e'tiborsiz */ }
    const staff = isStaff(who) && (who.maktab_id == null || who.maktab_id === linked.maktab_id);
    if (!staff && !groupAdmin) { await ctx.reply("⛔ O'yinni guruh admini yoki o'qituvchi boshlaydi."); return; }
    const cls = linked.class_id ? await queryOne<{ name: string }>("SELECT name FROM classes WHERE id = $1", [linked.class_id]) : null;
    await openSetup(
      ctx,
      who ?? { kind: "guest", tgId: ctx.from.id },
      { chat_id: chatId, title: linked.title, purpose: linked.purpose, class_id: linked.class_id, class_name: cls?.name ?? null },
      { byGroupAdmin: !staff, starterName: [ctx.from.first_name, ctx.from.last_name].filter(Boolean).join(" ") }
    );
  });

  priv.callbackQuery("q:cancel", async (ctx) => {
    setups.set(ctx.from.id, { type: "idle" });
    await ctx.answerCallbackQuery("Bekor qilindi");
    await ctx.editMessageText("❌ O'yin sozlash bekor qilindi.").catch(() => {});
  });

  priv.callbackQuery(/^q:grp:(-?\d+)$/, async (ctx) => {
    await ctx.answerCallbackQuery();
    const who = await whoIs(ctx.from.id);
    if (!isStaff(who)) return;
    const chatId = Number(ctx.match[1]);
    const chat = (await chatsFor(who)).find((c) => c.chat_id === chatId);
    if (!chat) { await ctx.reply("⛔ Bu guruh sizga biriktirilmagan."); return; }
    await ctx.deleteMessage().catch(() => {});
    await openSetup(ctx, who, chat);
  });

  priv.callbackQuery("q:back", async (ctx) => {
    await ctx.answerCallbackQuery();
    const s = getS(ctx.from.id);
    if (s.type !== "setup") return;
    setups.set(ctx.from.id, { ...s, src: undefined, awaiting: false });
    await showSources(ctx, ctx.from.id, true);
  });

  priv.callbackQuery(/^q:src:(math|own|sets|mon|rid)$/, async (ctx) => {
    await ctx.answerCallbackQuery();
    const s = getS(ctx.from.id);
    if (s.type !== "setup") { await ctx.editMessageText("Sessiya tugagan. Qaytadan: 🎮 Sinf o'yini").catch(() => {}); return; }
    const kind = ctx.match[1];

    if (kind === "math") {
      const sug = suggestLevel(s.className);
      const kb = new InlineKeyboard();
      ([1, 2, 3] as MathLevel[]).forEach((l) => kb.text(`${l === sug ? "⭐ " : ""}${MATH_LEVEL_LABEL[l]}`, `q:lvl:${l}`));
      kb.row().text("🔙 Orqaga", "q:back");
      await ctx.editMessageText(
        `🧮 <b>Tez hisob</b>\n\nQaysi daraja? ⭐ — ${esc(s.className)} uchun tavsiya.\n\n` +
          `1–4 sinf: qo'shish, ayirish, ko'paytirish jadvali\n5–7 sinf: amallar tartibi, foiz, manfiy sonlar\n8–11 sinf: kvadrat, ildiz, tenglama, daraja`,
        { parse_mode: "HTML", reply_markup: kb }
      );
      return;
    }

    if (kind === "own") {
      setups.set(ctx.from.id, { ...s, awaiting: true });
      await ctx.editMessageText(
        `✍️ <b>Savollaringizni yozib yuboring</b>\n\n` +
          `Qoida juda oddiy:\n` +
          `• birinchi qator — savol\n` +
          `• <b>+</b> bilan — to'g'ri javob (bitta)\n` +
          `• <b>-</b> bilan — noto'g'ri javoblar\n` +
          `• savollar orasida bo'sh qator\n` +
          `• birinchi qatorga <code># Nom</code> yozsangiz — to'plam shu nom bilan saqlanadi\n\n` +
          `<b>Namuna</b> (nusxalab o'zgartiring):\n<pre>${esc(QUESTION_FORMAT_EXAMPLE)}</pre>\n` +
          `💡 Javoblarni istalgan tartibda yozing — bot o'yinda o'zi aralashtiradi.`,
        { parse_mode: "HTML", reply_markup: new InlineKeyboard().text("🔙 Orqaga", "q:back") }
      );
      return;
    }

    if (kind === "sets") {
      const rows = await query<{ id: string; title: string; n: number }>(
        `SELECT id, title, jsonb_array_length(questions)::int AS n FROM tg_quiz_sets
          WHERE owner_tg = $1 ORDER BY created_at DESC LIMIT 15`,
        [ctx.from.id]
      );
      const kb = new InlineKeyboard();
      rows.forEach((r) => kb.text(`📚 ${r.title.slice(0, 30)} (${r.n})`, `q:set:${r.id}`).row());
      kb.text("🔙 Orqaga", "q:back");
      await ctx.editMessageText("📚 <b>Saqlangan to'plamlaringiz</b>\n\nBirini tanlang:", { parse_mode: "HTML", reply_markup: kb });
      return;
    }

    if (kind === "mon") {
      const who = await whoIs(ctx.from.id);
      const rows = await query<{ id: string; title: string; subject: string; n: number }>(
        `SELECT t.id, t.title, t.subject, COUNT(q.id)::int AS n
           FROM monitoring_tests t JOIN monitoring_questions q ON q.test_id = t.id
          WHERE t.status <> 'open' AND ($2::boolean OR t.created_by_login = $1) AND ${VALID_MON_Q}
          GROUP BY t.id, t.title, t.subject, t.created_at
          ORDER BY t.created_at DESC LIMIT 15`,
        [who ? loginOf(who) : "", isManagement(who)]
      );
      const kb = new InlineKeyboard();
      rows.forEach((r) => kb.text(`📋 ${r.subject}: ${r.title}`.slice(0, 50) + ` (${r.n})`, `q:mon:${r.id}`).row());
      kb.text("🔙 Orqaga", "q:back");
      await ctx.editMessageText(
        "📋 <b>Platformadagi testlar</b>\n\n<i>Hozir ochiq (o'quvchilar ishlayotgan) testlar ko'rsatilmaydi — javoblar oshkor bo'lmasligi uchun.</i>",
        { parse_mode: "HTML", reply_markup: kb }
      );
      return;
    }

    // rid
    const n = await queryOne<{ n: number }>("SELECT COUNT(DISTINCT question)::int AS n FROM riddle_questions");
    setups.set(ctx.from.id, { ...s, src: { kind: "rid", total: n?.n ?? 0 } });
    await showReady(ctx, ctx.from.id, true);
  });

  priv.callbackQuery(/^q:lvl:([123])$/, async (ctx) => {
    await ctx.answerCallbackQuery();
    const s = getS(ctx.from.id);
    if (s.type !== "setup") return;
    setups.set(ctx.from.id, { ...s, src: { kind: "math", level: Number(ctx.match[1]) as MathLevel } });
    await showReady(ctx, ctx.from.id, true);
  });

  priv.callbackQuery(/^q:set:(.+)$/, async (ctx) => {
    await ctx.answerCallbackQuery();
    const s = getS(ctx.from.id);
    if (s.type !== "setup") return;
    const row = await queryOne<{ id: string; title: string; n: number }>(
      "SELECT id, title, jsonb_array_length(questions)::int AS n FROM tg_quiz_sets WHERE id = $1 AND owner_tg = $2",
      [ctx.match[1], ctx.from.id]
    );
    if (!row) return;
    setups.set(ctx.from.id, { ...s, src: { kind: "set", id: row.id, title: row.title, total: row.n } });
    await showReady(ctx, ctx.from.id, true);
  });

  priv.callbackQuery(/^q:mon:(.+)$/, async (ctx) => {
    await ctx.answerCallbackQuery();
    const s = getS(ctx.from.id);
    if (s.type !== "setup") return;
    const row = await queryOne<{ id: string; title: string; n: number }>(
      `SELECT t.id, t.title, COUNT(q.id)::int AS n FROM monitoring_tests t JOIN monitoring_questions q ON q.test_id = t.id
        WHERE t.id = $1 AND t.status <> 'open' AND ${VALID_MON_Q} GROUP BY t.id, t.title`,
      [ctx.match[1]]
    );
    if (!row) return;
    setups.set(ctx.from.id, { ...s, src: { kind: "mon", id: row.id, title: row.title, total: row.n } });
    await showReady(ctx, ctx.from.id, true);
  });

  priv.callbackQuery(/^q:cnt:(\d+)$/, async (ctx) => {
    const s = getS(ctx.from.id);
    if (s.type !== "setup") { await ctx.answerCallbackQuery(); return; }
    const n = Number(ctx.match[1]);
    await ctx.answerCallbackQuery(`${n} ta savol`);
    setups.set(ctx.from.id, { ...s, count: n });
    await showReady(ctx, ctx.from.id, true);
  });

  priv.callbackQuery(/^q:sec:(\d+)$/, async (ctx) => {
    const s = getS(ctx.from.id);
    if (s.type !== "setup") { await ctx.answerCallbackQuery(); return; }
    const sec = Math.min(120, Math.max(10, Number(ctx.match[1])));
    await ctx.answerCallbackQuery(`${sec} soniya`);
    setups.set(ctx.from.id, { ...s, seconds: sec });
    await showReady(ctx, ctx.from.id, true);
  });

  // ── O'qituvchi savollarini yozib yubordi
  priv.on("message", async (ctx, next) => {
    const s = getS(ctx.from.id);
    const text = ctx.message.text ?? "";
    if (s.type !== "setup" || !s.awaiting) { await next(); return; }
    if (text.startsWith("/") || MENU_BUTTONS.has(text)) {
      setups.set(ctx.from.id, { type: "idle" });
      await next();
      return;
    }
    if (!text) {
      await ctx.reply("Savollarni oddiy matn qilib yuboring (rasm yoki fayl emas).");
      return;
    }
    const parsed = parseQuestions(text);
    if (parsed.questions.length === 0) {
      await ctx.reply(
        `❌ Birorta ham savol o'qilmadi.\n\n${parsed.errors.slice(0, 5).map((e) => "• " + esc(e)).join("\n")}\n\nNamunaga qarab qayta yuboring.`,
        { parse_mode: "HTML" }
      );
      return;
    }
    const title = parsed.title ?? `To'plam — ${new Date().toLocaleDateString("uz-UZ", { timeZone: "Asia/Tashkent" })}`;
    const who = await whoIs(ctx.from.id);
    const row = await queryOne<{ id: string }>(
      "INSERT INTO tg_quiz_sets (owner_tg, owner_login, title, questions) VALUES ($1, $2, $3, $4) RETURNING id",
      [ctx.from.id, who ? loginOf(who) : "", title, JSON.stringify(parsed.questions)]
    );
    if (!row) { await ctx.reply("❌ Saqlashda xato. Qayta urinib ko'ring."); return; }
    setups.set(ctx.from.id, {
      ...s,
      awaiting: false,
      src: { kind: "set", id: row.id, title, total: parsed.questions.length },
      count: Math.min(s.count, parsed.questions.length) || parsed.questions.length,
    });
    let msg = `✅ <b>${parsed.questions.length} ta savol qabul qilindi</b> va "${esc(title)}" nomi bilan saqlandi.`;
    if (parsed.errors.length) {
      msg += `\n\n⚠️ Quyidagilar o'tkazib yuborildi:\n${parsed.errors.slice(0, 8).map((e) => "• " + esc(e)).join("\n")}`;
    }
    await ctx.reply(msg, { parse_mode: "HTML" });
    await showReady(ctx, ctx.from.id, false);
  });
}
