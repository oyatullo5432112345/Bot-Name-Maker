// Bosh adminning shaxsiy kanali: maktabga ulanmaydi, a'zolik majburiy bo'lmaydi, avtomatik xabar ketmaydi.
// Kanalga faqat admin /joyla bilan tanlagan xabar, tasdiqlangandan keyin chiqadi.
import { InlineKeyboard, type Composer, type Context } from "grammy";
import { query, queryOne } from "../lib/db.js";
import { esc, getLinkedChat, linkChat, unlinkChat } from "../lib/tg-shared.js";
import { removeChannel } from "./settings.js";
import { whoIs } from "./who.js";

interface Kanal { chat_id: number; title: string }
const kanallar = () => query<Kanal>("SELECT chat_id, title FROM tg_chats WHERE purpose = 'shaxsiy' ORDER BY created_at LIMIT 20");
const kanal = (id: number) => queryOne<Kanal>("SELECT chat_id, title FROM tg_chats WHERE purpose = 'shaxsiy' AND chat_id = $1", [id]);

/** Bosh adminmi (hamma maktablar egasi) */
async function boshAdmin(id: number): Promise<boolean> {
  const w = await whoIs(id);
  return !!w && w.maktab_id === null;
}

/** Bosh admin botni kanalga qo'shganda: maktabnikimi yoki o'zinikimi, so'raladi */
export const kanalTuri = (chatId: number): InlineKeyboard => new InlineKeyboard()
  .text("👤 Mening shaxsiy kanalim", `f:kn:u:${chatId}`).row()
  .text("🏫 Maktab kanali (a'zolik majburiy)", `f:lnk:school:${chatId}`).row()
  .text("❌ Ulanmasin", "f:kn:x:0");
export const kanalSavoli = (title: string): string =>
  `📢 Bot <b>${esc(title)}</b> kanaliga admin qilindi. Bu qanaqa kanal?\n\n` +
  "👤 <b>Shaxsiy:</b> faqat o'zingiz tanlagan xabar chiqadi, hech kimdan a'zolik so'ralmaydi.\n" +
  "🏫 <b>Maktab:</b> saytdagi e'lonlar chiqadi va o'quvchilar a'zo bo'lishi shart.";

const YORDAM = "Kanalga chiqadigan xabarni (matn, rasm yoki video) shu yerga yuboring, keyin unga <b>javob (reply)</b> qilib <code>/joyla</code> deb yozing.";

async function royxat(ctx: Context): Promise<void> {
  const bor = await kanallar();
  const kb = new InlineKeyboard();
  bor.forEach((k) => kb.text(`✖️ Uzish: ${k.title}`.slice(0, 44), `f:kn:d:${k.chat_id}`).row());
  await ctx.reply(bor.length ? `👤 <b>Shaxsiy kanallar</b>\n\n${bor.map((k) => `• ${esc(k.title)}`).join("\n")}\n\n${YORDAM}`
    : "👤 Shaxsiy kanal hali ulanmagan.\n\nKanalingiz sozlamalarida botni administrator qiling, keyin shu yerda «Mening shaxsiy kanalim» tugmasini bosing.",
  { parse_mode: "HTML", reply_markup: kb });
}

export function registerShaxsiyKanal(priv: Composer<Context>): void {
  priv.command("joyla", async (ctx) => {
    if (!(await boshAdmin(ctx.from!.id))) return;
    const xabar = ctx.message?.reply_to_message;
    const bor = await kanallar();
    if (!xabar || !bor.length) { await royxat(ctx); return; }
    const kb = new InlineKeyboard();
    bor.forEach((k) => kb.text(`✅ ${k.title}`.slice(0, 44), `f:kn:j:${k.chat_id}:${xabar.message_id}`).row());
    kb.text("❌ Bekor", "f:kn:x:0");
    await ctx.reply("Shu xabar qaysi kanalga chiqsin?", { reply_markup: kb, reply_parameters: { message_id: xabar.message_id } });
  });

  priv.callbackQuery(/^f:kn:([ujdx]):(-?\d+)(?::(\d+))?$/, async (ctx) => {
    if (!(await boshAdmin(ctx.from.id))) { await ctx.answerCallbackQuery("⛔"); return; }
    const tur = ctx.match[1], id = Number(ctx.match[2]);
    if (tur === "x") { await ctx.answerCallbackQuery("Bekor qilindi"); await ctx.editMessageText("Bekor qilindi.").catch(() => {}); return; }

    if (tur === "u") {
      const chat = await ctx.api.getChat(id).catch(() => null);
      if (chat?.type !== "channel") { await ctx.answerCallbackQuery("❌ Kanal topilmadi"); return; }
      const eski = await getLinkedChat(id);
      if (eski && eski.purpose !== "shaxsiy") { await ctx.answerCallbackQuery({ text: "Bu kanal maktabga ulangan. Avval uni uzing.", show_alert: true }); return; }
      await linkChat({ chatId: id, chatType: "channel", title: chat.title, purpose: "shaxsiy", linkedBy: ctx.from.id });
      removeChannel(String(id));
      await ctx.answerCallbackQuery("✅ Ulandi");
      await ctx.editMessageText(`✅ <b>${esc(chat.title)}</b> shaxsiy kanal sifatida ulandi.\nA'zolik majburiy emas, o'zidan hech narsa chiqmaydi.\n\n${YORDAM}`, { parse_mode: "HTML" });
      return;
    }

    const k = await kanal(id);
    if (!k) { await ctx.answerCallbackQuery("Bu kanal uzilgan"); return; }
    if (tur === "d") {
      await unlinkChat(id);
      await ctx.answerCallbackQuery("Uzildi");
      await ctx.editMessageText(`✖️ <b>${esc(k.title)}</b> uzildi.`, { parse_mode: "HTML" }).catch(() => {});
      return;
    }
    // Tugma darhol olib tashlanadi: ikki marta bosilsa kanalga ikkinchi nusxa ketmasin
    await ctx.answerCallbackQuery("Joylanmoqda...");
    const olindi = await ctx.editMessageText(`⏳ <b>${esc(k.title)}</b> kanaliga joylanmoqda...`, { parse_mode: "HTML" }).then(() => true, () => false);
    if (!olindi) return;
    const ketdi = await ctx.api.copyMessage(id, ctx.chat!.id, Number(ctx.match[3])).then(() => true, () => false);
    await ctx.editMessageText(ketdi ? `✅ <b>${esc(k.title)}</b> kanaliga chiqdi.`
      : `❌ <b>${esc(k.title)}</b> kanaliga chiqmadi. Bot kanalda administrator ekanini va xabar o'chirilmaganini tekshiring.`, { parse_mode: "HTML" }).catch(() => {});
  });
}
