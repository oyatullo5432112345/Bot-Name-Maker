// Kelmaslik arizasining qoidalari: sayt ham, Telegram bot ham shu funksiyalardan foydalanadi.
import { inTransaction, query, queryOne } from "../../lib/db.js";
import { logger } from "../../lib/logger.js";
import { notifyUser } from "../../lib/notify.js";
import { Refusal } from "../../lib/reply-error.js";
import { esc, sendToChat, uzDateStr } from "../../lib/tg-shared.js";
import { DATE_RE, addDays, dotDate } from "../faceid/clock.js";
import { IS_HEAD } from "../staff/class-teacher.js";
import { arizaTayyor } from "./ariza-schema.js";
import type { Bola } from "./kalit.js";
import { otaOnaTelegramlari } from "./telegram.js";

export const KUN = "to_char(a.boshi, 'YYYY-MM-DD') AS boshi, to_char(a.oxiri, 'YYYY-MM-DD') AS oxiri";
/** Bitta ariza eng ko'pi necha kun; necha kun orqaga va oldinga yozsa bo'ladi */
export const MAX_KUN = 14, ORQAGA = 3, OLDINGA = 30;
export const matn = (v: unknown, uzunlik: number) => String(v ?? "").trim().slice(0, uzunlik);
export const oraliq = (boshi: string, oxiri: string) => (boshi === oxiri ? dotDate(boshi) : `${dotDate(boshi)} – ${dotDate(oxiri)}`);

export interface Ariza { id: string; boshi: string; oxiri: string; sabab: string; holat: "kutilmoqda" | "tasdiqlandi" | "rad"; javob: string }

/** Bolaning oxirgi arizalari */
export async function bolaArizalari(login: string): Promise<Ariza[]> {
  await arizaTayyor;
  return query<Ariza>(
    `SELECT a.id, ${KUN}, a.sabab, a.holat, a.javob FROM kelmaslik_arizalari a
      WHERE a.login = $1 AND a.holat <> 'bekor' AND a.yuborildi > NOW() - INTERVAL '30 days' ORDER BY a.yuborildi DESC LIMIT 10`, [login]);
}

/** Sinf rahbariga Telegram xabari. Yetib bormasa ham ariza saytda turadi */
async function rahbargaAyt(b: Bola, boshi: string, oxiri: string): Promise<void> {
  const r = await queryOne<{ telegram_id: number | null }>(
    `SELECT s.telegram_id FROM classes c JOIN staff s ON ${IS_HEAD} WHERE c.maktab_id = $1 AND c.name = $2 AND s.telegram_id IS NOT NULL LIMIT 1`, [b.maktab_id, b.class_name]);
  await notifyUser(r?.telegram_id, `📝 Ota-onadan ariza: ${b.full_name.replace(/[_*`[\]]/g, "")}, ${b.class_name}, ${oraliq(boshi, oxiri)}.\nSaytda Face ID → So'rovlar bo'limida tasdiqlang.`);
}

export async function arizaYubor(b: Bola, a: { boshi?: unknown; oxiri?: unknown; sabab?: unknown }): Promise<void> {
  const { boshi, oxiri } = a;
  const sabab = matn(a.sabab, 300), bugun = uzDateStr();
  const sana = (d: unknown): d is string => typeof d === "string" && DATE_RE.test(d) && !Number.isNaN(Date.parse(d));
  if (!sana(boshi) || !sana(oxiri) || oxiri < boshi) throw new Refusal(400, "Kunlarni to'g'ri tanlang");
  if (sabab.length < 3) throw new Refusal(400, "Sababini yozing");
  if (boshi < addDays(bugun, -ORQAGA)) throw new Refusal(400, `Ariza faqat oxirgi ${ORQAGA} kun va undan keyingi kunlar uchun`);
  if (oxiri > addDays(bugun, OLDINGA)) throw new Refusal(400, "Ariza bir oydan uzoq kunga bo'lmasin");
  if (oxiri > addDays(boshi, MAX_KUN - 1)) throw new Refusal(400, `Bitta ariza ${MAX_KUN} kundan oshmasin. Uzoqroq bo'lsa, sinf rahbari bilan gaplashing.`);
  await arizaTayyor;
  await inTransaction(async (tx) => {
    await tx("SELECT pg_advisory_xact_lock(hashtext('ariza:' || $1))", [b.login]);
    const [n] = await tx<{ kesishgan: number; kunlik: number }>(
      `SELECT COUNT(*) FILTER (WHERE holat IN ('kutilmoqda', 'tasdiqlandi') AND boshi <= $3::date AND oxiri >= $2::date)::int AS kesishgan,
              COUNT(*) FILTER (WHERE yuborildi > NOW() - INTERVAL '1 day')::int AS kunlik FROM kelmaslik_arizalari WHERE login = $1`, [b.login, boshi, oxiri]);
    if (n!.kesishgan) throw new Refusal(409, "Bu kunlar uchun ariza allaqachon yuborilgan");
    if (n!.kunlik >= 5) throw new Refusal(429, "Bugun juda ko'p ariza yuborildi. Sinf rahbari bilan gaplashing.");
    await tx("INSERT INTO kelmaslik_arizalari (login, maktab_id, boshi, oxiri, sabab) VALUES ($1, $2, $3::date, $4::date, $5)", [b.login, b.maktab_id, boshi, oxiri, sabab]);
  });
  void rahbargaAyt(b, boshi, oxiri).catch((err) => logger.warn({ err }, "Ariza haqida sinf rahbariga xabar ketmadi"));
}

/** Hali ko'rilmagan arizani qaytarib olish */
export async function arizaQaytar(login: string, id: string): Promise<void> {
  await arizaTayyor;
  const r = await queryOne("UPDATE kelmaslik_arizalari SET holat = 'bekor' WHERE id::text = $1 AND login = $2 AND holat = 'kutilmoqda' RETURNING id", [id, login]);
  if (!r) throw new Refusal(404, "Ariza topilmadi yoki allaqachon ko'rib chiqilgan");
}

/** Qaror chiqdi: botga ulangan ota-onaga xabar */
export async function otaOnagaAyt(a: { login: string; boshi: string; oxiri: string }, tasdiq: boolean, javob: string): Promise<void> {
  const { ism, telegramlar } = await otaOnaTelegramlari(a.login);
  const xabar = `${tasdiq ? "✅ <b>Ariza tasdiqlandi</b>" : "❌ <b>Ariza rad etildi</b>"}\n\n${esc(ism)}\n📅 ${oraliq(a.boshi, a.oxiri)}${javob ? `\n💬 Javob: ${esc(javob)}` : ""}`;
  for (const id of telegramlar) await sendToChat(id, xabar);
}
