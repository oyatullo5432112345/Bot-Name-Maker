// /admin: bosh admin uchun — majburiy kanallar, salomlashuv matni va a'zolik eslatmasini tarqatish.
import { InlineKeyboard, type Bot, type Context } from "grammy";
import { query } from "../lib/db.js";
import { esc, isRealTelegramId, sleep } from "../lib/tg-shared.js";
import { B } from "./menu.js";
import { channelNames, subscribeKeyboard } from "./membership.js";
import { createSessionStore } from "./session-store.js";
import { addChannel, loadSettings, removeChannel, setWelcomeMessage } from "./settings.js";

type State = { type: "idle" } | { type: "channel" } | { type: "message" };

const states = createSessionStore<State>("bot_admin", { type: "idle" });
void states.loadAll();

export const resetAdminPanel = (userId: number): void => {
  if ((states.get(userId)?.type ?? "idle") !== "idle") states.set(userId, { type: "idle" });
};

const PANEL_TEXT = "⚙️ <b>Admin panel</b>\n\nNimani sozlamoqchisiz?";
const panelMenu = () => new InlineKeyboard()
  .text("📋 Kanallar sozlamasi", "admin_channels").row()
  .text("✏️ Xabar matnini tahrirlash", "admin_edit_msg").row()
  .text("👁 Xabarni ko'rish", "admin_preview").row()
  .text("🔙 Yopish", "admin_close");

function channelsText(): string {
  return `📋 <b>Majburiy kanallar</b> (${loadSettings().channels.length} ta)\n\nO'chirish uchun kanal nomini bosing:`;
}
function channelsMenu(): InlineKeyboard {
  const kb = new InlineKeyboard();
  const { channels } = loadSettings();
  if (channels.length === 0) kb.text("— Kanallar yo'q —", "noop").row();
  for (const ch of channels) {
    kb.text(`❌ ${ch.name} (${ch.maktabId ? `${ch.maktabId}-maktab` : "hammaga"})`.slice(0, 60), `del_channel:${ch.id}`).row();
  }
  return kb.text("➕ Kanal qo'shish", "add_channel").row().text("🔙 Orqaga", "admin_panel");
}

export function registerAdminPanel(bot: Bot, o: { websiteUrl: string; isAdmin: (id: number) => boolean }): void {
  /** Faqat bosh admin bosa oladigan tugma */
  const button = (data: string | RegExp, run: (ctx: Context & { match: string | RegExpMatchArray }) => Promise<unknown>) =>
    bot.callbackQuery(data, async (ctx) => {
      if (!o.isAdmin(ctx.from.id)) { await ctx.answerCallbackQuery("⛔ Ruxsat yo'q"); return; }
      await run(ctx);
      await ctx.answerCallbackQuery().catch(() => {});
    });
  const welcomeButton = () => new InlineKeyboard().url("Boshlash", `${o.websiteUrl}/login`);

  // Boshqalarga bu bo'lim borligi ham bilinmaydi (access.ts)
  const openPanel = async (ctx: Context) => {
    if (o.isAdmin(ctx.from?.id ?? 0)) await ctx.reply(PANEL_TEXT, { parse_mode: "HTML", reply_markup: panelMenu() });
  };
  bot.command("admin", openPanel);
  bot.hears(B.settings, openPanel);

  button("admin_panel", async (ctx) => {
    resetAdminPanel(ctx.from!.id);
    await ctx.editMessageText(PANEL_TEXT, { parse_mode: "HTML", reply_markup: panelMenu() });
  });
  button("admin_channels", async (ctx) => {
    resetAdminPanel(ctx.from!.id);
    await ctx.editMessageText(channelsText(), { parse_mode: "HTML", reply_markup: channelsMenu() });
  });
  button("add_channel", async (ctx) => {
    states.set(ctx.from!.id, { type: "channel" });
    await ctx.editMessageText(
      "➕ <b>Kanal qo'shish</b>\n\nKanal username yoki ID sini yuboring.\n\nMisol: <code>@MyChannel</code> yoki <code>-1001234567890</code>\n\n" +
      "Bot shu kanalda admin bo'lishi kerak! Bu yerda qo'shilgan kanal hamma maktabga majburiy bo'ladi.",
      { parse_mode: "HTML", reply_markup: new InlineKeyboard().text("❌ Bekor qilish", "admin_channels") }
    );
  });
  button(/^del_channel:(.+)$/, async (ctx) => {
    removeChannel(ctx.match[1]!);
    await ctx.editMessageText(channelsText(), { parse_mode: "HTML", reply_markup: channelsMenu() });
  });
  button("admin_edit_msg", async (ctx) => {
    states.set(ctx.from!.id, { type: "message" });
    await ctx.editMessageText(
      `✏️ <b>Xabar matnini tahrirlash</b>\n\nHozirgi matn:\n<pre>${esc(loadSettings().welcomeMessage)}</pre>\n\n` +
      "Yangi matnni yuboring. <code>*qalin*</code> va <code>_kursiv_</code> yozish mumkin.\n\n⚠️ Platformaga kirish tugmasi doim qo'shiladi.",
      { parse_mode: "HTML", reply_markup: new InlineKeyboard().text("❌ Bekor qilish", "admin_panel") }
    );
  });
  button("admin_preview", (ctx) =>
    ctx.reply(loadSettings().welcomeMessage, { parse_mode: "Markdown", reply_markup: welcomeButton() })
      .catch(() => ctx.reply(loadSettings().welcomeMessage, { reply_markup: welcomeButton() })));
  button("admin_close", (ctx) => ctx.deleteMessage().catch(() => {}));
  bot.callbackQuery("noop", (ctx) => ctx.answerCallbackQuery());

  bot.command(["majburiy_yubor", "eslatma"], async (ctx) => {
    if (!o.isAdmin(ctx.from?.id ?? 0)) return;
    await askMembershipReminder(ctx);
  });
  button("remind_go", sendMembershipReminder);

  bot.on("message:text", async (ctx, next) => {
    const state = states.get(ctx.from.id) ?? { type: "idle" };
    if (!o.isAdmin(ctx.from.id)) await next();
    else if (state.type === "channel") await saveChannel(ctx, ctx.message.text.trim());
    else if (state.type === "message") await saveWelcome(ctx, ctx.message.text.trim(), welcomeButton());
    else await next();
  });
}

