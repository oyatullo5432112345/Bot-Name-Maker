// Guruhdagi o'yin buyruqlari.
import { InlineKeyboard, type Composer, type Context } from "grammy";
import { queryOne } from "../../lib/db.js";
import { esc, getLinkedChat } from "../../lib/tg-shared.js";
import { groupAuth, type GroupAuth } from "../groups.js";
import { MEDALS } from "../rating.js";
import { whoIs } from "../who.js";
import { finish } from "./engine.js";
import { games, ranked } from "./game.js";
import { sendClassLeague, sendProfile } from "./league.js";
import { openSetup } from "./setup.js";

export function registerGameGroup(group: Composer<Context>): void {
  /** Guruh admini / o'qituvchiga shaxsiy chatda sozlash oynasini ochish */
  const openFromGroup = async (
    ctx: Context,
    user: { id: number; first_name: string; last_name?: string },
    auth: GroupAuth
  ): Promise<boolean> => {
    if (!ctx.chat) return false;
    const linked = await getLinkedChat(ctx.chat.id);
    if (!linked) return false;
    const cls = linked.class_id ? await queryOne<{ name: string }>("SELECT name FROM classes WHERE id = $1", [linked.class_id]) : null;
    const who = (await whoIs(user.id)) ?? { kind: "guest" as const, tgId: user.id };
    const starterName = auth.staff ? undefined : [user.first_name, user.last_name].filter(Boolean).join(" ");
    try {
      await openSetup(
        ctx,
        { ...who, tgId: user.id },
        { chat_id: ctx.chat.id, title: linked.title, purpose: linked.purpose, class_id: linked.class_id, class_name: cls?.name ?? null },
        { byGroupAdmin: !auth.staff, starterName }
      );
      return true;
    } catch {
      return false; // foydalanuvchi botga hali /start yozmagan — shaxsiy xabar yuborib bo'lmaydi
    }
  };

  group.command("oyin", async (ctx) => {
    if (games.has(ctx.chat.id)) {
      await ctx.reply("🎮 O'yin allaqachon ketmoqda! Boshqaruv — boshlovchining shaxsiy chatida.");
      return;
    }
    if (!(await getLinkedChat(ctx.chat.id))) {
      await ctx.reply("Avval guruhni sinfga ulang: /boglash");
      return;
    }
    const auth = await groupAuth(ctx);
    if (!auth.ok) {
      await ctx.reply("🎮 O'yinni guruh admini yoki o'qituvchi boshlaydi. Tayyor turing! 😉");
      return;
    }
    const setupKb = new InlineKeyboard().text("⚙️ O'yinni sozlash", "g:oyin");
    // Anonim admin — kimligini bilmaymiz, tugma orqali aniqlaymiz
    if (auth.anonymous || !ctx.from) {
      await ctx.reply("🎮 <b>Bilimlar jangi</b>\n\nSozlamalarni ochish uchun pastdagi tugmani bosing (faqat adminlar/o'qituvchilar).", {
        parse_mode: "HTML",
        reply_markup: setupKb,
      });
      return;
    }
    if (await openFromGroup(ctx, ctx.from, auth)) {
      await ctx.reply(`🎮 ${esc(auth.name)}, sozlamalarni shaxsiy chatga yubordim — 2 ta tugma va boshlaymiz!`, {
        parse_mode: "HTML",
        reply_markup: new InlineKeyboard().url("⚙️ Sozlamalarni ochish", `https://t.me/${ctx.me.username}`),
      });
    } else {
      await ctx.reply("🎮 Sozlash uchun botni oching va START ni bosing 👇", {
        reply_markup: new InlineKeyboard().url("🤖 Botni ochish", `https://t.me/${ctx.me.username}?start=oyin_${ctx.chat.id}`),
      });
    }
  });

  group.callbackQuery("g:oyin", async (ctx) => {
    if (!ctx.chat) { await ctx.answerCallbackQuery(); return; }
    if (games.has(ctx.chat.id)) { await ctx.answerCallbackQuery({ text: "O'yin allaqachon ketmoqda", show_alert: true }); return; }
    const auth = await groupAuth(ctx);
    if (!auth.ok) { await ctx.answerCallbackQuery({ text: "⛔ Faqat guruh admini yoki o'qituvchi", show_alert: true }); return; }
    if (await openFromGroup(ctx, ctx.from, auth)) {
      await ctx.answerCallbackQuery({ text: "✅ Sozlamalar shaxsiy chatda!", show_alert: false });
    } else {
      await ctx.answerCallbackQuery({ url: `https://t.me/${ctx.me.username}?start=oyin_${ctx.chat.id}` });
    }
  });

  group.command("oyin_stop", async (ctx) => {
    const g = games.get(ctx.chat.id);
    if (!g) return;
    const auth = await groupAuth(ctx);
    if (ctx.from?.id !== g.teacherId && !auth.ok) {
      await ctx.reply("⛔ O'yinni faqat boshlovchi, guruh admini yoki o'qituvchi to'xtata oladi.");
      return;
    }
    await finish(g);
  });

  group.command("profil", async (ctx) => {
    if (!ctx.from || ctx.from.id === 1087968824 || ctx.from.is_bot) return;
    await sendProfile(ctx, ctx.from.id);
  });

  group.command("liga", async (ctx) => {
    const linked = await getLinkedChat(ctx.chat.id);
    const cls = linked?.class_id ? await queryOne<{ name: string }>("SELECT name FROM classes WHERE id = $1", [linked.class_id]) : null;
    if (!cls) { await ctx.reply("Bu guruh sinfga ulanmagan: /boglash"); return; }
    await sendClassLeague(ctx, cls.name, linked?.maktab_id ?? null);
  });

  group.command("natija", async (ctx) => {
    const g = games.get(ctx.chat.id);
    if (!g) { await ctx.reply("Hozir o'yin ketmayapti. O'qituvchi /oyin bilan boshlaydi."); return; }
    const list = ranked(g).slice(0, 10);
    await ctx.reply(
      `🏅 <b>Joriy hisob</b> (${Math.max(0, g.idx + 1)}/${g.questions.length})\n\n` +
        (list.length ? list.map((p, i) => `${p.score > 0 ? MEDALS[i] ?? `${i + 1}.` : `${i + 1}.`} ${esc(p.name)} — ${p.score}`).join("\n") : "Hali hech kim javob bermadi"),
      { parse_mode: "HTML" }
    );
  });
}
