// Maktab guruh va kanallari: ro'yxat, uzish, majburiy a'zolik.
import { Refusal } from "../lib/reply-error.js";
import { idlarYubor, yuborildiAyt } from "../modules/students/guruh-idlar.js";
import type { Composer, Context } from "grammy";
import { esc, getLinkedChat, linkChat, sendToChat, unlinkChat, type ChatPurpose } from "../lib/tg-shared.js";
import { registerChatsList, showChats, ulashTanlovi } from "./chats-list.js";
import { B } from "./menu.js";
import { addChannel, loadSettings, removeChannel } from "./settings.js";
import { canUseClass, isManagement, isStaffLike, sameSchool, whoIs, type Who } from "./who.js";

// Kanal "maktab kanali" sifatida ulanganda — uni MAJBURIY a'zolik ro'yxatiga ham
// qo'shadi (o'quvchilar a'zo bo'lishi shart bo'ladi). Qo'shilish havolasini ham
// hisoblaydi: ochiq kanal → t.me/username; yopiq → invite link (bot admin bo'lgani uchun oladi).
export async function makeChannelMandatory(api: any, chatId: number, title: string, who: Who): Promise<void> {
  let link: string | undefined;
  try {
    const chat = await api.getChat(chatId);
    if (chat?.username) link = `https://t.me/${chat.username}`;
  } catch { /* jim */ }
  if (!link) {
    try {
      const inv = await api.exportChatInviteLink(chatId); // bot admin bo'lsa oladi
      if (inv) link = inv;
    } catch { /* havolasiz davom etamiz */ }
  }
  // id = raqamli chat id (getChatMember ham, uzish ham shu bilan ishlaydi)
  addChannel({ id: String(chatId), name: title, link, maktabId: who.maktab_id ?? undefined });
}

const TAKEN_TEXT = "⛔ Bu kanal yoki guruh boshqa maktabga ulangan. Avval o'sha maktab uni uzsin.";
export async function takenByOtherSchool(who: Who, chatId: number): Promise<boolean> {
  const linked = await getLinkedChat(chatId);
  return !!linked && (linked.purpose === "shaxsiy" ? who.maktab_id !== null : !sameSchool(who, linked.maktab_id));
}

