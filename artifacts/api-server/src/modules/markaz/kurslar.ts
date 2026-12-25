// Kurslar va bugungi holati: kursda, chiqdi, dars tugadi, kelmadi. Keldi-ketdi yozish va ota-onaga xabar.
import { query, queryOne } from "../../lib/db.js";
import { logger } from "../../lib/logger.js";
import { Refusal } from "../../lib/reply-error.js";
import { oquvchiTili, tilda, type Til } from "../../lib/til.js";
import { claimJob, esc, sendToChat, uzDateStr, uzDay } from "../../lib/tg-shared.js";
import { TIME_RE, plusMin, uzMoment, uzTime } from "../faceid/clock.js";
import { otaOnaTelegramlari } from "../ota-ona/telegram.js";
import { markazTayyor } from "./schema.js";

export type KursHolati = "kursda" | "tugadi" | "ketdi" | "kelmadi" | "kutilmoqda" | "belgilanmagan" | "dars yo'q";
interface Qator {
  id: string; login: string; ism: string; sinf: string; kod: string; fan: string; kunlar: number[]; boshlanish: string; tugash: string;
  markaz_id: string; markaz: string; manzil: string; telefon: string; lat: number | null; lng: number | null;
  keldi: Date | null; ketdi: Date | null; markaz_ishladi: boolean;
}
const vaqt = (d: Date | null) => (d ? uzMoment(new Date(d).getTime()).time : null);
const daqiqa = (t: string) => Number(t.slice(0, 2)) * 60 + Number(t.slice(3));
export const KECHIKISH = 15;

function holat(k: Qator, hozir: string): KursHolati {
  if (k.ketdi) return "ketdi";
  if (k.keldi) return hozir < k.tugash ? "kursda" : "tugadi";
  if (!k.kunlar.includes(uzDay())) return "dars yo'q";
  if (hozir < plusMin(k.boshlanish, KECHIKISH)) return "kutilmoqda";
  return k.markaz_ishladi ? "kelmadi" : "belgilanmagan"; // markaz bugun hech kimni belgilamagan bo'lsa, bolani ayblamaymiz
}

/** shart: y (yozilish), u (o'quvchi) ustunlari bo'yicha */
export async function kurslar(shart: string, params: unknown[]) {
  await markazTayyor;
  const r = await query<Qator>(
    `SELECT y.id, y.login, u.full_name AS ism, COALESCE(u.class_name, '') AS sinf, y.kod, y.fan, y.kunlar, y.boshlanish, COALESCE(d.tugash, y.tugash) AS tugash,
            m.id AS markaz_id, m.nom AS markaz, m.manzil, m.telefon, m.lat, m.lng, d.keldi, d.ketdi,
            EXISTS (SELECT 1 FROM kurs_davomat x JOIN kurs_yozilish z ON z.id = x.yozilish_id WHERE z.markaz_id = m.id AND x.sana = $${params.length + 1}::date AND x.keldi IS NOT NULL) AS markaz_ishladi
       FROM kurs_yozilish y JOIN users u ON u.login = y.login JOIN oquv_markazlar m ON m.id = y.markaz_id
       LEFT JOIN kurs_davomat d ON d.yozilish_id = y.id AND d.sana = $${params.length + 1}::date
      WHERE y.bekor IS NULL AND m.faol AND ${shart} ORDER BY y.boshlanish, u.full_name LIMIT 2000`, [...params, uzDateStr()]);
  const hozir = uzTime();
  return r.map(({ markaz_ishladi: _, ...k }) => {
    const h = holat({ ...k, markaz_ishladi: _ }, hozir);
    return { ...k, keldi: vaqt(k.keldi), ketdi: vaqt(k.ketdi), holat: h, qoldi: h === "kursda" ? daqiqa(k.tugash) - daqiqa(hozir) : null };
  });
}
export type Kurs = Awaited<ReturnType<typeof kurslar>>[number];

