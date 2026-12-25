// Kelmaslik arizasining qoidalari: sayt ham, Telegram bot ham shu funksiyalardan foydalanadi.
import { inTransaction, query, queryOne, type Db } from "../../lib/db.js";
import { logger } from "../../lib/logger.js";
import { isRateLimited } from "../../lib/rate-limit.js";
import { notifyUser } from "../../lib/notify.js";
import { Refusal } from "../../lib/reply-error.js";
import { esc, sendToChat, uzDateStr } from "../../lib/tg-shared.js";
import { DATE_RE, addDays, dotDate } from "../faceid/clock.js";
import { IS_HEAD } from "../staff/class-teacher.js";
import { mgmtRecipients } from "../faceid/recipients.js";
import { holidaysBetween } from "../../lib/tatil.js";
import { oquvchiTili, tilda } from "../../lib/til.js";
import { arizaTayyor } from "./ariza-schema.js";
import { hujjatOqi, type Hujjat, type Tekshiruv } from "./hujjat.js";
import type { Bola } from "./kalit.js";
import { otaOnaTelegramlari } from "./telegram.js";

export const KUN = "to_char(a.boshi, 'YYYY-MM-DD') AS boshi, to_char(a.oxiri, 'YYYY-MM-DD') AS oxiri";
/** Bitta ariza eng ko'pi necha kun; necha kun orqaga va oldinga yozsa bo'ladi */
export const MAX_KUN = 14, ORQAGA = 3, OLDINGA = 30;
export const matn = (v: unknown, uzunlik: number) => String(v ?? "").trim().slice(0, uzunlik);
export const oraliq = (boshi: string, oxiri: string) => (boshi === oxiri ? dotDate(boshi) : `${dotDate(boshi)} – ${dotDate(oxiri)}`);

/** Kasallikni hujjat bilan sinf rahbari yopadi. Qolgan sabablarga faqat rahbariyat ruxsat beradi, sinf rahbari avval ko'radi */
export const TURLAR = { kasal: "Kasal", marosim: "To'y yoki marosim", dafn: "O'lim, dafn", boshqa: "Boshqa sabab" } as const;
export type Tur = keyof typeof TURLAR;
/** Dorixona cheki bilan eng ko'pi necha kun; undan uzog'iga shifokor ma'lumotnomasi kerak */
export const CHEK_KUN = 3;
/** Bir oyda nechta kasallik chek bilan o'zi ochiladi; keyingilarini sinf rahbari ko'radi */
const AVTO_OYIGA = 2;
export const AVTO = "Avtomatik, chek bo'yicha";
/** DMED'dagi rasmiy varaqa bo'yicha: tasdiq kerak emas */
export const DMED = "DMED";
/** Ota-ona yuklagan DMED ma'lumotnomasi (PDF) bo'yicha */
export const DMED_PDF = "DMED ma'lumotnomasi";

export interface Ariza {
  id: string; boshi: string; oxiri: string; sabab: string; holat: "kutilmoqda" | "tasdiqlandi" | "rad"; javob: string;
  tur: Tur; bosqich: "sinf" | "rahbar"; tekshiruv: Tekshiruv;
}

/** Bolaning oxirgi arizalari */
export async function bolaArizalari(login: string): Promise<Ariza[]> {
  await arizaTayyor;
  return query<Ariza>(
    `SELECT a.id, ${KUN}, a.sabab, a.holat, a.javob, a.tur, a.bosqich, a.tekshiruv FROM kelmaslik_arizalari a
      WHERE a.login = $1 AND a.holat <> 'bekor' AND a.yuborildi > NOW() - INTERVAL '30 days' ORDER BY a.yuborildi DESC LIMIT 10`, [login]);
}