async function saveChannel(ctx: Context, input: string): Promise<void> {
  const id = input.startsWith("@") || input.startsWith("-") ? input : `@${input}`;
  const list = new InlineKeyboard().text("📋 Kanallar ro'yxati", "admin_channels");
  let name: string;
  try {
    const chat = await ctx.api.getChat(id);
    name = ("title" in chat && chat.title) || id;
  } catch {
    await ctx.reply("❌ Kanal topilmadi yoki bot kanalda admin emas.\n\nBotni kanalga admin qilib qo'ying va nomini qayta yuboring.", {
      reply_markup: new InlineKeyboard().text("❌ Bekor qilish", "admin_channels"),
    });
    return;
  }
  resetAdminPanel(ctx.from!.id);
  await ctx.reply(addChannel({ id, name }) ? `✅ Kanal qo'shildi: ${name} (${id})` : `⚠️ Bu kanal allaqachon mavjud: ${id}`, { reply_markup: list });
}

/** Avval ko'rsatib ko'ramiz: belgilari buzuq matn saqlansa, /start chiroyli chiqmaydi */
async function saveWelcome(ctx: Context, text: string, reply_markup: InlineKeyboard): Promise<void> {
  try {
    await ctx.reply(text, { parse_mode: "Markdown", reply_markup });
  } catch {
    await ctx.reply("❌ Matnda * yoki _ belgisi yopilmagan. To'g'rilab, qayta yuboring.");
    return;
  }
  setWelcomeMessage(text);
  resetAdminPanel(ctx.from!.id);
  await ctx.reply("✅ Xabar matni yangilandi. Endi hammaga shu matn ko'rsatiladi.", {
    reply_markup: new InlineKeyboard().text("⚙️ Admin panel", "admin_panel"),
  });
}

/** Kimga yuboriladi: har kimga faqat o'z maktabi va umumiy kanallar */
async function reminderTargets(): Promise<{ id: number; channels: string[] }[]> {
  const { channels } = loadSettings();
  const people = await query<{ id: number; maktab_id: number | null }>(
    `SELECT telegram_id AS id, maktab_id FROM users WHERE telegram_id IS NOT NULL
     UNION SELECT telegram_id, maktab_id FROM staff WHERE telegram_id IS NOT NULL`);
  const groups = await query<{ id: number; maktab_id: number | null }>("SELECT chat_id AS id, maktab_id FROM tg_chats");
  return [...people.filter((p) => isRealTelegramId(p.id)), ...groups]
    .map((t) => ({ id: Number(t.id), channels: channels.filter((c) => c.maktabId === undefined || c.maktabId === t.maktab_id).map((c) => c.id) }))
    .filter((t) => t.channels.length > 0);
}

const reminderText = (channels: string[]): string =>
  "📢 <b>Diqqat!</b>\n\nToshloq tuman platformasidan foydalanish uchun quyidagi kanal(lar)ga a'zo bo'lishingiz <b>shart</b> 👇\n\n" + esc(channelNames(channels));

/** Avval ko'rsatadi va so'raydi; tasdiqsiz hech kimga ketmaydi */
async function askMembershipReminder(ctx: Context): Promise<void> {
  const { channels } = loadSettings();
  if (channels.length === 0) {
    await ctx.reply("❌ Majburiy kanal yo'q. Avval /kanal bilan kanal/guruh ulang, so'ng qayta urinib ko'ring.");
    return;
  }
  const targets = await reminderTargets();
  if (targets.length === 0) { await ctx.reply("Eslatma yuboriladigan odam yoki guruh yo'q."); return; }
  await ctx.reply(
    `${reminderText(channels.map((c) => c.id))}\n\n━━━━━━━━━━\nShu xabar <b>${targets.length}</b> ta odam va guruhga ketadi. Yuboramizmi?`,
    { parse_mode: "HTML", reply_markup: new InlineKeyboard().text("✅ Yuborish", "remind_go").row().text("❌ Bekor qilish", "admin_close") }
  );
}

async function sendMembershipReminder(ctx: Context): Promise<void> {
  const targets = await reminderTargets();
  // Tugma darrov yo'qoladi: ikki marta bosilsa, ikki marta ketmaydi. Olib tashlab bo'lmasa — yubormaymiz
  const claimed = await ctx.editMessageText(`⏳ Yuborilmoqda... (${targets.length} ta odam va guruh). Biroz kuting.`).then(() => true).catch(() => false);
  if (!claimed) return;
  let ok = 0;
  for (const t of targets) {
    try {
      await ctx.api.sendMessage(t.id, reminderText(t.channels),
        { parse_mode: "HTML", reply_markup: subscribeKeyboard(t.channels), link_preview_options: { is_disabled: true } });
      ok++;
    } catch { /* bloklagan yoki chiqib ketgan */ }
    await sleep(45);
  }
  await ctx.reply(`✅ Tayyor!\n\n📤 Yuborildi: <b>${ok}</b>\n❌ Yuborilmadi (bloklagan yoki chiqib ketgan): <b>${targets.length - ok}</b>`, { parse_mode: "HTML" });
}
