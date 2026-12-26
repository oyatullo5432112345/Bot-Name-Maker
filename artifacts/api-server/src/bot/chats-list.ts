// Bot: guruh va kanallar bo'limi. Avval guruhi yo'q sinflar (bosib ulanadi), ulanganlari alohida oynada.
// Faqat shaxsiy chatda chiqadi, guruhga hech narsa yuborilmaydi.
import { InlineKeyboard, type Composer, type Context } from "grammy";
import { query, queryOne } from "../lib/db.js";
import { esc } from "../lib/tg-shared.js";
import { ulanmaganlar, ulashHavola } from "../modules/students/guruh-ulash.js";
import { classesFor, classesOfSchool, isManagement, whoIs, type ClassRef, type Who } from "./who.js";

interface Oyna { matn: string; kb?: InlineKeyboard }

const ULASH_YOLI = "Sinfni bosing va guruhingizni tanlang. Bot guruhga o'zi qo'shiladi va ulanadi 👇";

/** Har tugma Telegramning guruh tanlash oynasini ochadi */
function sinfTugmalari(bot: string, sinflar: ClassRef[]): InlineKeyboard {
  const kb = new InlineKeyboard();
  sinflar.slice(0, 80).forEach((c, i) => { kb.url(c.name, ulashHavola(bot, c.id)); if (i % 4 === 3) kb.row(); });
  return kb.row();
}

/** O'qituvchi va rahbarga: o'z sinflaridan guruhi yo'qlari */
export async function ulashTanlovi(who: Who, bot: string): Promise<Oyna> {
  const ozi = await classesFor(who);
  const bosh = await ulanmaganlar(ozi);
  if (bosh.length) return { matn: `🔗 <b>Sinf guruhini ulash</b>\n\n${ULASH_YOLI}`, kb: sinfTugmalari(bot, bosh) };
  return { matn: ozi.length ? "✅ Sinflaringizning guruhlari ulangan." : "Sizga hali sinf biriktirilmagan. Maktab rahbariyatiga murojaat qiling." };
}

const TUR: Record<string, string> = { school: "🏫 Maktab", teachers: "👨‍🏫 Ustozlar", tuman: "🏙 Tuman davomati", class: "👥 Sinf" };
interface Ulangan { chat_id: number; title: string; purpose: string; sinf: string | null }

const ulanganlar = (mid: number | null) => query<Ulangan>(
  `SELECT t.chat_id, t.title, t.purpose, c.name AS sinf FROM tg_chats t LEFT JOIN classes c ON c.id = t.class_id
    WHERE t.purpose <> 'shaxsiy' AND ($1::int IS NULL OR t.maktab_id = $1)`, [mid]);

async function maktabOynasi(mid: number, bosh: boolean, bot: string): Promise<Oyna> {
  const m = await queryOne<{ nom: string }>("SELECT nom FROM maktablar WHERE id = $1", [mid]);
  const sinflar = await classesOfSchool(mid);
  const qolgan = await ulanmaganlar(sinflar);
  const kb = sinfTugmalari(bot, qolgan);
  if ((await ulanganlar(mid)).length) kb.text("✅ Ulangan guruhlar", `f:ch:u:${mid}`).row();
  kb.text("❓ Kanal va ustozlar guruhi", `f:ch:y:${mid}`);
  if (bosh) kb.row().text("⬅️ Maktablar", "f:ch:m");
  const holat = !sinflar.length ? "Bu maktabda hali sinf yaratilmagan." : qolgan.length ? `<b>Guruhi yo'q sinflar: ${qolgan.length}</b>\n${ULASH_YOLI}` : "🎉 Hamma sinfning guruhi ulangan.";
  return { matn: `🔗 <b>${esc(m?.nom || `${mid}-maktab`)}: guruh va kanallar</b>\n\n✅ Ulangan sinflar: <b>${sinflar.length - qolgan.length}</b> / ${sinflar.length}\n\n${holat}`, kb };
}