const davom = (m: number, til: Til) => {
  const s = Math.floor(m / 60), d = m % 60, L = tilda(til);
  return [s && L(`${s} soat`, `${s} ч`), (d || !s) && L(`${d} daqiqa`, `${d} мин`)].filter(Boolean).join(" ");
};
async function otaOnaga(login: string, matn: (L: ReturnType<typeof tilda>, til: Til, ism: string) => string): Promise<void> {
  const { ism, telegramlar } = await otaOnaTelegramlari(login);
  if (!telegramlar.length) return;
  const til = await oquvchiTili(login), t = matn(tilda(til), til, esc(ism));
  await Promise.all(telegramlar.map((x) => sendToChat(x, t)));
}

const TURLAR = ["keldi", "ketdi", "bekor"] as const;
export type HodisaTuri = (typeof TURLAR)[number];
export interface Hodisa { kod: string; tur: HodisaTuri; vaqt: Date; tugash: string | null }
/** Tashqi platformadan kelgan bitta hodisa. Mintaqasi yozilmagan vaqt Toshkent vaqti deb olinadi */
export function hodisaOqi(x: unknown, hozir = Date.now()): Hodisa {
  const b = (x ?? {}) as Record<string, unknown>, kod = String(b["kod"] ?? "").trim(), tur = String(b["tur"] ?? "") as HodisaTuri;
  if (!/^\d{6}$/.test(kod)) throw new Refusal(400, "kod 6 ta raqam bo'lishi kerak");
  if (!TURLAR.includes(tur)) throw new Refusal(400, "tur: keldi, ketdi yoki bekor");
  let v = new Date(hozir);
  if (b["vaqt"] !== undefined) {
    const s = String(b["vaqt"]).trim().replace(" ", "T");
    v = new Date(/(Z|[+-]\d\d:?\d\d)$/i.test(s) ? s : `${s}+05:00`);
    if (Number.isNaN(v.getTime())) throw new Refusal(400, "vaqt noto'g'ri, namuna: 2026-12-25T14:02:00+05:00");
    if (v.getTime() > hozir + 5 * 60_000 || v.getTime() < hozir - 2 * 86_400_000) throw new Refusal(400, "vaqt oxirgi 2 kun ichida bo'lishi kerak");
  }
  const tugash = b["tugash"] === undefined || b["tugash"] === null ? null : String(b["tugash"]);
  if (tugash && !TIME_RE.test(tugash)) throw new Refusal(400, "tugash namunasi: 15:30");
  return { kod, tur, vaqt: v, tugash };
}