export function registerChannels(priv: Composer<Context>): void {
  // ── Rahbar: guruh va kanallar ro'yxati ─────────────────────────────────────
  priv.hears(B.mChats, async (ctx) => {
    const who = await whoIs(ctx.from!.id);
    if (!isManagement(who)) { await ctx.reply("Bu bo'lim faqat maktab rahbariyati uchun."); return; }
    await showChats(ctx, who.maktab_id);
  });

  registerChatsList(priv);

  // Sinf guruhini ulash: faqat guruhi yo'q sinflar chiqadi
  const ulash = async (ctx: Context) => {
    const who = await whoIs(ctx.from!.id);
    if (!isStaffLike(who)) return;
    if (who.maktab_id === null) { await showChats(ctx, null); return; }
    const { matn, kb } = await ulashTanlovi(who, ctx.me.username);
    await ctx.reply(matn, { parse_mode: "HTML", reply_markup: kb });
  };
  priv.hears(B.ulash, ulash);
  priv.command("guruh", ulash);

  // Notanish odam ulagan guruhga ID ro'yxatini yuborishni tasdiqlash
  priv.callbackQuery(/^f:idl:(-?\d+)$/, async (ctx) => {
    const who = await whoIs(ctx.from.id);
    const chatId = Number(ctx.match[1]);
    const linked = await getLinkedChat(chatId);
    if (!linked?.class_id) { await ctx.answerCallbackQuery("Bu guruh uzilgan"); return; }
    const allowed = isManagement(who) ? sameSchool(who, linked.maktab_id) : !!who && (await canUseClass(who, linked.class_id));
    if (!allowed) { await ctx.answerCallbackQuery("⛔"); return; }
    await ctx.answerCallbackQuery("Yuborilmoqda...");
    try {
      await yuborildiAyt(chatId, await idlarYubor(chatId), [ctx.from.id]);
      await ctx.editMessageReplyMarkup().catch(() => {});
    } catch (err) {
      if (!(err instanceof Refusal)) throw err;
      await ctx.reply(`❌ ${err.message}`);
    }
  });

  priv.callbackQuery(/^f:unl:(-?\d+)$/, async (ctx) => {
    const who = await whoIs(ctx.from.id);
    const chatId = Number(ctx.match[1]);
    const linked = await getLinkedChat(chatId);
    if (!linked || linked.purpose === "shaxsiy") { await ctx.answerCallbackQuery("Bu guruh allaqachon uzilgan"); return; }
    const allowed = isManagement(who) ? sameSchool(who, linked.maktab_id) : !!who && !!linked.class_id && (await canUseClass(who, linked.class_id));
    if (!allowed) { await ctx.answerCallbackQuery("⛔"); return; }
    await unlinkChat(chatId);
    removeChannel(String(chatId)); // majburiy a'zolik ro'yxatidan ham olib tashlaymiz
    await ctx.answerCallbackQuery("Uzildi");
    await sendToChat(chatId, "ℹ️ Bu guruh maktab platformasidan uzildi.");
    if (isManagement(who)) {
      await ctx.deleteMessage().catch(() => {});
      await showChats(ctx, who.maktab_id);
    } else {
      await ctx.editMessageText(`✖️ «${esc(linked.title)}» guruhi uzildi.`, { parse_mode: "HTML" }).catch(() => {});
    }
  });

  // Bot kanalga qo'shilganda yuborilgan "ulash" tugmasi
  priv.callbackQuery(/^f:lnk:(school|teachers):(-?\d+)$/, async (ctx) => {
    const who = await whoIs(ctx.from.id);
    if (!isManagement(who)) { await ctx.answerCallbackQuery("⛔ Faqat rahbariyat"); return; }
    const purpose = ctx.match[1] as ChatPurpose;
    const chatId = Number(ctx.match[2]);
    if (await takenByOtherSchool(who, chatId)) { await ctx.answerCallbackQuery({ text: TAKEN_TEXT, show_alert: true }); return; }
    try {
      const chat = await ctx.api.getChat(chatId);
      const title = "title" in chat && chat.title ? chat.title : String(chatId);
      await linkChat({ chatId, chatType: chat.type, title, purpose, linkedBy: ctx.from.id });
      let extra = "";
      if (purpose === "school") {
        await makeChannelMandatory(ctx.api, chatId, title, who);
        // Majburiy a'zolik ishlashi uchun bot a'zolikni tekshira olishi SHART (kanalда admin bo'lishi).
        let can = false;
        try {
          const me = await ctx.api.getChatMember(chatId, ctx.me.id);
          can = me.status === "administrator" || me.status === "creator" || me.status === "member";
        } catch { can = false; }
        extra = can
          ? "\n\n📢 Bu kanal endi <b>majburiy</b> — o'quvchilar botdan foydalanish uchun unga a'zo bo'lishi shart."
          : "\n\n⚠️ <b>Diqqat:</b> bot bu kanalda a'zolikni tekshira olmayapti (admin emas). Majburiy a'zolik ishlashi uchun botni kanalga <b>ADMIN</b> qiling, so'ng <code>/majburiy</code> bilan tekshiring.";
      }
      await ctx.answerCallbackQuery("✅ Ulandi");
      await ctx.editMessageText(`✅ <b>${esc(title)}</b> ${purpose === "school" ? "maktab kanali" : "ustozlar guruhi"} sifatida ulandi.${extra}`, { parse_mode: "HTML" });
    } catch {
      await ctx.answerCallbackQuery("❌ Chat topilmadi");
    }
  });

  priv.callbackQuery("f:noop", (ctx) => ctx.answerCallbackQuery());

  // /kanal @username — maktab kanalini qo'lda ulash
  priv.command("kanal", async (ctx) => {
    const who = await whoIs(ctx.from!.id);
    if (!isManagement(who)) { await ctx.reply("⛔ Faqat maktab rahbariyati uchun."); return; }
    const arg = (typeof ctx.match === "string" ? ctx.match : "").trim();
    if (!arg) {
      await ctx.reply("Foydalanish: <code>/kanal @kanal_nomi</code> yoki <code>/kanal -100123...</code>\nBot kanalda admin bo'lishi kerak.", { parse_mode: "HTML" });
      return;
    }
    const id = arg.startsWith("@") || arg.startsWith("-") ? arg : `@${arg}`;
    let chat;
    try {
      chat = await ctx.api.getChat(id);
    } catch {
      await ctx.reply(
        "❌ Kanal/guruh topilmadi.\n\n" +
        "• Username to'g'rimi? Masalan: <code>/kanal @maktab3</code>\n" +
        "• Yopiq kanal bo'lsa, username o'rniga uning <b>-100...</b> ID sini yuboring\n" +
        "• Botni avval kanalga <b>admin</b> qilib qo'shing",
        { parse_mode: "HTML" }
      );
      return;
    }
    try {
      const me = await ctx.api.getChatMember(chat.id, ctx.me.id);
      if (me.status !== "administrator" && me.status !== "creator") {
        await ctx.reply(
          `❌ Bot bu kanalda <b>admin emas</b> (holati: <code>${me.status}</code>).\n\n` +
          "Kanal sozlamalari → Administratorlar → botni qo'shing, so'ng qayta <code>/kanal</code> yuboring.",
          { parse_mode: "HTML" }
        );
        return;
      }
    } catch {
      await ctx.reply("❌ Bot a'zolikni tekshira olmadi — botni kanalga <b>admin</b> qilib qo'shganingizni tekshiring.", { parse_mode: "HTML" });
      return;
    }
    if (await takenByOtherSchool(who, chat.id)) { await ctx.reply(TAKEN_TEXT); return; }
    const title = "title" in chat && chat.title ? chat.title : id;
    await linkChat({ chatId: chat.id, chatType: chat.type, title, purpose: "school", linkedBy: ctx.from!.id });
    await makeChannelMandatory(ctx.api, chat.id, title, who);
    await ctx.reply(
      `✅ <b>${esc(title)}</b> maktab kanali sifatida <b>ulandi</b> va <b>MAJBURIY a'zolik</b> yoqildi.\n\n` +
      "O'quvchilar endi unga a'zo bo'lishi shart. Tekshirish uchun: /majburiy",
      { parse_mode: "HTML" }
    );
  });

  // /majburiy — majburiy a'zolik holatini ko'rsatadi va nega ishlamayotganini aytadi (diagnostika)
  priv.command("majburiy", async (ctx) => {
    const who = await whoIs(ctx.from!.id);
    if (!isManagement(who)) { await ctx.reply("⛔ Faqat maktab rahbariyati uchun."); return; }
    const chans = loadSettings().channels.filter((c) => c.maktabId === undefined || sameSchool(who, c.maktabId));
    if (chans.length === 0) {
      await ctx.reply(
        "❌ <b>Hozircha majburiy kanal/guruh YO'Q.</b>\n\n" +
        "Ro'yxat bo'sh — shuning uchun o'quvchilardan a'zolik <b>so'ralmaydi</b>.\n\n" +
        "<b>Qanday qo'shiladi:</b>\n" +
        "1️⃣ Botni kanal/guruhga <b>ADMIN</b> qilib qo'shing\n" +
        "2️⃣ Shu yerda: <code>/kanal @kanal_nomi</code> (yoki <code>/kanal -100...</code>)\n\n" +
        "⚠️ Faqat <b>«maktab kanali»</b> qilib ulangan kanal majburiy bo'ladi. Oddiy «sinf guruhi» majburiy emas.",
        { parse_mode: "HTML" }
      );
      return;
    }
    const lines: string[] = [];
    let okCount = 0;
    for (const ch of chans) {
      try {
        const me = await ctx.api.getChatMember(ch.id, ctx.me.id);
        if (me.status === "administrator" || me.status === "creator") {
          lines.push(`✅ <b>${esc(ch.name)}</b> — bot admin, ishlaydi`);
          okCount++;
        } else if (me.status === "member") {
          lines.push(`⚠️ <b>${esc(ch.name)}</b> — bot a'zo, lekin admin emas (kanal bo'lsa admin shart)`);
          okCount++;
        } else {
          lines.push(`❌ <b>${esc(ch.name)}</b> — bot holati: <code>${me.status}</code> → ISHLAMAYDI`);
        }
      } catch {
        lines.push(`❌ <b>${esc(ch.name)}</b> (<code>${ch.id}</code>) — bot tekshira olmayapti (admin emas/chatdan chiqarilgan) → bu kanal uchun majburiy a'zolik ISHLAMAYDI`);
      }
    }
    await ctx.reply(
      `📋 <b>Majburiy a'zolik holati</b> (${chans.length} ta)\n\n` +
      lines.join("\n") +
      `\n\n━━━━━━━━━━\n` +
      (okCount > 0
        ? "ℹ️ <b>Muhim:</b> majburiy a'zolik faqat oddiy <b>o'quvchilarga</b> ta'sir qiladi. <b>Admin akkaunt doim o'tkaziladi</b> — shuning uchun o'zingiz bilan sinasangiz a'zolik so'ralmaydi. Sinash uchun <b>oddiy o'quvchi akkaunti</b> bilan botga <code>/start</code> bosing."
        : "❗️ Hech bir kanal to'g'ri sozlanmagan — ❌ larni to'g'rilang (botni ADMIN qiling), keyin qayta <code>/kanal</code> qiling."),
      { parse_mode: "HTML" }
    );
  });
}
