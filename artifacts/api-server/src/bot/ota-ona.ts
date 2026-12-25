// Ota-ona bo'limi: kelmaslik arizasini botdan yuborish, holatini ko'rish va qaytarib olish.
// Ota-ona saytdagi sahifasidan bir marta ulanadi (/start ota_<kalit>), hisob ochish shart emas.
import { InlineKeyboard, type Composer, type Context } from "grammy";
import { Refusal } from "../lib/reply-error.js";
import { esc, uzDateStr } from "../lib/tg-shared.js";
import { addDays } from "../modules/faceid/clock.js";
import { MAX_KUN, OLDINGA, ORQAGA, arizaQaytar, arizaYubor, bolaArizalari, oraliq, type Ariza } from "../modules/ota-ona/ariza.js";
import { farzandUla, farzandlar, type Farzand } from "../modules/ota-ona/telegram.js";
import { haftalikXulosa } from "../modules/ota-ona/haftalik.js";
import { B, WEBSITE_URL, sendMainMenu, siteButton } from "./menu.js";
import { getF, setF, type FState } from "./state.js";

type Qoralama = Extract<FState, { type: "ariza" }>;

const SABABLAR = ["Kasal", "Shifokorga boradi", "Oilaviy sabab"];
const HOLAT: Record<Ariza["holat"], string> = { kutilmoqda: "⏳ Ko'rib chiqilmoqda", tasdiqlandi: "✅ Tasdiqlandi", rad: "❌ Rad etildi" };
const HAFTA = ["Yak", "Du", "Se", "Chor", "Pay", "Ju", "Shan"];
const ESKIRGAN = "Bu tugma eskirgan. /ariza yuboring.";
const ULANMAGAN =
  "Ariza yuborish uchun avval farzandingizga ulaning:\n\n" +
  "1. Sinf rahbari bergan ota-ona havolasini oching.\n" +
  "2. \"Telegram botga ulash\" tugmasini bosing.\n\n" +
  "Havola yo'qmi? Sinf rahbaringizdan so'rang.";

const kunNomi = (d: string) => `${HAFTA[new Date(d).getUTCDay()]} ${d.slice(8)}.${d.slice(5, 7)}`;
const bekorTugma = (kb: InlineKeyboard) => kb.row().text("❌ Bekor qilish", "oa:yop");
const HTML = { parse_mode: "HTML" } as const;

/** Tugma bosilgan xabarni yangilaydi: chat uzun bo'lib ketmaydi */
async function chiqar(ctx: Context, matn: string, reply_markup: InlineKeyboard): Promise<void> {
  if (ctx.callbackQuery) await ctx.editMessageText(matn, { ...HTML, reply_markup }).catch(() => ctx.reply(matn, { ...HTML, reply_markup }));
  else await ctx.reply(matn, { ...HTML, reply_markup });
}

/** Havola kaliti bilan ulaydi; false — havola ishlamaydi (odamga aytildi) */
export async function otaOnaUla(ctx: Context, kalit: string): Promise<boolean> {
  const bola = await farzandUla(ctx.from!.id, kalit);
  await ctx.reply(bola
    ? `✅ Ulandingiz: <b>${esc(bola.full_name)}</b>, ${esc(bola.class_name)} sinf.\n\nHar shanba kechqurun haftalik xulosa keladi: davomat, baholar va uy vazifasi. Farzandingiz maktabga kelolmasa, shu yerdan ariza yuborasiz.`
    : "Bu havola ishlamaydi. Sinf rahbaridan yangisini so'rang.", HTML);
  return Boolean(bola);
}

/** Ota-onaning bosh oynasi: farzandlari va arizalari. Ulanmagan odamga — false */
export async function otaOnaBoshi(ctx: Context): Promise<boolean> {
  const bolalar = await farzandlar(ctx.from!.id);
  if (bolalar.length === 0) return false;
  await sendMainMenu(ctx, ctx.from!.id, `Ariza uchun "${B.ariza}" tugmasini bosing 👇`);
  await arizalarim(ctx, bolalar);
  return true;
}

async function arizalarim(ctx: Context, bolalar: Farzand[]): Promise<void> {
  const kb = new InlineKeyboard().text("📊 Shu hafta", "oa:hafta").text("✍️ Yangi ariza", "oa:yangi").row();
  const qismlar: string[] = [];
  for (const b of bolalar) {
    const arizalar = (await bolaArizalari(b.login)).slice(0, 5);
    qismlar.push(`👤 <b>${esc(b.full_name)}</b>, ${esc(b.class_name)}\n` + (arizalar.length === 0 ? "Ariza yo'q" : arizalar.map((a) =>
      `📅 ${oraliq(a.boshi, a.oxiri)}: ${esc(a.sabab)}\n${HOLAT[a.holat]}${a.javob ? `. Javob: ${esc(a.javob)}` : ""}`).join("\n\n")));
    for (const a of arizalar) if (a.holat === "kutilmoqda") kb.text(`↩️ Qaytarib olish: ${oraliq(a.boshi, a.oxiri)}`, `oa:q:${a.id}`).row();
  }
  await chiqar(ctx, `<b>Arizalarim</b>\n\n${qismlar.join("\n\n")}`.slice(0, 4000), kb);
}

