// Ota-ona bo'limi: kelmaslik arizasini botdan yuborish, holatini ko'rish va qaytarib olish.
// Ota-ona saytdagi sahifasidan bir marta ulanadi (/start ota_<kalit>), hisob ochish shart emas.
import { InlineKeyboard, type Composer, type Context } from "grammy";
import { Refusal } from "../lib/reply-error.js";
import { telegramClient } from "../lib/telegram-api.js";
import { esc, uzDateStr } from "../lib/tg-shared.js";
import { addDays } from "../modules/faceid/clock.js";
import { MAX_KUN, OLDINGA, ORQAGA, TURLAR, arizaQaytar, arizaYubor, bolaArizalari, hujjatQosh, oraliq, type Ariza, type Tur, type Yuborildi } from "../modules/ota-ona/ariza.js";
import { RASM_ENG } from "../modules/ota-ona/hujjat.js";
import { dmedHujjatYoz, dmedTartib, hujjatdanOqi } from "../modules/ota-ona/dmed-hujjat.js";
import { farzandUla, farzandlar, type Farzand } from "../modules/ota-ona/telegram.js";
import { haftalikXulosa } from "../modules/ota-ona/haftalik.js";
import { B, WEBSITE_URL, sendMainMenu } from "./menu.js";
import { getF, setF, type FState } from "./state.js";

type Qoralama = Extract<FState, { type: "ariza" }>;

const TUGMA: Record<Tur, string> = { kasal: "🤒 Kasal", marosim: "🎉 To'y yoki marosim", dafn: "🕯 O'lim, dafn", boshqa: "✏️ Boshqa sabab" };
const holati = (a: Ariza) => a.holat === "tasdiqlandi" ? "✅ Tasdiqlandi" : a.holat === "rad" ? "❌ Rad etildi, sababsiz" : a.bosqich === "sinf" ? "⏳ Sinf rahbari ko'ryapti" : "⏳ Rahbariyat javobini kutyapti";
/** Yuborilgach nima bo'lishi */
const keyin = (y: Yuborildi) => y.avto ? "🩺 Chek qabul qilindi, kasallik ochildi. Davomatda sababli bo'ladi. Chek to'g'ri kelmasa, sinf rahbari bekor qilishi mumkin."
  : y.tekshiruv === "rasm" ? "QR kod o'qilmadi, suratni maktab rahbariyati ko'radi. Javobi shu yerga keladi."
  : y.tekshiruv ? "Arizani sinf rahbari ko'rib chiqadi. Javobi shu yerga keladi."
  : y.bosqich === "sinf" ? "Avval sinf rahbari, keyin maktab rahbariyati ko'radi. Javobi shu yerga keladi." : "Maktab rahbariyati ko'radi. Javobi shu yerga keladi.";
const RASM_SORA = "📷 Dorixona chekini suratga olib yoki DMED ma'lumotnomasini PDF fayl qilib, shu yerga yuboring.\n\nDMED ma'lumotnomasida kunlar o'zi olinadi.\nChekdagi QR kod aniq va to'liq ko'rinsin: sanasi to'g'ri kelsa, kasallik o'zi ochiladi (3 kungacha).";
const HAFTA = ["Yak", "Du", "Se", "Chor", "Pay", "Ju", "Shan"];
const ESKIRGAN = "Bu tugma eskirgan. /ariza yuboring.";
const ULANMAGAN =
  "Ariza yuborish uchun avval farzandingizga ulaning:\n\n" +
  "1. Pastdagi tugmani bosing, maktab va sinfni tanlang.\n" +
  "2. Farzandingizning familiyasi va ismini yozing.\n" +
  "3. Sinf rahbari tasdiqlaydi.";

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
    ? `✅ Ulandingiz: <b>${esc(bola.full_name)}</b>, ${esc(bola.class_name)} sinf.\n\nMaktabga kelgani va ketgani shu yerga keladi. Har shanba kechqurun haftalik xulosa keladi: davomat, baholar va uy vazifasi. Farzandingiz maktabga kelolmasa, shu yerdan ariza yuborasiz.`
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
      `📅 ${oraliq(a.boshi, a.oxiri)}: ${esc(a.sabab)}\n${holati(a)}${a.javob ? `. Javob: ${esc(a.javob)}` : ""}`).join("\n\n")));
    for (const a of arizalar) if (a.holat === "kutilmoqda" && a.tur === "kasal" && !a.tekshiruv) kb.text(`📷 Hujjat qo'shish: ${oraliq(a.boshi, a.oxiri)}`, `oa:h:${a.id}`).row();
    for (const a of arizalar) if (a.holat === "kutilmoqda") kb.text(`↩️ Qaytarib olish: ${oraliq(a.boshi, a.oxiri)}`, `oa:q:${a.id}`).row();
  }
  kb.text("➕ Yana farzand qo'shish", "ul:yana");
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
  if (bolalar.length === 0) { await ctx.reply(ULANMAGAN, { reply_markup: new InlineKeyboard().text(B.ota, "ul:yana") }); return; }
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
  for (const [tur, nom] of Object.entries(TUGMA)) kb.text(nom, `oa:s:${tur}`).row();
  await chiqar(ctx, `📅 ${oraliq(s.boshi!, s.oxiri!)}\n\nSababi nima?`, bekorTugma(kb));
}

