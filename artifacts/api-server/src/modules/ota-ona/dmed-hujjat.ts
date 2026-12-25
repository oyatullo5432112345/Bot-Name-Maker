// DMED'ning "Ta'lim olayotgan shaxslar uchun mehnatga layoqatsizlik ma'lumotnomasi" (PDF): kimga, qaysi maktabga va qaysi kundan qaysi
// kungacha berilgani hujjatning o'zidan olinadi. PDF saqlanmaydi: unda tashxis va JShShIR bor. Faqat kunlar va DMED'dagi havolasi qoladi, havolani o'quvchi, ota-onasi va rahbariyat ko'radi.
import { createRequire } from "node:module";
import { pathToFileURL } from "node:url";
import { Worker } from "node:worker_threads";
import { inTransaction, query } from "../../lib/db.js";
import { ismKaliti } from "../../lib/ism.js";
import { logger } from "../../lib/logger.js";
import { notifyUser } from "../../lib/notify.js";
import { isRateLimited } from "../../lib/rate-limit.js";
import { Refusal } from "../../lib/reply-error.js";
import { uzDateStr } from "../../lib/tg-shared.js";
import { addDays } from "../faceid/clock.js";
import { AVTO, DMED_PDF, arizaQulfi, avtoOlibTashla, oraliq, sababliQil, sinfRahbari, toza, type Yuborildi } from "./ariza.js";
import { arizaTayyor } from "./ariza-schema.js";
import type { Bola } from "./kalit.js";

export interface DmedHujjat { id: string; ismlar: string[]; maktab: string; boshi: string; oxiri: string }
export const pdfmi = (f: Buffer) => f.subarray(0, 1024).includes("%PDF-");

const PDF_ENG = 4_000_000, ORQAGA = 45, OLDINGA = 14;
/** Bundan uzun varaqa o'zi ochilmaydi, sinf rahbari ko'radi */
const AVTO_KUN = 30;
const SABAB = "Kasal (DMED ma'lumotnomasi)";

// Begona fayl alohida oqimda o'qiladi: buzuq yoki og'ir PDF saytni to'xtatib qo'ymasin
const OQUVCHI = `const { workerData: d, parentPort: p } = require("node:worker_threads");
import(d.modul).then(async (u) => {
  const h = await u.getDocumentProxy(new Uint8Array(d.fayl));
  if (h.numPages > 5) throw new Error("ko'p bet");
  p.postMessage((await u.extractText(h, { mergePages: true })).text);
}).catch(() => p.postMessage(null));`;
function matnOl(fayl: Buffer): Promise<string | null> {
  return new Promise((ok) => {
    const modul = pathToFileURL(createRequire(import.meta.url).resolve("unpdf")).href;
    const w = new Worker(OQUVCHI, { eval: true, env: {}, workerData: { modul, fayl }, resourceLimits: { maxOldGenerationSizeMb: 128 } });
    const tugat = (m: string | null) => { clearTimeout(vaqt); ok(m); void w.terminate(); };
    const vaqt = setTimeout(() => tugat(null), 10_000);
    w.once("message", tugat).once("error", (err) => { logger.warn({ err }, "PDF o'qishda xato"); tugat(null); });
  });
}

const sana = (s: string): string | null => {
  const iso = s.split(".").reverse().join("-");
  return !Number.isNaN(Date.parse(iso)) && new Date(iso).toISOString().slice(0, 10) === iso ? iso : null;
};