async function kunSora(ctx: Context, b: Farzand): Promise<void> {
  setF(ctx.from!.id, { type: "ariza", havola: b.havola });
  const bugun = uzDateStr(), ertaga = addDays(bugun, 1);
  await chiqar(ctx, `👤 <b>${esc(b.full_name)}</b>\n\nQaysi kuni kelolmaydi?`, bekorTugma(new InlineKeyboard()
    .text(`Bugun, ${kunNomi(bugun)}`, `oa:k:${bugun}:${bugun}`).text(`Ertaga, ${kunNomi(ertaga)}`, `oa:k:${ertaga}:${ertaga}`).row()
    .text("📅 Boshqa kun yoki bir necha kun", "oa:boshqa")));
}

async function boshla(ctx: Context): Promise<void> {
  const bolalar = await farzandlar(ctx.from!.id);
  if (bolalar.length === 0) { await ctx.reply(ULANMAGAN, { reply_markup: siteButton("🌐 Ota-ona sahifasi", "/ota-ona") }); return; }
  if (bolalar.length === 1) { await kunSora(ctx, bolalar[0]!); return; }
  const kb = new InlineKeyboard();
  for (const b of bolalar) kb.text(`${b.full_name}, ${b.class_name}`, `oa:b:${b.havola}`).row();
  await chiqar(ctx, "Qaysi farzandingiz uchun?", bekorTugma(kb));
}

/** Kun tugmalari, uchtadan */
function kunlar(dan: string, gacha: string, data: (d: string) => string): InlineKeyboard {
  const kb = new InlineKeyboard();
  for (let d = dan, i = 1; d <= gacha; d = addDays(d, 1), i++) { kb.text(kunNomi(d), data(d)); if (i % 3 === 0) kb.row(); }
  return bekorTugma(kb);
}

async function sababSora(ctx: Context, s: Qoralama): Promise<void> {
  const kb = new InlineKeyboard();
  SABABLAR.forEach((x, i) => kb.text(x, `oa:s:${i}`).row());
  await chiqar(ctx, `📅 ${oraliq(s.boshi!, s.oxiri!)}\n\nSababi nima?`, bekorTugma(kb.text("✏️ O'zim yozaman", "oa:s:x")));
}

async function tasdiqSora(ctx: Context, s: Qoralama): Promise<void> {
  const bola = (await farzandlar(ctx.from!.id)).find((b) => b.havola === s.havola);
  if (!bola) { setF(ctx.from!.id, { type: "idle" }); await ctx.reply(ULANMAGAN); return; }
  await chiqar(ctx, `<b>Arizani tekshiring</b>\n\n👤 ${esc(bola.full_name)}, ${esc(bola.class_name)} sinf\n📅 ${oraliq(s.boshi!, s.oxiri!)}\n📝 ${esc(s.sabab!)}\n\nSinf rahbariga yuborilsinmi?`,
    bekorTugma(new InlineKeyboard().text("✅ Yuborish", "oa:ok").text("✏️ Sababni o'zgartirish", `oa:k:${s.boshi}:${s.oxiri}`)));
}