/** Bosh admin: maktablar va har birida nechta sinf ulangani */
async function maktablarOynasi(): Promise<Oyna> {
  const rows = await query<{ id: number; nom: string; jami: number; ulangan: number }>(
    `SELECT m.id, m.nom, COUNT(c.id)::int AS jami,
            COUNT(c.id) FILTER (WHERE EXISTS (SELECT 1 FROM tg_chats t WHERE t.purpose = 'class' AND t.class_id = c.id))::int AS ulangan
       FROM maktablar m LEFT JOIN classes c ON c.maktab_id = m.id AND c.name <> ''
      WHERE m.deleted_at IS NULL GROUP BY m.id, m.nom ORDER BY m.id`);
  const kb = new InlineKeyboard();
  rows.forEach((r, i) => {
    kb.text(`${r.jami && r.ulangan === r.jami ? "✅" : "🏫"} ${r.nom || `${r.id}-maktab`} · ${r.ulangan}/${r.jami}`, `f:ch:s:${r.id}`);
    if (i % 2 === 1) kb.row();
  });
  const jami = rows.reduce((n, r) => n + r.jami, 0), ulangan = rows.reduce((n, r) => n + r.ulangan, 0);
  return { matn: `🔗 <b>Guruh va kanallar</b>\n\n✅ Ulangan sinflar: <b>${ulangan}</b> / ${jami}\n\nMaktabni tanlang 👇`, kb };
}

async function ulanganOynasi(mid: number): Promise<Oyna> {
  const rows = (await ulanganlar(mid)).sort((a, b) => (a.sinf ?? "").localeCompare(b.sinf ?? "", "uz", { numeric: true }));
  const kb = new InlineKeyboard();
  rows.slice(0, 80).forEach((r) => kb.text(`✖️ ${r.sinf ?? TUR[r.purpose] ?? ""} · ${r.title}`.slice(0, 44), `f:unl:${r.chat_id}`).row());
  kb.text("⬅️ Orqaga", `f:ch:s:${mid}`);
  return { matn: rows.length ? "✅ <b>Ulangan guruhlar</b>\n\nTugmani bossangiz, o'sha guruh platformadan uziladi." : "Ulangan guruh yo'q.", kb };
}

const YORDAM =
  "📢 <b>Maktab kanali</b>\nBotni kanalga admin qiling. Tasdiqlash tugmasi o'zi keladi.\nYoki: <code>/kanal @kanal_nomi</code>\n\n" +
  "👨‍🏫 <b>Ustozlar guruhi</b>\nBotni guruhga qo'shing va guruhda yozing: <code>/boglash ustozlar</code>\n\n" +
  "🏫 <b>Maktab umumiy guruhi</b>\nGuruhda yozing: <code>/boglash maktab</code>";

/** maktabId: null — bosh admin, avval maktab tanlanadi */
export async function showChats(ctx: Context, maktabId: number | null): Promise<void> {
  if (ctx.chat?.type !== "private") return;
  const { matn, kb } = maktabId === null ? await maktablarOynasi() : await maktabOynasi(maktabId, false, ctx.me.username);
  await ctx.reply(matn, { parse_mode: "HTML", reply_markup: kb });
}

export function registerChatsList(priv: Composer<Context>): void {
  priv.callbackQuery(/^f:ch:([msuy])(?::(\d+))?$/, async (ctx) => {
    const who = await whoIs(ctx.from.id);
    // Maktab rahbari faqat o'z maktabini ko'radi, tugmadagi raqam almashtirilsa ham
    const mid = isManagement(who) ? who.maktab_id ?? Number(ctx.match[2]) : null;
    if (!isManagement(who) || (ctx.match[1] !== "m" && !mid) || (ctx.match[1] === "m" && who.maktab_id !== null)) { await ctx.answerCallbackQuery("⛔"); return; }
    await ctx.answerCallbackQuery();
    const { matn, kb }: Oyna = ctx.match[1] === "m" ? await maktablarOynasi()
      : ctx.match[1] === "u" ? await ulanganOynasi(mid!)
      : ctx.match[1] === "y" ? { matn: YORDAM, kb: new InlineKeyboard().text("⬅️ Orqaga", `f:ch:s:${mid}`) }
      : await maktabOynasi(mid!, who.maktab_id === null, ctx.me.username);
    await ctx.editMessageText(matn, { parse_mode: "HTML", reply_markup: kb }).catch(() => {});
  });
}