export const toza = (s: string) => s.replace(/[_*`[\]]/g, "");
const xabarda = (b: Pick<Bola, "full_name" | "class_name">, a: { boshi: string; oxiri: string; sabab: string }) => `${toza(b.full_name)}, ${b.class_name}, ${oraliq(a.boshi, a.oxiri)}.\nSababi: ${toza(a.sabab)}`;

export const sinfRahbari = (b: Pick<Bola, "maktab_id" | "class_name">) => queryOne<{ telegram_id: number | null }>(
  `SELECT s.telegram_id FROM classes c JOIN staff s ON ${IS_HEAD} WHERE c.maktab_id = $1 AND c.name = $2 ORDER BY (s.telegram_id IS NULL) LIMIT 1`, [b.maktab_id, b.class_name]);

/** Rahbariyatga: sinf rahbari o'tkazdi, endi ular hal qiladi */
export async function rahbariyatgaAyt(b: Pick<Bola, "maktab_id" | "full_name" | "class_name">, a: { boshi: string; oxiri: string; sabab: string }): Promise<void> {
  for (const id of await mgmtRecipients(b.maktab_id)) await notifyUser(id, `📝 Kelmaslikka ruxsat so'ralmoqda: ${xabarda(b, a)}\nSaytda Face ID → So'rovlar bo'limida javob bering.`);
}

/** Tasdiqlangan kunlar davomatda sababli bo'ladi. Ta'til va yakshanba yozilmaydi, davomat yozuvlariga tegilmaydi */
export async function sababliQil(tx: Db, a: { login: string; boshi: string; oxiri: string; sabab: string; maktab_id: number }, kim: string): Promise<void> {
  const tatil = await holidaysBetween(a.maktab_id, a.boshi, a.oxiri);
  for (let d = a.boshi; d <= a.oxiri; d = addDays(d, 1)) {
    if (tatil.has(d) || new Date(d).getUTCDay() === 0) continue;
    await tx(
      `INSERT INTO absence_notices (student_login, date, reason, created_by, maktab_id) VALUES ($1, $2::date, $3, $4, $5)
       ON CONFLICT (student_login, date) DO UPDATE SET reason = EXCLUDED.reason, created_by = EXCLUDED.created_by WHERE NOT ($4 = ANY($6))`, [a.login, d, a.sabab, kim, a.maktab_id, [AVTO, DMED, DMED_PDF]]); // rahbariyat yozib qo'ygan kunni avtomatik yozuv almashtirmaydi
    // Jurnalda "kelmadi" turgan bo'lsa, tasdiqdan keyin u ham sababli bo'ladi
    await tx("UPDATE attendance SET status = 'excused' WHERE student_login = $1 AND date = $2::date AND status = 'absent'", [a.login, d]);
  }
}

/** Avtomatik yozilgan sababli kunlarni qaytaradi: faqat `kim` yozganlari, jurnalda ham yana "kelmadi" bo'ladi */
export async function avtoOlibTashla(tx: Db, login: string, boshi: string, oxiri: string, kim: string): Promise<void> {
  await tx(
    `WITH kun AS (DELETE FROM absence_notices WHERE student_login = $1 AND date BETWEEN $2::date AND $3::date AND created_by = $4 RETURNING date)
     UPDATE attendance d SET status = 'absent' FROM kun WHERE d.student_login = $1 AND d.date = kun.date AND d.status = 'excused'
        AND NOT EXISTS (SELECT 1 FROM face_checkins fc WHERE fc.student_login = $1 AND fc.date = kun.date AND fc.excused)`, [login, boshi, oxiri, kim]);
}

/** Hujjatni ariza kunlariga solishtiradi. Aniq xatosi bo'lsa ota-onaga darrov aytiladi, tekshirib bo'lmagani sinf rahbariga qoladi */
async function tekshir(h: Hujjat, login: string, boshi: string, oxiri: string): Promise<{ tekshiruv: Tekshiruv; avto: boolean }> {
  if (!h.chek) return { tekshiruv: h.qr ? "qr" : "rasm", avto: false };
  const { sana, kalit } = h.chek, bugun = uzDateStr();
  if (sana > bugun) throw new Refusal(400, "Chekdagi sana hali kelmagan kun. Boshqa chek yuboring");
  if (sana < addDays(boshi, -2) || sana > addDays(oxiri, 2)) throw new Refusal(400, `Chek ${dotDate(sana)} kuni olingan, ariza esa ${oraliq(boshi, oxiri)} uchun. Kasal bo'lgan kunlardagi chekni yuboring.`);
  if (oxiri > addDays(boshi, CHEK_KUN - 1)) throw new Refusal(400, `Dorixona cheki bilan ${CHEK_KUN} kungacha bo'ladi. Uzoqroq kasallik uchun shifokor ma'lumotnomasini yuklang.`);
  const oldin = await query<{ login: string }>("SELECT login FROM kelmaslik_arizalari WHERE chek = $1 AND holat IN ('kutilmoqda', 'tasdiqlandi')", [kalit]);
  if (oldin.some((o) => o.login === login)) throw new Refusal(409, "Bu chek avvalgi arizada ishlatilgan. Yangi chekni yuboring");
  if (oldin.length) return { tekshiruv: "takror", avto: false };
  // Soliq sayti chet eldagi serverga javob bermaydi: chekning o'zini sinf rahbari havola orqali ko'radi va noto'g'ri bo'lsa bekor qiladi
  const oy = await queryOne<{ n: number }>(
    "SELECT COUNT(*)::int AS n FROM kelmaslik_arizalari WHERE login = $1 AND tekshiruv = 'chek' AND holat <> 'bekor' AND yuborildi > NOW() - INTERVAL '30 days'", [login]);
  return { tekshiruv: "chek", avto: oy!.n < AVTO_OYIGA };
}

const CHEKNI_KOR = "Saytda Face ID → So'rovlar bo'limida hujjatni ko'rib chiqing.";

export interface Yuborildi { avto: boolean; bosqich: "sinf" | "rahbar"; tekshiruv: Tekshiruv }

/** Eski ilova va eski bot tugmalari sabab turini yubormaydi */
function turAniqla(tur: unknown, sabab: string): Tur {
  if (typeof tur === "string" && Object.hasOwn(TURLAR, tur)) return tur as Tur;
  return /^(kasal|shifokor)/i.test(sabab) ? "kasal" : "boshqa";
}

export async function arizaYubor(b: Bola, a: { boshi?: unknown; oxiri?: unknown; tur?: unknown; izoh?: unknown; sabab?: unknown }, fayl?: Buffer): Promise<Yuborildi> {
  const { boshi, oxiri } = a, bugun = uzDateStr(), eski = matn(a.sabab, 300), izoh = matn(a.izoh, 250);
  const tur = turAniqla(a.tur, eski);
  const sabab = eski || [tur === "boshqa" ? "" : TURLAR[tur], izoh].filter(Boolean).join(": ");
  const sana = (d: unknown): d is string => typeof d === "string" && DATE_RE.test(d) && !Number.isNaN(Date.parse(d));
  if (!sana(boshi) || !sana(oxiri) || oxiri < boshi) throw new Refusal(400, "Kunlarni to'g'ri tanlang");
  if (sabab.length < 3) throw new Refusal(400, "Sababini yozing");
  if (boshi < addDays(bugun, -ORQAGA)) throw new Refusal(400, `Ariza faqat oxirgi ${ORQAGA} kun va undan keyingi kunlar uchun`);
  if (oxiri > addDays(bugun, OLDINGA)) throw new Refusal(400, "Ariza bir oydan uzoq kunga bo'lmasin");
  if (oxiri > addDays(boshi, MAX_KUN - 1)) throw new Refusal(400, `Bitta ariza ${MAX_KUN} kundan oshmasin. Uzoqroq bo'lsa, sinf rahbari bilan gaplashing.`);
  await arizaTayyor;
  await joyBormi(query, b.login, boshi, oxiri);
  const h = fayl && tur === "kasal" ? await hujjatOl(b.login, fayl) : null;
  const { tekshiruv, avto } = h ? await tekshir(h, b.login, boshi, oxiri) : { tekshiruv: "" as const, avto: false };
  const rahbar = await sinfRahbari(b);
  const bosqich = rahbar ? "sinf" : "rahbar";
  await inTransaction(async (tx) => {
    await arizaQulfi(tx, b.login);
    await joyBormi(tx, b.login, boshi, oxiri);
    await tx(
      `INSERT INTO kelmaslik_arizalari (login, maktab_id, boshi, oxiri, sabab, tur, bosqich, hujjat, tekshiruv, qr, chek, holat, qaror_kim, qaror_vaqti)
       VALUES ($1, $2, $3::date, $4::date, $5, $6, $7, $8, $9, $10, $11, $12, $13, CASE WHEN $12 = 'tasdiqlandi' THEN NOW() END)`,
      [b.login, b.maktab_id, boshi, oxiri, sabab, tur, bosqich, h?.rasm ?? null, tekshiruv, h?.qr ?? "", h?.chek?.kalit ?? "", avto ? "tasdiqlandi" : "kutilmoqda", avto ? AVTO : ""]);
    if (avto) await sababliQil(tx, { login: b.login, maktab_id: b.maktab_id, boshi, oxiri, sabab }, AVTO);
  });
  const q = { boshi, oxiri, sabab };
  void (avto ? notifyUser(rahbar?.telegram_id, `🩺 Kasallik avtomatik ochildi: ${xabarda(b, q)}\n${CHEKNI_KOR}`)
    : rahbar ? notifyUser(rahbar.telegram_id, `📝 Ota-onadan ariza: ${xabarda(b, q)}\n${h ? "Hujjat rasmi bor. " : ""}Saytda Face ID → So'rovlar bo'limida ko'rib chiqing.`)
    : rahbariyatgaAyt(b, q)).catch((err) => logger.warn({ err }, "Ariza haqida xabar ketmadi"));
  void eskiRasmlar();
  return { avto, bosqich, tekshiruv };
}

/** Kasallik arizasiga hujjatni keyin qo'shish: ertalab ariza yuborilgan, dori kechroq olingan */
export async function hujjatQosh(b: Bola, id: string, fayl: Buffer): Promise<Yuborildi> {
  await arizaTayyor;
  const a = await queryOne<{ boshi: string; oxiri: string; sabab: string; bosqich: "sinf" | "rahbar" }>(
    `SELECT ${KUN}, a.sabab, a.bosqich FROM kelmaslik_arizalari a WHERE a.id::text = $1 AND a.login = $2 AND a.holat = 'kutilmoqda' AND a.tur = 'kasal' AND a.hujjat IS NULL`, [id, b.login]);
  if (!a) throw new Refusal(404, "Ariza topilmadi yoki allaqachon ko'rib chiqilgan");
  const h = await hujjatOl(b.login, fayl), { tekshiruv, avto } = await tekshir(h, b.login, a.boshi, a.oxiri);
  await inTransaction(async (tx) => {
    await arizaQulfi(tx, b.login);
    const yangi = await tx(
      `UPDATE kelmaslik_arizalari SET hujjat = $2, tekshiruv = $3, qr = $4, chek = $5, holat = CASE WHEN $6 THEN 'tasdiqlandi' ELSE holat END,
              qaror_kim = CASE WHEN $6 THEN $7 ELSE '' END, qaror_vaqti = CASE WHEN $6 THEN NOW() END
        WHERE id::text = $1 AND holat = 'kutilmoqda' AND hujjat IS NULL RETURNING id`, [id, h.rasm, tekshiruv, h.qr, h.chek?.kalit ?? "", avto, AVTO]);
    if (!yangi.length) throw new Refusal(404, "Ariza topilmadi yoki allaqachon ko'rib chiqilgan");
    if (avto) await sababliQil(tx, { login: b.login, maktab_id: b.maktab_id, ...a }, AVTO);
  });
  void sinfRahbari(b).then((r) => notifyUser(r?.telegram_id, `🩺 ${avto ? "Kasallik avtomatik ochildi" : "Arizaga hujjat qo'shildi"}: ${xabarda(b, a)}\n${CHEKNI_KOR}`)).catch((err) => logger.warn({ err }, "Hujjat haqida xabar ketmadi"));
  return { avto, bosqich: a.bosqich, tekshiruv };
}

async function hujjatOl(login: string, fayl: Buffer): Promise<Hujjat> {
  if (isRateLimited(`ariza-hujjat:${login}`, 15, 60 * 60_000)) throw new Refusal(429, "Juda ko'p rasm yuborildi. Bir soatdan keyin urinib ko'ring yoki sinf rahbariga ayting.");
  return hujjatOqi(fayl);
}

/** Bir bola uchun navbat: ikki marta bosilsa ham bitta ariza */
export const arizaQulfi = (tx: Db, login: string) => tx("SELECT pg_advisory_xact_lock(hashtext('ariza:' || $1))", [login]);

async function joyBormi(tx: Db, login: string, boshi: string, oxiri: string): Promise<void> {
  const [n] = await tx<{ kesishgan: number; kunlik: number }>(
    `SELECT COUNT(*) FILTER (WHERE holat IN ('kutilmoqda', 'tasdiqlandi') AND boshi <= $3::date AND oxiri >= $2::date)::int AS kesishgan,
            COUNT(*) FILTER (WHERE yuborildi > NOW() - INTERVAL '1 day')::int AS kunlik FROM kelmaslik_arizalari WHERE login = $1`, [login, boshi, oxiri]);
  if (n!.kesishgan) throw new Refusal(409, "Bu kunlar uchun ariza allaqachon yuborilgan");
  if (n!.kunlik >= 5) throw new Refusal(429, "Bugun juda ko'p ariza yuborildi. Sinf rahbari bilan gaplashing.");
}

/** Sinf rahbari o'zi so'raydi: to'g'ridan-to'g'ri rahbariyatga boradi */
export async function xodimSorovi(b: Pick<Bola, "login" | "full_name" | "class_name" | "maktab_id">, kun: string, sabab: string, kim: string): Promise<void> {
  await arizaTayyor;
  await inTransaction(async (tx) => {
    await arizaQulfi(tx, b.login);
    await joyBormi(tx, b.login, kun, kun);
    await tx(
      `INSERT INTO kelmaslik_arizalari (login, maktab_id, boshi, oxiri, sabab, tur, bosqich, sinf_kim, sinf_vaqti) VALUES ($1, $2, $3::date, $3::date, $4, $5, 'rahbar', $6, NOW())`,
      [b.login, b.maktab_id, kun, sabab, turAniqla(null, sabab), kim]);
  });
  void rahbariyatgaAyt(b, { boshi: kun, oxiri: kun, sabab }).catch((err) => logger.warn({ err }, "So'rov haqida rahbariyatga xabar ketmadi"));
}

/** Kasallik hujjati rasmi qarordan keyin 30 kun turadi, arizaning o'zi va tekshiruv natijasi qoladi */
async function eskiRasmlar(): Promise<void> {
  await query("UPDATE kelmaslik_arizalari SET hujjat = NULL WHERE hujjat IS NOT NULL AND holat <> 'kutilmoqda' AND COALESCE(qaror_vaqti, yuborildi) < NOW() - INTERVAL '30 days'")
    .catch((err) => logger.warn({ err }, "Eski hujjat rasmlarini tozalashda xato"));
}

/** Hali ko'rilmagan arizani qaytarib olish */
export async function arizaQaytar(login: string, id: string): Promise<void> {
  await arizaTayyor;
  const r = await queryOne("UPDATE kelmaslik_arizalari SET holat = 'bekor', hujjat = NULL WHERE id::text = $1 AND login = $2 AND holat = 'kutilmoqda' RETURNING id", [id, login]);
  if (!r) throw new Refusal(404, "Ariza topilmadi yoki allaqachon ko'rib chiqilgan");
}

/** Botga ulangan ota-onaga: rahbariyatga o'tdi, tasdiqlandi yoki rad etildi */
export async function otaOnagaAyt(a: { login: string; boshi: string; oxiri: string }, nima: "otdi" | "tasdiq" | "rad", javob = ""): Promise<void> {
  const { ism, telegramlar } = await otaOnaTelegramlari(a.login);
  if (!telegramlar.length) return;
  const L = tilda(await oquvchiTili(a.login));
  const bosh = nima === "otdi" ? L("⏳ <b>Sinf rahbari tasdiqladi</b>\nEndi maktab rahbariyati javob beradi.", "⏳ <b>Классный руководитель подтвердил</b>\nТеперь ответит руководство школы.")
    : nima === "tasdiq" ? L("✅ <b>Ariza tasdiqlandi</b>\nDavomatda sababli bo'ladi.", "✅ <b>Заявление одобрено</b>\nПропуск будет по уважительной причине.")
    : L("❌ <b>Ariza rad etildi</b>\nKelmasa, sababsiz hisoblanadi.", "❌ <b>Заявление отклонено</b>\nПропуск будет без уважительной причины.");
  const xabar = `${bosh}\n\n${esc(ism)}\n📅 ${oraliq(a.boshi, a.oxiri)}${javob ? `\n💬 ${L("Javob", "Ответ")}: ${esc(javob)}` : ""}`;
  for (const id of telegramlar) await sendToChat(id, xabar);
}