/** Matndan kerakli joylarini oladi; DMED ma'lumotnomasi bo'lmasa null */
export function malumotnomaOqi(xom: string): DmedHujjat | null {
  const m = xom.replace(/[`´ʻʼ‘’′]/g, "'").replace(/\s+/g, " ");
  if (!/layoqatsizlik ma'lumotnomasi/i.test(m) || !/DMED/.test(m)) return null;
  const id = /Hujjat ID:?\s*((?:[0-9a-f]{4}-){7}[0-9a-f]{4})/i.exec(m)?.[1]?.replace(/-/g, "").toLowerCase();
  const kun = /ozod etilgan kunlar:?\s*(\d\d\.\d\d\.\d{4})\s*[-–—]\s*(\d\d\.\d\d\.\d{4})/i.exec(m);
  const boshi = kun && sana(kun[1]!), oxiri = kun && sana(kun[2]!);
  if (!id || !boshi || !oxiri || oxiri < boshi) return null;
  const ismlar = [...m.matchAll(/FISh:\s*(.*?)\s*Jinsi:/g)].map((x) => x[1]!).filter((x) => x.length > 3);
  return { id: `${id.slice(0, 8)}-${id.slice(8, 12)}-${id.slice(12, 16)}-${id.slice(16, 20)}-${id.slice(20)}`, ismlar, boshi, oxiri, maktab: /Muassasa nomi:\s*(.{0,80}?)(?:\s+\d{4}\b|\s+Hujjat DMED|$)/.exec(m.replace(/Tibbiy muassasa nomi:/gi, ""))?.[1] ?? "" };
}

/** 2 — familya va ism mos, 1 — bittasi mos (yozilishi boshqacha), 0 — boshqa odam */
function moslik(b: Pick<Bola, "full_name">, h: DmedHujjat): number {
  const bizda = ismKaliti(b.full_name).slice(0, 2);
  return Math.max(0, ...h.ismlar.map((i) => { const u = ismKaliti(i).slice(0, 2); return bizda.filter((x) => u.includes(x)).length; }));
}
/** Bir necha farzand bo'lsa, ismi eng mos kelgani birinchi */
export const dmedTartib = <T extends Pick<Bola, "full_name">>(bolalar: T[], h: DmedHujjat): T[] => {
  const eng = Math.max(0, ...bolalar.map((b) => moslik(b, h)));
  return bolalar.filter((b) => moslik(b, h) === eng);
};
const raqami = (s: string) => /\d+/.exec(s)?.[0];

export async function hujjatdanOqi(fayl: Buffer, kim: string): Promise<DmedHujjat> {
  if (isRateLimited(`dmed-pdf:${kim}`, 30, 60 * 60_000)) throw new Refusal(429, "Juda ko'p fayl yuborildi. Bir soatdan keyin urinib ko'ring.");
  if (fayl.length > PDF_ENG) throw new Refusal(400, "Fayl juda katta. DMED'dan yuklab olingan PDF'ning o'zini yuboring");
  if (!pdfmi(fayl)) throw new Refusal(400, "Bu PDF emas. DMED'dan yuklab olingan faylning o'zini yuboring, suratini emas");
  const matn = await matnOl(fayl), h = matn ? malumotnomaOqi(matn) : null;
  if (!h) throw new Refusal(400, "Bu faylda DMED ma'lumotnomasi topilmadi. DMED'dan yuklab olingan PDF'ning o'zini yuboring");
  const bugun = uzDateStr();
  if (h.oxiri < addDays(bugun, -ORQAGA)) throw new Refusal(400, `Ma'lumotnoma ${oraliq(h.boshi, h.oxiri)} uchun, juda eski`);
  if (h.boshi > addDays(bugun, OLDINGA)) throw new Refusal(400, `Ma'lumotnoma ${oraliq(h.boshi, h.oxiri)} uchun, hali erta`);
  return h;
}

export type Yozildi = Yuborildi & { boshi: string; oxiri: string };
/** Kunlarni davomatga yozadi. `xodim` — sinf rahbari yoki rahbariyat o'zi yuklagan, qayta tekshirish shart emas */
export async function dmedHujjatYoz(b: Bola, h: DmedHujjat, xodim?: string): Promise<Yozildi> {
  const mos = moslik(b, h), kalit = `dmed-pdf:${h.id}`;
  if (!mos) throw new Refusal(409, "Bu ma'lumotnoma boshqa odamga berilgan. Farzandingizning ma'lumotnomasini yuboring");
  const kunlar = (Date.parse(h.oxiri) - Date.parse(h.boshi)) / 86_400_000 + 1;
  const avto = !!xodim || (mos === 2 && kunlar <= AVTO_KUN && (!h.maktab || raqami(h.maktab) === raqami(b.maktab)));
  const kim = xodim ?? DMED_PDF, rahbar = await sinfRahbari(b);
  await arizaTayyor;
  await inTransaction(async (tx) => {
    await tx("SELECT pg_advisory_xact_lock(hashtext($1))", [kalit]);
    await arizaQulfi(tx, b.login);
    const [oldin] = await tx<{ login: string; holat: string }>("SELECT login, holat FROM kelmaslik_arizalari WHERE chek = $1 AND holat <> 'bekor' ORDER BY (login = $2) DESC, yuborildi DESC LIMIT 1", [kalit, b.login]);
    // Sinf rahbari rad etgan hujjatni ota-ona qayta yuklab ocholmaydi
    if (oldin && !(xodim && oldin.login === b.login && oldin.holat === "rad")) throw new Refusal(409, oldin.login !== b.login ? "Bu ma'lumotnoma boshqa o'quvchida ishlatilgan" : oldin.holat === "rad" ? "Bu ma'lumotnoma rad etilgan. Sinf rahbari bilan gaplashing" : "Bu ma'lumotnoma allaqachon qabul qilingan");
    if (avto) {
      // Shu kunlardagi kasallik arizalari va cheklar o'rniga endi rasmiy ma'lumotnoma turadi
      const eski = await tx<{ boshi: string; oxiri: string; qaror_kim: string }>(
        `UPDATE kelmaslik_arizalari SET holat = 'bekor', hujjat = NULL WHERE login = $1 AND tur = 'kasal' AND boshi >= $2::date AND oxiri <= $3::date AND (holat = 'kutilmoqda' OR (holat = 'tasdiqlandi' AND qaror_kim = $4))
         RETURNING to_char(boshi, 'YYYY-MM-DD') AS boshi, to_char(oxiri, 'YYYY-MM-DD') AS oxiri, qaror_kim`, [b.login, h.boshi, h.oxiri, AVTO]);
      for (const e of eski) if (e.qaror_kim === AVTO) await avtoOlibTashla(tx, b.login, e.boshi, e.oxiri, AVTO);
    }
    await tx(
      `INSERT INTO kelmaslik_arizalari (login, maktab_id, boshi, oxiri, sabab, tur, bosqich, tekshiruv, qr, chek, holat, qaror_kim, qaror_vaqti)
       VALUES ($1, $2, $3::date, $4::date, $5, 'kasal', $6, 'dmed', $7, $8, $9, $10, CASE WHEN $9 = 'tasdiqlandi' THEN NOW() END)`,
      [b.login, b.maktab_id, h.boshi, h.oxiri, SABAB, rahbar ? "sinf" : "rahbar", `https://docs.dmed.uz/el-docs/${h.id}`, kalit, avto ? "tasdiqlandi" : "kutilmoqda", avto ? kim : ""]);
    if (avto) await sababliQil(tx, { login: b.login, maktab_id: b.maktab_id, boshi: h.boshi, oxiri: h.oxiri, sabab: SABAB }, kim);
  });
  if (!xodim) void notifyUser(rahbar?.telegram_id, `🩺 DMED ma'lumotnomasi keldi: ${toza(b.full_name)}, ${b.class_name}, ${oraliq(h.boshi, h.oxiri)}.\n${avto ? "Davomatda sababli bo'ldi. " : "Ismi, maktabi yoki muddati aniq mos kelmadi. "}Saytda Face ID → So'rovlar bo'limida ko'rib chiqing.`)
    .catch((err) => logger.warn({ err }, "Ma'lumotnoma haqida xabar ketmadi"));
  return { avto, bosqich: rahbar ? "sinf" : "rahbar", tekshiruv: "dmed", boshi: h.boshi, oxiri: h.oxiri };
}

/** Xodim yuklaganda o'quvchi hujjatdagi ism bo'yicha topiladi: rahbariyatda maktabdan, sinf rahbarida o'z sinfidan */
export async function dmedHujjatXodimdan(fayl: Buffer, x: { login: string; ism: string; maktab: number; sinf: string | null }): Promise<Yozildi & { ism: string; sinf: string }> {
  const h = await hujjatdanOqi(fayl, x.login);
  const bolalar = await query<Bola>(
    `SELECT u.login, u.full_name, u.class_name, u.maktab_id, COALESCE(m.nom, '') AS maktab FROM users u LEFT JOIN maktablar m ON m.id = u.maktab_id
      WHERE u.maktab_id = $1 AND COALESCE(u.class_name, '') <> '' AND ($2::text IS NULL OR u.class_name = $2)`, [x.maktab, x.sinf]);
  const topildi = bolalar.filter((b) => moslik(b, h) === 2);
  if (topildi.length !== 1) throw new Refusal(topildi.length ? 409 : 404, topildi.length ? "Bunday ismli o'quvchi bittadan ko'p. Ma'lumotnomani ota-onasi yuklasin" : x.sinf ? "Ma'lumotnomadagi o'quvchi sizning sinfingizda topilmadi" : "Ma'lumotnomadagi o'quvchi maktabda topilmadi");
  const b = topildi[0]!;
  return { ...(await dmedHujjatYoz(b, h, x.ism)), ism: b.full_name, sinf: b.class_name };
}
