// Ota-ona umumiy QR orqali ulanadi: maktab eshigida (oos_<maktab>), sinf guruhida (ooc_<sinf>) yoki "Men ota-onaman" tugmasi (oo).
// Sinf → ism → kimligi → telefon raqami → sinf rahbari tasdig'i. Sinf ro'yxati ko'rsatilmaydi: QR hammaga ochiq.
import { InlineKeyboard, Keyboard, type Composer, type Context } from "grammy";
import { queryOne } from "../lib/db.js";
import { isRateLimited } from "../lib/rate-limit.js";
import { Refusal } from "../lib/reply-error.js";
import { esc } from "../lib/tg-shared.js";
import { sinfTili, tilda } from "../lib/til.js";
import { classOfStaff } from "../modules/staff/class-teacher.js";
import { KIM, KIM_RU, bolaQidir, qisqaIsm, sorovMatni, sorovQarori, sorovYubor, type Kim } from "../modules/ota-ona/sorov.js";
import { farzandlar } from "../modules/ota-ona/telegram.js";
import { B, schoolsKeyboard, sendMainMenu } from "./menu.js";
import { getF, setF } from "./state.js";
import { classesOfSchool, isManagement, isRootAdmin, sameSchool, staffName, whoIs } from "./who.js";

const HTML = { parse_mode: "HTML" } as const;
const UUID = "[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}";
const ESKIRGAN = `Bu tugma eskirgan. "${B.ota}" tugmasini bosing yoki QR kodni qayta oching.`;

async function chiqar(ctx: Context, matn: string, reply_markup: InlineKeyboard, yangi = false): Promise<void> {
  if (ctx.callbackQuery && !yangi) await ctx.editMessageText(matn, { ...HTML, reply_markup }).catch(() => ctx.reply(matn, { ...HTML, reply_markup }));
  else await ctx.reply(matn, { ...HTML, reply_markup });
}

async function maktabSora(ctx: Context, yangi = false): Promise<void> {
  setF(ctx.from!.id, { type: "ulash" });
  await chiqar(ctx, "👨‍👩‍👧 <b>Farzandingizga ulanish</b>\n\nFarzandingiz qaysi maktabda?\nВ какой школе ваш ребёнок?", await schoolsKeyboard("ul:m"), yangi);
}

async function sinfSora(ctx: Context, mid: number, yangi = false): Promise<void> {
  const maktab = await queryOne<{ nom: string }>("SELECT nom FROM maktablar WHERE id = $1 AND deleted_at IS NULL", [mid]);
  const sinflar = maktab ? await classesOfSchool(mid) : [];
  if (!maktab || !sinflar.length) { await maktabSora(ctx, yangi); return; }
  setF(ctx.from!.id, { type: "ulash" });
  const kb = new InlineKeyboard();
  sinflar.slice(0, 90).forEach((c, i) => { kb.text(c.name, `ul:c:${c.id}`); if (i % 4 === 3) kb.row(); });
  await chiqar(ctx, `👨‍👩‍👧 <b>${esc(maktab.nom || `${mid}-maktab`)}</b>\n\nFarzandingiz qaysi sinfda?\nВ каком классе ваш ребёнок?`, kb.row().text("🏫 Boshqa maktab", "ul:boshqa"), yangi);
}

async function ismSora(ctx: Context, sinfId: string): Promise<void> {
  const c = await queryOne<{ name: string; maktab_id: number }>("SELECT name, maktab_id FROM classes WHERE id::text = $1", [sinfId]);
  if (!c) { await maktabSora(ctx); return; }
  setF(ctx.from!.id, { type: "ulash", sinf: sinfId });
  const L = tilda(await sinfTili(sinfId));
  await chiqar(ctx, L(`👨‍👩‍👧 <b>${esc(c.name)} sinf</b>\n\nFarzandingizning familiyasi va ismini yozing.\nMasalan: <i>Karimov Ali</i>`,
    `👨‍👩‍👧 <b>${esc(c.name)} класс</b>\n\nНапишите фамилию и имя ребёнка.\nНапример: <i>Каримов Али</i>`), new InlineKeyboard().text(L("⬅️ Boshqa sinf", "⬅️ Другой класс"), `ul:m:${c.maktab_id}`));
}