const sababi = (s: Qoralama) => [s.tur === "boshqa" ? "" : TURLAR[s.tur!], s.izoh].filter(Boolean).join(": ");

/** Telegramdagi rasmni oladi. Hajmi oldindan tekshiriladi */
async function faylOl(ctx: Context, id: string): Promise<Buffer> {
  const f = await ctx.api.getFile(id);
  if (!f.file_path || (f.file_size ?? 0) > RASM_ENG) throw new Refusal(400, "Rasm juda katta. Kichikroq rasm yuboring");
  const r = await fetch(`${telegramClient.apiRoot}/file/bot${process.env["TELEGRAM_BOT_TOKEN"]}/${f.file_path}`, { signal: AbortSignal.timeout(30_000) }).catch(() => null);
  if (!r?.ok) throw new Refusal(502, "Rasm yuklanmadi, qayta yuboring");
  return Buffer.from(await r.arrayBuffer());
}

async function tasdiqSora(ctx: Context, s: Qoralama): Promise<void> {
  const bola = (await farzandlar(ctx.from!.id)).find((b) => b.havola === s.havola);
  if (!bola) { setF(ctx.from!.id, { type: "idle" }); await ctx.reply(ULANMAGAN); return; }
  await chiqar(ctx, `<b>Arizani tekshiring</b>\n\n👤 ${esc(bola.full_name)}, ${esc(bola.class_name)} sinf\n📅 ${oraliq(s.boshi!, s.oxiri!)}\n📝 ${esc(sababi(s))}${s.fayl ? "\n📎 Hujjat rasmi biriktirildi" : ""}\n\nYuborilsinmi?`,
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
    await ctx.editMessageText("❌ Bekor qilindi, hech narsa yuborilmadi.").catch(() => {});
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
  qadam(/^oa:s:(kasal|marosim|dafn|boshqa)$/, async (ctx, s) => {
    const tur = ctx.match[1] as Tur, yangi: Qoralama = { type: "ariza", havola: s.havola, boshi: s.boshi, oxiri: s.oxiri, tur, yozadi: tur === "boshqa", rasm: tur === "kasal" };
    setF(ctx.from!.id, yangi);
    if (tur === "kasal") await chiqar(ctx, RASM_SORA, bekorTugma(new InlineKeyboard().text("Hujjatsiz yuborish", "oa:hujjatsiz")));
    else if (tur === "boshqa") await chiqar(ctx, "✏️ Sababini yozib yuboring. Masalan: musobaqaga boradi.", bekorTugma(new InlineKeyboard()));
    else await tasdiqSora(ctx, yangi);
  }, (s) => s.boshi);
  qadam("oa:hujjatsiz", async (ctx, s) => {
    const yangi: Qoralama = { ...s, rasm: false, fayl: undefined };
    setF(ctx.from!.id, yangi);
    await tasdiqSora(ctx, yangi);
  }, (s) => s.tur === "kasal" && !s.qosh);
  qadam("oa:ok", async (ctx, s) => {
    setF(ctx.from!.id, { type: "idle" }); // ikki marta bosilsa ham bitta ariza
    const bola = (await farzandlar(ctx.from!.id)).find((b) => b.havola === s.havola);
    const kb = new InlineKeyboard().text("📋 Arizalarim", "oa:royxat");
    try {
      if (!bola) throw new Refusal(404, "Havola almashtirilgan. Sinf rahbaridan yangisini so'rang.");
      const y = await arizaYubor(bola, s, s.fayl ? await faylOl(ctx, s.fayl) : undefined);
      await chiqar(ctx, `✅ <b>Ariza yuborildi</b>\n\n👤 ${esc(bola.full_name)}\n📅 ${oraliq(s.boshi!, s.oxiri!)}\n📝 ${esc(sababi(s))}\n\n${keyin(y)}`, kb);
    } catch (err) {
      if (!(err instanceof Refusal)) { setF(ctx.from!.id, s); await ctx.reply("❌ Ariza yuborilmadi. Birozdan keyin \"✅ Yuborish\" tugmasini qayta bosing."); throw err; }
      // Hujjat to'g'ri kelmasa, boshidan boshlamaydi: boshqa rasm yuborsa bo'ladi
      if (s.fayl) setF(ctx.from!.id, { ...s, fayl: undefined, rasm: true });
      await chiqar(ctx, `❌ Ariza yuborilmadi.\n\n${esc(err.message)}`, s.fayl ? bekorTugma(new InlineKeyboard().text("Hujjatsiz yuborish", "oa:hujjatsiz")) : kb);
    }
  }, (s) => s.boshi && s.tur && !s.rasm && !s.yozadi);

  // Yuborilgan kasallik arizasiga keyin hujjat qo'shish
  priv.callbackQuery(/^oa:h:([\w-]+)$/, async (ctx) => {
    await ctx.answerCallbackQuery();
    for (const b of await farzandlar(ctx.from.id)) {
      if (!(await bolaArizalari(b.login)).some((a) => a.id === ctx.match[1])) continue;
      setF(ctx.from.id, { type: "ariza", havola: b.havola, rasm: true, qosh: ctx.match[1]! });
      await ctx.reply(RASM_SORA, { ...HTML, reply_markup: new InlineKeyboard().text("❌ Bekor qilish", "oa:yop") });
      return;
    }
  });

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

  // DMED ma'lumotnomasi (PDF) istalgan paytda yuborilsa bo'ladi: kunlari va qaysi farzandniki ekani hujjatning o'zidan olinadi
  priv.on("message:document", async (ctx, next) => {
    if (ctx.message.document.mime_type !== "application/pdf") { await next(); return; }
    const s = getF(ctx.from.id);
    if (s.type !== "idle" && s.type !== "ariza") { await next(); return; }
    const bolalar = await farzandlar(ctx.from.id);
    if (!bolalar.length) { await next(); return; }
    try {
      const h = await hujjatdanOqi(await faylOl(ctx, ctx.message.document.file_id), `tg${ctx.from.id}`);
      let y: Awaited<ReturnType<typeof dmedHujjatYoz>> | null = null, kimniki = "", xato: Refusal | null = null;
      for (const b of dmedTartib(bolalar, h)) {
        try { y = await dmedHujjatYoz(b, h); kimniki = b.full_name; break; }
        catch (err) { if (!(err instanceof Refusal)) throw err; xato ??= err; }
      }
      if (!y) throw xato!;
      setF(ctx.from.id, { type: "idle" });
      await ctx.reply(`🩺 <b>${esc(kimniki)}</b>\n📅 ${oraliq(y.boshi, y.oxiri)}\n\n${y.avto ? "✅ DMED ma'lumotnomasi qabul qilindi. Davomatda sababli bo'ladi." : "Sinf rahbari ko'rib chiqadi, tashxisni faqat rahbariyat ko'radi. Javobi shu yerga keladi."}`, HTML);
    } catch (err) {
      if (!(err instanceof Refusal)) throw err;
      await ctx.reply(`❌ ${esc(err.message)}`, HTML);
    }
  });

  // O'zi yozgan sabab yoki hujjat rasmi
  priv.on("message", async (ctx, next) => {
    const s = getF(ctx.from.id);
    if (s.type !== "ariza" || !(s.yozadi || s.rasm)) { await next(); return; }
    if (s.rasm) {
      const hujjat = ctx.message.document, fayl = ctx.message.photo?.at(-1)?.file_id ?? (hujjat?.mime_type?.startsWith("image/") ? hujjat.file_id : undefined);
      if (!fayl) { await ctx.reply("Rasm kutyapman: chek yoki ma'lumotnomani suratga olib yuboring."); return; }
      if (!s.qosh) { const yangi: Qoralama = { ...s, fayl, rasm: false }; setF(ctx.from.id, yangi); await tasdiqSora(ctx, yangi); return; }
      const bola = (await farzandlar(ctx.from.id)).find((b) => b.havola === s.havola);
      if (!bola) { setF(ctx.from.id, { type: "idle" }); await ctx.reply(ULANMAGAN); return; }
      try {
        const y = await hujjatQosh(bola, s.qosh, await faylOl(ctx, fayl));
        setF(ctx.from.id, { type: "idle" });
        await ctx.reply(`✅ <b>Hujjat qo'shildi</b>\n\n${keyin(y)}`, HTML);
      } catch (err) {
        if (!(err instanceof Refusal)) throw err;
        if (err.status === 404) setF(ctx.from.id, { type: "idle" });
        await ctx.reply(`❌ ${esc(err.message)}`, { ...HTML, reply_markup: new InlineKeyboard().text("❌ Bekor qilish", "oa:yop") });
      }
      return;
    }
    const izoh = (ctx.message.text ?? "").trim().slice(0, 250);
    if (izoh.length < 3) { await ctx.reply("Sababini so'z bilan yozing. Masalan: musobaqaga boradi."); return; }
    const yangi: Qoralama = { ...s, izoh, yozadi: false };
    setF(ctx.from.id, yangi);
    await tasdiqSora(ctx, yangi);
  });
}
