// Sinf guruhlari uchun qiziqtiradigan tayyor xabarlar. Har guruhga o'z sinfining natijasi yoki o'z sinfiga mos savol boradi.
import { readFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import type { Api } from "grammy";
import { query } from "../lib/db.js";
import { esc, uzDateStr } from "../lib/tg-shared.js";
import { korsatkichlar } from "../lib/xabar.js";
import { ikkiTilda, tilTayyor, tilda, type Til } from "../lib/til.js";
import { taklifTugmalari } from "./taklif.js";

export type SinfTaklif = "bellashuv" | "savol";
export const SINF_TAKLIF: Record<SinfTaklif, string> = { bellashuv: "🏁 Sinflar bellashuvi", savol: "🧠 Kun savoli" };

export interface SinfHolati { id: string; nom: string; til: Til; maktab: string; jami: number; kirgan: number; orin: number; sinflar: number; oldinda: { nom: string; jami: number; kirgan: number } | null }

/** Sinflarning ro'yxatdan o'tish bo'yicha holati va o'z maktabidagi o'rni. Ulush teng bo'lsa o'rin ham teng */
export async function sinfHolatlari(idlar: string[]): Promise<Map<string, SinfHolati>> {
  await tilTayyor;
  const rows = await query<{ id: string; nom: string; til: Til; maktab_id: number; maktab: string; jami: number; kirgan: number }>(
    `SELECT c.id::text AS id, c.name AS nom, COALESCE(c.til, 'uz') AS til, c.maktab_id, m.nom AS maktab,
            COUNT(u.login)::int AS jami, COUNT(u.login) FILTER (WHERE u.pin_set)::int AS kirgan
       FROM classes c JOIN maktablar m ON m.id = c.maktab_id
       LEFT JOIN users u ON u.class_name = c.name AND u.maktab_id = c.maktab_id
      WHERE c.maktab_id IN (SELECT maktab_id FROM classes WHERE id::text = ANY($1))
      GROUP BY c.id, c.name, c.til, c.maktab_id, m.nom`, [idlar]);
  const ulush = (x: { jami: number; kirgan: number }) => (x.jami ? x.kirgan / x.jami : 0);
  const out = new Map<string, SinfHolati>();
  for (const s of rows) {
    if (!idlar.includes(s.id)) continue;
    const maktab = rows.filter((x) => x.maktab_id === s.maktab_id && (x.jami > 0 || x.id === s.id));
    const yuqori = maktab.filter((x) => ulush(x) > ulush(s)).sort((a, b) => ulush(a) - ulush(b));
    out.set(s.id, { ...s, orin: yuqori.length + 1, sinflar: maktab.length, oldinda: yuqori[0] ?? null });
  }
  return out;
}

/** Keyingi o'ringa chiqish uchun yana nechta o'quvchi kirishi kerak */
export function yetishKerak(s: SinfHolati): number {
  if (!s.oldinda) return 0;
  const { kirgan, jami } = s.oldinda;
  return Math.min(s.jami, Math.floor((kirgan * s.jami) / jami) + 1) - s.kirgan;
}

/** Guruhga boradigan ko'rinishi: rus sinfga ikki tilda */
export const bellashuvXabari = (s: SinfHolati, bugun = uzDateStr()): string => ikkiTilda(s.til, (til) => [til === "ru" ? bellashuvRu(s, bugun) : bellashuvMatni(s, bugun)]).join("\n\n");

function bellashuvRu(s: SinfHolati, bugun: string): string {
  const foiz = s.jami ? Math.round((s.kirgan / s.jami) * 100) : 0;
  const tola = s.kirgan ? Math.max(1, Math.floor(foiz / 10)) : 0;
  const hammasi = s.jami > 0 && s.kirgan === s.jami, kerak = yetishKerak(s);
  const chaqiriq = hammasi ? "👏 <b>Все уже на платформе, молодцы!</b> Теперь вместе копим монеты и поднимаемся в рейтинге."
    : !s.kirgan ? "👀 <b>Пока никто не зашёл.</b> Кто в классе будет первым?"
    : kerak > 0 ? `🔥 <b>Осталось войти: ${kerak}. Тогда ${s.oldinda!.kirgan === s.oldinda!.jami ? "догоним" : "обгоним"} ${esc(s.oldinda!.nom)}!</b>`
    : s.oldinda ? "🔥 <b>Если зайдут все, мы будем на самом верху!</b>"
    : s.sinflar > 1 ? "🥇 <b>Сейчас впереди нас никого нет.</b> Не отдадим своё место!" : "🔥 <b>Если зайдут все, будет 100%!</b>";
  return `🏁 <b>${esc(s.nom)} класс, готовы к соревнованию?</b>
${s.jami ? `
${korsatkichlar([
    `${"🟩".repeat(tola)}${"⬜".repeat(10 - tola)} ${foiz}%`,
    `👥 На платформе ${s.kirgan} из ${s.jami} учеников`,
    ...(s.kirgan && s.sinflar > 1 ? [`🏆 Место в школе: ${s.orin} из ${s.sinflar}`] : []),
  ])}
` : ""}
${chaqiriq}

<b>Что ждёт на платформе?</b>
${[...(bugun < "2026-12-31" ? ["🎁 31 декабря откроется праздничный подарок"] : []),
    bugun < "2027-01-01" ? "🎮 С 1 января каждый день новые игры для ума" : "🎮 Игры для ума",
    "🪙 Монеты за ежедневный вход и рейтинг района", "🎓 Видеоуроки и красивый сертификат"].join("\n")}
${hammasi ? "" : `
<b>Вход за 1 минуту:</b> «Войти на платформу», затем «Регистрация» и 4-значный ID. Если ID нет, спросите у классного руководителя. Не пишите ID в группу.`}`.trimEnd();
}

export function bellashuvMatni(s: SinfHolati, bugun = uzDateStr()): string {
  const foiz = s.jami ? Math.round((s.kirgan / s.jami) * 100) : 0;
  const tola = s.kirgan ? Math.max(1, Math.floor(foiz / 10)) : 0;
  const hammasi = s.jami > 0 && s.kirgan === s.jami;
  const kerak = yetishKerak(s);
  const chaqiriq = hammasi ? "👏 <b>Hamma kirgan, barakalla!</b> Endi birga tanga yig'ib, reytingda ko'tarilamiz."
    : !s.kirgan ? "👀 <b>Hali hech kim kirmagan.</b> Sinfda birinchi bo'lib kim kiradi?"
    : kerak > 0 ? `🔥 <b>Yana ${kerak} o'quvchi kirsa, ${esc(s.oldinda!.nom)} ${s.oldinda!.kirgan === s.oldinda!.jami ? "sinfga yetib olamiz" : "sinfni quvib o'tamiz"}!</b>`
    : s.oldinda ? "🔥 <b>Hammamiz kirsak, eng yuqoriga chiqamiz!</b>"
    : s.sinflar > 1 ? "🥇 <b>Hozir hech kim bizdan oldinda emas.</b> O'rinni boy bermaymiz!" : "🔥 <b>Hammamiz kirsak, 100% bo'ladi!</b>";
  const nega = [
    ...(bugun < "2026-12-31" ? ["🎁 31-dekabrda bayram sovg'asi ochiladi"] : []),
    bugun < "2027-01-01" ? "🎮 1-yanvardan har kuni yangi aql o'yinlari" : "🎮 Aql o'yinlari",
    "🪙 Har kungi kirish uchun tanga va tuman reytingi",
    "🎓 Video darslar va chiroyli sertifikat",
  ];
  return `🏁 <b>${esc(s.nom)} sinf, bellashuvga tayyormisiz?</b>
🏫 ${esc(s.maktab)}
${s.jami ? `
${korsatkichlar([
    `${"🟩".repeat(tola)}${"⬜".repeat(10 - tola)} ${foiz}%`,
    `👥 ${s.jami} o'quvchidan ${s.kirgan} tasi platformada`,
    ...(s.kirgan && s.sinflar > 1 ? [`🏆 Maktabdagi ${s.sinflar} sinf ichida ${s.orin}-o'rin`] : []),
  ])}
` : ""}
${chaqiriq}

<b>Kirganlarni nima kutyapti?</b>
${nega.join("\n")}
${hammasi ? "" : `
<b>Kirish 1 daqiqa:</b> «Platformaga kirish», keyin «Ro'yxatdan o'tish» va 4 xonali ID. ID yo'q bo'lsa, sinf rahbaringizdan so'rang. ID ni guruhga yozmang.`}`.trimEnd();
}

interface Savol { id: string; sinf: number; savol: string; variantlar: string[]; togri: number; izoh: string; holat: string }
let bank: Savol[] | null = null;
/** Olimpiada mashq savollari (chorak testi savollari guruhga chiqarilmaydi). Faqat javobi tekshirilganlari */
function savollar(): Savol[] {
  const fayl = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../src/modules/savollar/olimpiada.json"); // dist/ ichidan
  bank ??= (JSON.parse(readFileSync(fayl, "utf8")) as Savol[]).filter((s) => s.holat === "tekshirilgan");
  return bank;
}

/** Sinfga mos savol, har kuni boshqasi. Mos sinf savoli bo'lmasa eng yaqin quyi sinfniki */
export function kunSavoli(sinfNomi: string, kun = uzDateStr()): Savol {
  const hammasi = savollar();
  const raqam = parseInt(sinfNomi, 10) || 5;
  const bor = [...new Set(hammasi.map((s) => s.sinf))].sort((a, b) => a - b);
  const mos = bor.filter((x) => x <= raqam).pop() ?? bor[0]!;
  const shu = hammasi.filter((s) => s.sinf === mos);
  return shu[Math.floor(Date.parse(kun) / 86_400_000) % shu.length]!;
}

/** Bitta chatga yuboradi: guruhga yoki ko'rib chiqish uchun yuboruvchining o'ziga */
export async function sinfTaklifYubor(api: Api, chatId: number, tur: SinfTaklif, s: SinfHolati, botNomi: string): Promise<void> {
  const reply_markup = taklifTugmalari(botNomi, s.til);
  if (tur === "bellashuv") { await api.sendMessage(chatId, bellashuvXabari(s), { parse_mode: "HTML", reply_markup }); return; }
  const q = kunSavoli(s.nom);
  await api.sendPoll(chatId, `🧠 ${tilda(s.til)("Kun savoli", "Вопрос дня / Kun savoli")}, ${s.nom}\n\n${q.savol}`, q.variantlar.map((text) => ({ text })), {
    type: "quiz", correct_option_ids: [q.togri], explanation: q.izoh, is_anonymous: true, reply_markup,
  });
}
