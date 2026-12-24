// O'yinni boshlash va boshqarish (o'qituvchi paneli).
import { InlineKeyboard, type Composer, type Context } from "grammy";
import { logger } from "../../lib/logger.js";
import { esc } from "../../lib/tg-shared.js";
import { isManagement, whoIs } from "../who.js";
import { introSVG, renderCard } from "./cards.js";
import { askNext, finish, prepareQuestionCard, reveal, sendCard, updatePanel } from "./engine.js";
import { games, roundPlan, srcLabel, type Game } from "./game.js";
import { loadQuestions } from "./questions-source.js";
import type { GQ } from "./questions.js";
import { getS, isStaff, loginOf, nameOf, setups } from "./state.js";

export function registerGameControl(priv: Composer<Context>): void {
  // ── 🚀 Boshlash
  priv.callbackQuery("q:go", async (ctx) => {
    const s = getS(ctx.from.id);
    if (s.type !== "setup" || !s.src) { await ctx.answerCallbackQuery("Sessiya tugagan"); return; }
    const who = await whoIs(ctx.from.id);
    const staffStarter = isStaff(who);
    if (!staffStarter && !s.byGroupAdmin) { await ctx.answerCallbackQuery("⛔"); return; }
    if (games.has(s.chatId)) { await ctx.answerCallbackQuery({ text: "Bu guruhda o'yin allaqachon ketmoqda", show_alert: true }); return; }

    await ctx.answerCallbackQuery("🚀 Boshlandi!");
    const questions = await loadQuestions(s.src, s.count).catch((err) => {
      logger.error({ err }, "Savollarni yuklashda xato");
      return [] as GQ[];
    });
    if (questions.length === 0) {
      await ctx.editMessageText("❌ Savollarni yuklab bo'lmadi. Boshqa manbani tanlang.", {
        reply_markup: new InlineKeyboard().text("🔙 Orqaga", "q:back"),
      }).catch(() => {});
      return;
    }
    setups.set(ctx.from.id, { type: "idle" });

    const g: Game = {
      api: ctx.api,
      chatId: s.chatId,
      className: s.className,
      classId: s.classId,
      teacherId: ctx.from.id,
      teacherName: staffStarter && who ? nameOf(who) : s.starterName ?? ctx.from.first_name,
      teacherLogin: staffStarter && who ? loginOf(who) : `tg:${ctx.from.id}`,
      awards: staffStarter && !s.byGroupAdmin,
      title: srcLabel(s.src),
      questions,
      rounds: roundPlan(questions.length),
      seconds: s.seconds,
      idx: -1,
      phase: "lobby",
      pauseRequested: false,
      pollId: null,
      pollMsgId: null,
      cardMsgId: null,
      nextCard: null,
      qStart: 0,
      qAnswers: new Map(),
      players: new Map(),
      timer: null,
      panelMsgId: ctx.callbackQuery.message?.message_id ?? null,
    };

    // Kirish kartochkasi + birinchi savol kartochkasini oldindan chizamiz
    const roundsCount = new Set(g.rounds).size;
    const introPng = await renderCard(
      introSVG({
        className: g.className,
        source: g.title,
        questions: questions.length,
        seconds: g.seconds,
        rounds: roundsCount,
        host: g.teacherName,
      })
    );
    const introCap =
      `<b>Bilimlar jangi boshlanadi!</b>\n` +
      `${esc(g.title)} · ${questions.length} savol · har biriga ${g.seconds} soniya\n\n` +
      `To'g'ri javob — 10 ball, tezlik uchun +5 gacha, 3 ta ketma-ket — +3.\n` +
      (roundsCount > 1 ? `Raundlar: I ×1 · II ×2 · Final ×3 — oxirgi savollar eng qimmat!\n` : "") +
      `\nBirinchi savol 10 soniyadan keyin. Javob — variantni bosing.`;
    const introId = await sendCard(g, introPng, introCap);
    if (introId === null) {
      await ctx.editMessageText("❌ Bot guruhga yoza olmadi. Bot guruhda borligini va yozish huquqi borligini tekshiring.").catch(() => {});
      return;
    }
    g.nextCard = prepareQuestionCard(g, 0);

    games.set(g.chatId, g);
    await updatePanel(g);
    g.timer = setTimeout(() => void askNext(g), 10_000);
  });

  // ── O'yin paytida boshqaruv (o'qituvchi paneli)
  const control = async (ctx: Context & { match: RegExpMatchArray | string | null | undefined }, action: "nx" | "ps" | "st") => {
    if (!ctx.from || !ctx.match || typeof ctx.match === "string") return;
    const chatId = Number(ctx.match[1]);
    const g = games.get(chatId);
    if (!g) { await ctx.answerCallbackQuery("O'yin allaqachon tugagan"); return; }
    const who = await whoIs(ctx.from.id);
    if (ctx.from.id !== g.teacherId && !isManagement(who)) { await ctx.answerCallbackQuery("⛔"); return; }

    if (action === "nx") {
      await ctx.answerCallbackQuery("⏭");
      if (g.phase === "question") {
        if (g.pollMsgId) await g.api.stopPoll(g.chatId, g.pollMsgId).catch(() => {});
        await reveal(g);
      } else if (g.phase === "reveal" || g.phase === "paused" || g.phase === "lobby") {
        g.pauseRequested = false;
        await askNext(g);
      }
      return;
    }
    if (action === "ps") {
      if (g.phase === "paused") {
        await ctx.answerCallbackQuery("▶️ Davom etamiz");
        await g.api.sendMessage(g.chatId, "▶️ Davom etamiz!").catch(() => {});
        await askNext(g);
      } else {
        g.pauseRequested = !g.pauseRequested;
        await ctx.answerCallbackQuery(g.pauseRequested ? "⏸ Shu savol tugagach to'xtaydi" : "Pauza bekor qilindi");
        await updatePanel(g);
      }
      return;
    }
    await ctx.answerCallbackQuery("⏹ Tugatilmoqda");
    await finish(g);
  };
  priv.callbackQuery(/^q:nx:(-?\d+)$/, (ctx) => control(ctx, "nx"));
  priv.callbackQuery(/^q:ps:(-?\d+)$/, (ctx) => control(ctx, "ps"));
  priv.callbackQuery(/^q:st:(-?\d+)$/, (ctx) => control(ctx, "st"));
}