/** kutsin — avval kanalga a'zo bo'lishi kerak, keyin ulashDavomi() shu joydan davom ettiradi */
export async function ulashKirish(ctx: Context, kirish: string, kutsin = false): Promise<void> {
  if (kutsin) { setF(ctx.from!.id, { type: "ulash", kirish }); return; }
  const sinf = new RegExp(`^ooc_(${UUID})$`).exec(kirish)?.[1], mid = /^oos_(\d{1,6})$/.exec(kirish)?.[1];
  if (sinf) await ismSora(ctx, sinf);
  else if (mid) await sinfSora(ctx, Number(mid));
  else await maktabSora(ctx);
}

export async function ulashDavomi(ctx: Context): Promise<boolean> {
  const s = getF(ctx.from!.id);
  if (s.type !== "ulash" || !s.kirish) return false;
  await ulashKirish(ctx, s.kirish);
  return true;
}

export function registerUlash(priv: Composer<Context>): void {
  priv.hears(B.ota, (ctx) => maktabSora(ctx));
  priv.callbackQuery("ul:boshqa", async (ctx) => { await ctx.answerCallbackQuery(); await maktabSora(ctx); });
  // Yana farzand: odatda shu maktabda o'qiydi. Eski xabar joyida qoladi
  priv.callbackQuery("ul:yana", async (ctx) => {
    await ctx.answerCallbackQuery();
    const [bola] = await farzandlar(ctx.from.id);
    if (bola) await sinfSora(ctx, bola.maktab_id, true); else await maktabSora(ctx, true);
  });
  priv.callbackQuery(/^ul:m:(\d{1,6})$/, async (ctx) => { await ctx.answerCallbackQuery(); await sinfSora(ctx, Number(ctx.match[1])); });
  priv.callbackQuery(new RegExp(`^ul:c:(${UUID})$`), async (ctx) => { await ctx.answerCallbackQuery(); await ismSora(ctx, ctx.match[1]!); });
  priv.callbackQuery("ul:emas", async (ctx) => {
    await ctx.answerCallbackQuery();
    const s = getF(ctx.from.id);
    if (s.type === "ulash" && s.sinf) await ismSora(ctx, s.sinf); else await maktabSora(ctx);
  });

  priv.callbackQuery(/^ul:k:(ota|ona|yaqin)$/, async (ctx) => {
    const s = getF(ctx.from.id), kim = ctx.match[1] as Kim;
    if (s.type !== "ulash" || !s.login || !s.sinf) { await ctx.answerCallbackQuery({ text: ESKIRGAN, show_alert: true }); return; }
    await ctx.answerCallbackQuery();
    setF(ctx.from.id, { ...s, kim });
    const L = tilda(await sinfTili(s.sinf));
    await ctx.editMessageReplyMarkup().catch(() => {});
    await ctx.reply(L("Oxirgi qadam: telefon raqamingizni pastdagi tugma bilan yuboring 👇\n\nUni faqat sinf rahbari va maktab rahbariyati ko'radi, sizni tanishi uchun kerak.",
      "Последний шаг: отправьте свой номер телефона кнопкой ниже 👇\n\nЕго увидят только классный руководитель и руководство школы, чтобы узнать вас."),
      { reply_markup: new Keyboard().requestContact(L("📱 Raqamimni yuborish", "📱 Отправить мой номер")).resized().oneTime() });
  });

  priv.on("message:contact", async (ctx, next) => {
    const s = getF(ctx.from.id);
    if (s.type !== "ulash" || !s.login || !s.kim || !s.sinf) { await next(); return; }
    const { contact } = ctx.message, L = tilda(await sinfTili(s.sinf));
    if (contact.user_id !== ctx.from.id || ctx.message.forward_origin) { await ctx.reply(L("Pastdagi tugmani bosing: faqat o'z raqamingiz qabul qilinadi 👇", "Нажмите кнопку ниже: принимается только ваш номер 👇")); return; }
    setF(ctx.from.id, { type: "idle" }); // ikki marta bosilsa ham bitta so'rov
    try {
      await sorovYubor({ telegram_id: ctx.from.id, ism: [ctx.from.first_name, ctx.from.last_name].filter(Boolean).join(" "), username: ctx.from.username ?? "", telefon: contact.phone_number.replace(/\D/g, "") }, s.login, s.kim);
      await sendMainMenu(ctx, ctx.from.id, L("✅ <b>So'rov yuborildi</b>\n\nSinf rahbari yoki maktab rahbariyati tasdiqlagach, shu yerga xabar keladi.", "✅ <b>Запрос отправлен</b>\n\nКогда классный руководитель или руководство школы подтвердит, сюда придёт сообщение."));
    } catch (err) {
      if (!(err instanceof Refusal)) throw err;
      await sendMainMenu(ctx, ctx.from.id, `ℹ️ ${esc(err.message)}`);
    }
  });

  priv.on("message", async (ctx, next) => {
    const s = getF(ctx.from.id), matn = ctx.message.text?.trim();
    if (s.type !== "ulash" || !s.sinf) { await next(); return; }
    const L = tilda(await sinfTili(s.sinf));
    if (s.login) { await ctx.reply(s.kim ? L("Pastdagi \"📱 Raqamimni yuborish\" tugmasini bosing 👇", "Нажмите кнопку «📱 Отправить мой номер» 👇") : L("Yuqoridagi tugmalardan birini bosing: kimisiz?", "Выберите выше, кем вы приходитесь ребёнку")); return; }
    if (isRateLimited(`ota-ona-ism:${ctx.from.id}`, 12, 60 * 60_000)) { await ctx.reply(L("Juda ko'p urinish. Bir soatdan keyin qayta yozing yoki sinf rahbaridan so'rang.", "Слишком много попыток. Напишите через час или обратитесь к классному руководителю.")); return; }
    const topildi = matn ? await bolaQidir(s.sinf, matn.slice(0, 100)) : [];
    if (topildi.length > 1) { await ctx.reply(L("Bu sinfda shunday ismli bir nechta o'quvchi bor. Otasining ismi bilan to'liq yozing.\nMasalan: Karimov Ali Vali o'g'li", "В классе несколько учеников с таким именем. Напишите полностью, с отчеством.")); return; }
    if (!topildi.length) {
      await ctx.reply(L("Bu sinfda bunday o'quvchi topilmadi.\n\nFamiliyasi va ismini tug'ilganlik guvohnomasidagidek yozing yoki boshqa sinfni tanlang.", "В этом классе такой ученик не найден.\n\nНапишите фамилию и имя как в свидетельстве о рождении или выберите другой класс."),
        { reply_markup: new InlineKeyboard().text(L("⬅️ Boshqa sinf", "⬅️ Другой класс"), `ul:m:${(await queryOne<{ m: number }>("SELECT maktab_id AS m FROM classes WHERE id::text = $1", [s.sinf]))?.m ?? 0}`) });
      return;
    }
    setF(ctx.from.id, { type: "ulash", sinf: s.sinf, login: topildi[0]!.login });
    const nom = L(KIM.ota, KIM_RU.ota);
    await ctx.reply(L(`👤 <b>${esc(qisqaIsm(topildi[0]!.full_name))}</b>\n\nSiz kimisiz?`, `👤 <b>${esc(qisqaIsm(topildi[0]!.full_name))}</b>\n\nКем вы приходитесь?`), { ...HTML, reply_markup: new InlineKeyboard()
      .text(nom, "ul:k:ota").text(L(KIM.ona, KIM_RU.ona), "ul:k:ona").row().text(L(KIM.yaqin, KIM_RU.yaqin), "ul:k:yaqin").row().text(L("❌ Bu farzandim emas", "❌ Это не мой ребёнок"), "ul:emas") });
  });

  // Sinf rahbari yoki rahbariyatning javobi
  priv.callbackQuery(new RegExp(`^ul:([hy]):(${UUID})$`), async (ctx) => {
    const who = await whoIs(ctx.from.id), tasdiq = ctx.match[1] === "h";
    const sinf = who?.kind === "staff" ? (await classOfStaff(who.id, who.class_id))?.id : null;
    try {
      if (!who) throw new Refusal(404, "So'rov topilmadi");
      const s = await sorovQarori(ctx.match[2]!, tasdiq, staffName(who), (x) => isRootAdmin(ctx.from.id) || (isManagement(who) && sameSchool(who, x.maktab_id)) || (!!sinf && x.sinf_id === sinf));
      await ctx.answerCallbackQuery({ text: tasdiq ? "Tasdiqlandi" : "Rad etildi" });
      await ctx.editMessageText(`${sorovMatni(s)}\n\n${tasdiq ? "✅ <b>Tasdiqladingiz.</b> Ota-onaga xabar ketdi." : "❌ <b>Rad etdingiz.</b>"}`, HTML).catch(() => {});
    } catch (err) {
      if (!(err instanceof Refusal)) throw err;
      await ctx.answerCallbackQuery({ text: err.message, show_alert: true });
      if (err.status === 409) await ctx.editMessageReplyMarkup().catch(() => {});
    }
  });
}