/** Yozadi. Bir xil hodisa qayta kelsa hech narsa o'zgarmaydi va xabar ketmaydi */
export async function hodisaYoz(markaz: { id: string; nom: string }, h: Hodisa): Promise<"yozildi" | "avval yozilgan"> {
  const y = await queryOne<{ id: string; login: string; tugash: string }>("SELECT id, login, tugash FROM kurs_yozilish WHERE markaz_id = $1 AND kod = $2 AND bekor IS NULL", [markaz.id, h.kod]);
  if (!y) throw new Refusal(404, "Bu kodli o'quvchi topilmadi");
  const { day, time } = uzMoment(h.vaqt.getTime()), nom = esc(markaz.nom), yaqin = Date.now() - h.vaqt.getTime() < 30 * 60_000;
  const xabar = (m: Parameters<typeof otaOnaga>[1]) => { if (yaqin) void otaOnaga(y.login, m).catch((err) => logger.warn({ err }, "Kurs xabari ketmadi")); };

  if (h.tur === "bekor") {
    // Xato bosilgan: avval ketdi, u bo'lmasa keldi olib tashlanadi
    const r = await query("UPDATE kurs_davomat SET keldi = CASE WHEN ketdi IS NULL THEN NULL ELSE keldi END, ketdi = NULL WHERE yozilish_id = $1 AND sana = $2::date AND keldi IS NOT NULL RETURNING sana", [y.id, day]);
    if (!r.length) return "avval yozilgan";
    xabar((L, _t, ism) => L(`ℹ️ <b>${ism}</b>, ${nom}: oxirgi belgi xato qo'yilgan edi, markaz uni olib tashladi.`, `ℹ️ <b>${ism}</b>, ${nom}: последняя отметка была ошибочной, центр её убрал.`));
    return "yozildi";
  }
  if (h.tur === "keldi") {
    const r = await query(
      `INSERT INTO kurs_davomat (yozilish_id, sana, keldi, tugash) VALUES ($1, $2::date, $3, $4)
       ON CONFLICT (yozilish_id, sana) DO UPDATE SET keldi = EXCLUDED.keldi, tugash = COALESCE(EXCLUDED.tugash, kurs_davomat.tugash) WHERE kurs_davomat.keldi IS NULL RETURNING sana`, [y.id, day, h.vaqt, h.tugash]);
    if (!r.length) return "avval yozilgan";
    const tugash = h.tugash ?? y.tugash, qoldi = daqiqa(tugash) - daqiqa(time);
    xabar((L, til, ism) => `📚 <b>${ism}</b> ${L("o'quv kursiga keldi", "пришёл(а) на курсы")}, ${time}\n${nom}\n${L("Dars tugashi", "Окончание занятия")}: ${tugash}${qoldi > 0 ? L(` (${davom(qoldi, til)} qoldi)`, ` (осталось ${davom(qoldi, til)})`) : ""}`);
    return "yozildi";
  }
  const [r] = await query<{ keldi: Date | null }>(
    `INSERT INTO kurs_davomat (yozilish_id, sana, ketdi) VALUES ($1, $2::date, $3)
     ON CONFLICT (yozilish_id, sana) DO UPDATE SET ketdi = EXCLUDED.ketdi WHERE kurs_davomat.ketdi IS NULL AND (kurs_davomat.keldi IS NULL OR kurs_davomat.keldi <= EXCLUDED.ketdi) RETURNING keldi`, [y.id, day, h.vaqt]);
  if (!r) return "avval yozilgan";
  const boldi = r.keldi ? Math.round((h.vaqt.getTime() - new Date(r.keldi).getTime()) / 60_000) : 0;
  xabar((L, til, ism) => `🚶 <b>${ism}</b> ${L("o'quv kursidan chiqdi", "ушёл(ушла) с курсов")}, ${time}\n${nom}${boldi > 0 ? `\n${L("Kursda bo'ldi", "Пробыл(а) на курсах")}: ${davom(boldi, til)}` : ""}`);
  return "yozildi";
}

/** Dars boshlanganiga 15 daqiqadan oshdi, bola kelmadi: ota-onaga kuniga bir marta */
export async function kelmaganlar(): Promise<void> {
  const hozir = uzTime(), bugun = uzDateStr();
  for (const k of await kurslar("$1 = ANY(y.kunlar) AND y.boshlanish <= $2 AND y.tugash > $3 AND d.keldi IS NULL AND d.ketdi IS NULL", [uzDay(), plusMin(hozir, -KECHIKISH), hozir])) {
    if (k.holat !== "kelmadi" || !(await claimJob(`kurs-kelmadi:${k.id}:${bugun}`))) continue;
    await otaOnaga(k.login, (L, _t, ism) => `⚠️ <b>${ism}</b> ${L("o'quv kursiga hali kelmadi", "ещё не пришёл(а) на курсы")}\n${esc(k.markaz)}, ${L("dars", "занятие")} ${k.boshlanish}–${k.tugash}`);
  }
}
export const kursTekshiruvi = () => { setInterval(() => void kelmaganlar().catch((err) => logger.warn({ err }, "Kurs davomati tekshirilmadi")), 5 * 60_000).unref(); };
