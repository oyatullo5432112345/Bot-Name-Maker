// Platformaga taklif: tayyor video va matn. E'lon bo'limida tanlanadi, avval yuboruvchining o'ziga ko'rinadi.
import path from "node:path";
import { fileURLToPath } from "node:url";
import { InlineKeyboard, InputFile, type Context } from "grammy";
import { siteUrl } from "../lib/site-url.js";
import { uzDateStr } from "../lib/tg-shared.js";

export type Taklif = "oquvchi" | "ustoz";

const SONIYA: Record<Taklif, number> = { oquvchi: 54, ustoz: 44 };
const idlar = new Map<Taklif, string>(); // Telegram bergan fayl raqami: video bir marta yuklanadi
const fayl = (t: Taklif) => path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../src/bot/video", `taklif-${t}.mp4`); // dist/ ichidan

export function taklifMatni(t: Taklif, bugun = uzDateStr()): string {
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

/** Videoni yuboruvchining o'ziga ko'rsatadi, xabar raqamini qaytaradi */
export async function taklifKorsat(ctx: Context, t: Taklif): Promise<number> {
  const m = await ctx.replyWithVideo(idlar.get(t) ?? new InputFile(fayl(t)), {
    caption: taklifMatni(t), parse_mode: "HTML", supports_streaming: true, width: 960, height: 1200, duration: SONIYA[t],
    reply_markup: taklifTugmalari(ctx.me.username),
  }).catch((err: unknown) => { idlar.delete(t); throw err; });
  if (m.video?.file_id) idlar.set(t, m.video.file_id);
  return m.message_id;
}