export function registerOtaOna(priv: Composer<Context>): void {
  priv.command("ariza", boshla);
  priv.hears(B.ariza, boshla);

  priv.callbackQuery("oa:yangi", async (ctx) => { await ctx.answerCallbackQuery(); await boshla(ctx); });
  priv.callbackQuery("oa:royxat", async (ctx) => {
    await ctx.answerCallbackQuery();
    await arizalarim(ctx, await farzandlar(ctx.from.id));
  });
  priv.callbackQuery("oa:hafta", async (ctx) => {
    await ctx.answerCallbackQuery();
    const matn = await haftalikXulosa(await farzandlar(ctx.from.id), WEBSITE_URL);
    await ctx.reply(matn ?? "Bu hafta uchun hali ma'lumot yo'q. Davomat bola Face ID'dan o'tgach, baho o'qituvchi qo'ygach chiqadi.", { ...HTML, link_preview_options: { is_disabled: true } });
  });
  priv.callbackQuery("oa:yop", async (ctx) => {
    setF(ctx.from.id, { type: "idle" });
    await ctx.answerCallbackQuery();
    await ctx.editMessageText("❌ Bekor qilindi, ariza yuborilmadi.").catch(() => {});
  });
  priv.callbackQuery(/^oa:b:([\w-]+)$/, async (ctx) => {
    const bola = (await farzandlar(ctx.from.id)).find((b) => b.havola === ctx.match[1]);
    if (!bola) { await ctx.answerCallbackQuery({ text: ESKIRGAN, show_alert: true }); return; }
    await ctx.answerCallbackQuery();
    await kunSora(ctx, bola);
  });

  // Bundan keyingi tugmalar boshlangan ariza bo'lsagina ishlaydi
  const qadam = (naqsh: string | RegExp, ish: (ctx: Context & { match: string | RegExpMatchArray }, s: Qoralama) => Promise<void>, tayyormi: (s: Qoralama) => unknown = () => true) =>
    priv.callbackQuery(naqsh, async (ctx) => {
      const s = getF(ctx.from.id);
      if (s.type !== "ariza" || !tayyormi(s)) { await ctx.answerCallbackQuery({ text: ESKIRGAN, show_alert: true }); return; }
      await ctx.answerCallbackQuery();
      await ish(ctx, s);
    });

  qadam("oa:boshqa", async (ctx) => {
    const bugun = uzDateStr();
    await chiqar(ctx, "Qaysi kundan kelolmaydi?", kunlar(addDays(bugun, -ORQAGA), addDays(bugun, 14), (d) => `oa:d:${d}`));
  });
  qadam(/^oa:d:(\d{4}-\d\d-\d\d)$/, async (ctx) => {
    const boshi = ctx.match[1]!, uzoq = addDays(uzDateStr(), OLDINGA), oxirgi = addDays(boshi, MAX_KUN - 1);
    await chiqar(ctx, `${kunNomi(boshi)} dan qaysi kungacha? Bir kun bo'lsa, shu kunning o'zini bosing.`, kunlar(boshi, oxirgi < uzoq ? oxirgi : uzoq, (d) => `oa:k:${boshi}:${d}`));
  });
  qadam(/^oa:k:(\d{4}-\d\d-\d\d):(\d{4}-\d\d-\d\d)$/, async (ctx, s) => {
    const yangi: Qoralama = { type: "ariza", havola: s.havola, boshi: ctx.match[1]!, oxiri: ctx.match[2]! };
    setF(ctx.from!.id, yangi);
    await sababSora(ctx, yangi);
  });
  qadam(/^oa:s:(\d|x)$/, async (ctx, s) => {
    const sabab = SABABLAR[Number(ctx.match[1])];
    const yangi: Qoralama = { ...s, sabab, yozadi: !sabab };
    setF(ctx.from!.id, yangi);
    if (sabab) await tasdiqSora(ctx, yangi);
    else await chiqar(ctx, "✏️ Sababini yozib yuboring. Masalan: isitmasi bor.", bekorTugma(new InlineKeyboard()));
  }, (s) => s.boshi);
  qadam("oa:ok", async (ctx, s) => {
    setF(ctx.from!.id, { type: "idle" }); // ikki marta bosilsa ham bitta ariza
    const bola = (await farzandlar(ctx.from!.id)).find((b) => b.havola === s.havola);
    const kb = new InlineKeyboard().text("📋 Arizalarim", "oa:royxat");
    try {
      if (!bola) throw new Refusal(404, "Havola almashtirilgan. Sinf rahbaridan yangisini so'rang.");
      await arizaYubor(bola, s);
      await chiqar(ctx, `✅ <b>Ariza yuborildi</b>\n\n👤 ${esc(bola.full_name)}\n📅 ${oraliq(s.boshi!, s.oxiri!)}\n📝 ${esc(s.sabab!)}\n\nSinf rahbari ko'rib chiqqach, javobi shu yerga keladi.`, kb);
    } catch (err) {
      if (!(err instanceof Refusal)) { setF(ctx.from!.id, s); await ctx.reply("❌ Ariza yuborilmadi. Birozdan keyin \"✅ Yuborish\" tugmasini qayta bosing."); throw err; }
      await chiqar(ctx, `❌ Ariza yuborilmadi.\n\n${esc(err.message)}`, kb);
    }
  }, (s) => s.boshi && s.sabab);

  priv.callbackQuery(/^oa:q:([\w-]+)$/, async (ctx) => {
    const bolalar = await farzandlar(ctx.from.id);
    let topildi = false;
    for (const b of bolalar) {
      if (!(await bolaArizalari(b.login)).some((a) => a.id === ctx.match[1])) continue;
      topildi = await arizaQaytar(b.login, ctx.match[1]!).then(() => true, (err) => { if (err instanceof Refusal) return false; throw err; });
    }
    await ctx.answerCallbackQuery({ text: topildi ? "Ariza qaytarib olindi" : "Ariza topilmadi yoki allaqachon ko'rib chiqilgan", show_alert: !topildi });
    if (bolalar.length) await arizalarim(ctx, bolalar);
  });

  // O'zi yozgan sabab
  priv.on("message", async (ctx, next) => {
    const s = getF(ctx.from.id);
    if (s.type !== "ariza" || !s.yozadi) { await next(); return; }
    const sabab = (ctx.message.text ?? "").trim().slice(0, 300);
    if (sabab.length < 3) { await ctx.reply("Sababini so'z bilan yozing. Masalan: isitmasi bor."); return; }
    const yangi: Qoralama = { ...s, sabab, yozadi: false };
    setF(ctx.from.id, yangi);
    await tasdiqSora(ctx, yangi);
  });
}
