// Platformaga taklif: tayyor video yoki rasm va matn. E'lon bo'limida tanlanadi, avval yuboruvchining o'ziga ko'rinadi.
import path from "node:path";
import { fileURLToPath } from "node:url";
import { InlineKeyboard, InputFile, type Api } from "grammy";
import { siteUrl } from "../lib/site-url.js";
import { uzDateStr } from "../lib/tg-shared.js";

export type Taklif = "oquvchi" | "ustoz" | "sertifikat";

const SONIYA: Record<Exclude<Taklif, "sertifikat">, number> = { oquvchi: 54, ustoz: 44 };
const idlar = new Map<Taklif, string>(); // Telegram bergan fayl raqami: fayl bir marta yuklanadi
export const taklifFayli = (t: Taklif) => path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../src/bot/video", `taklif-${t}.${t === "sertifikat" ? "jpg" : "mp4"}`); // dist/ ichidan

export function taklifMatni(t: Taklif, bugun = uzDateStr()): string {
  if (t === "sertifikat") return `🎓 <b>Bunday sertifikat sizda ham bo'lishi mumkin!</b>

Ta'lim platformasidagi onlayn kursni tugating, sertifikatga ismingiz yoziladi.

🎬 Har darsning videosi bor, hammasi o'zbekcha
⏱ Bitta modul 10 daqiqa
✅ Hamma modulni tugatsangiz, sertifikat o'sha zahoti tayyor
📥 Telefonga saqlaysiz yoki chop etasiz

<b>Qanday boshlanadi?</b>
Platformaga kiring va «Onlayn kurs» bo'limini oching.

Sinfda birinchi sertifikatni kim oladi? 🏆`;
  if (t === "ustoz") return `👩‍🏫 <b>Hurmatli ustozlar, Ta'lim platformasiga marhamat!</b>

✅ Bahoni telefondan qo'yasiz
📝 Uy vazifasini bir marta yozasiz, kim bajarganini ko'rasiz
🤖 Dars jadvali va davomatni sinf guruhiga bot o'zi yozadi
🎓 Onlayn kursda o'qib, sertifikat olasiz

<b>Birinchi marta kirish:</b>
1. Pastdagi «Platformaga kirish»ni bosing
2. «Ro'yxatdan o'tish», keyin «O'qituvchiman»
3. Rahbariyat bergan 5 xonali ID ni yozing
4. O'zingizga parol yarating

ID yo'qmi? Direktor yoki zavuchdan so'rang.`;
  return `🎓 <b>Aziz o'quvchilar va ota-onalar, Ta'lim platformasiga marhamat!</b>

📅 Dars jadvali, baholar va uy vazifasi telefoningizda
🪙 Har kuni kiring, tanga yig'ing, tuman reytingida ko'tariling
${bugun < "2026-12-31" ? "🎁 31-dekabrda bayram sovg'asi ochiladi\n" : ""}${bugun < "2027-01-01" ? "🎮 1-yanvardan aql o'yinlari boshlanadi" : "🎮 Aql o'yinlarida bilimingizni sinang"}
👨‍👩‍👧 Ota-onalarga alohida sahifa: farzandingiz baholari va davomati

<b>Birinchi marta kirish:</b>
1. Pastdagi «Platformaga kirish»ni bosing
2. «Ro'yxatdan o'tish», keyin «O'quvchiman»
3. Maktab, sinf va ismingizni tanlang
4. 4 xonali ID ni yozing

ID va ota-ona havolasini sinf rahbari beradi. ID ni guruhga yozmang, hech kimga aytmang.`;
}

export function taklifTugmalari(botNomi: string): InlineKeyboard {
  const kb = new InlineKeyboard();
  const sayt = siteUrl();
  if (sayt) kb.url("🚀 Platformaga kirish", `${sayt}/login`).row();
  return kb.url("🤖 Botga ulanish", `https://t.me/${botNomi}?start=sinf`);
}

/** Bitta chatga yuboradi (ko'rib chiqish uchun yuboruvchining o'ziga ham), xabar raqamini qaytaradi */
export async function taklifYubor(api: Api, chatId: number, t: Taklif, botNomi: string): Promise<number> {
  const manba = idlar.get(t) ?? new InputFile(taklifFayli(t));
  const umumiy = { caption: taklifMatni(t), parse_mode: "HTML" as const, reply_markup: taklifTugmalari(botNomi) };
  const m = await (t === "sertifikat" ? api.sendPhoto(chatId, manba, umumiy)
    : api.sendVideo(chatId, manba, { ...umumiy, supports_streaming: true, width: 960, height: 1200, duration: SONIYA[t] })
  ).catch((err: unknown) => { idlar.delete(t); throw err; });
  const id = "photo" in m ? m.photo.at(-1)?.file_id : m.video?.file_id;
  if (id) idlar.set(t, id);
  return m.message_id;
}
