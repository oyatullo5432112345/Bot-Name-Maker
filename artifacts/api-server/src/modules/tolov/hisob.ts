// To'lov hisobi: narx, buyurtma, to'langan davr. Summa doim serverda hisoblanadi.
import { inTransaction, query, queryOne, type Db } from "../../lib/db.js";
import { logger } from "../../lib/logger.js";
import { Refusal } from "../../lib/reply-error.js";
import { oquvchiTili, tilda } from "../../lib/til.js";
import { esc, sendToChat, uzDateStr } from "../../lib/tg-shared.js";
import { addDays, dotDate } from "../faceid/clock.js";
import { otaOnaTelegramlari } from "../ota-ona/telegram.js";
import { PRO_OXIRI, proTayyor, proYoq } from "./pro.js";
import { tayyor } from "./schema.js";

export const OYLAR = [3, 6, 12] as const;
export type Oy = (typeof OYLAR)[number];
export interface Sozlama { ishlayapti: boolean; bepul_gacha: string | null; narxlar: Record<Oy, number> }

let kesh: { s: Sozlama; vaqt: number } | null = null;
const muddatlar = new Map<string, { oxiri: string | null; vaqt: number }>();
const KESH_MS = 30_000;
export const keshniTozala = (): void => { kesh = null; muddatlar.clear(); };

export async function sozlama(): Promise<Sozlama> {
  if (kesh && Date.now() - kesh.vaqt < KESH_MS) return kesh.s;
  await tayyor;
  const r = (await queryOne<{ ishlayapti: boolean; bepul_gacha: string | null; narx_3: number; narx_6: number; narx_12: number }>(
    "SELECT ishlayapti, to_char(bepul_gacha, 'YYYY-MM-DD') AS bepul_gacha, narx_3, narx_6, narx_12 FROM tolov_sozlama WHERE id = 1"))!;
  const s = { ishlayapti: r.ishlayapti, bepul_gacha: r.bepul_gacha, narxlar: { 3: r.narx_3, 6: r.narx_6, 12: r.narx_12 } };
  kesh = { s, vaqt: Date.now() };
  return s;
}

/** To'langan oxirgi kun. `b.sinov` holati hozirgi rejimga mos buyurtmalar hisoblanadi: sinovda "to'langan"lar haqiqiyga o'tmaydi */
export const OXIRI = (login: string, sinov: string) => `(SELECT to_char(MAX(q.oxiri), 'YYYY-MM-DD') FROM tolov_oquvchilar q JOIN tolov_buyurtmalar b ON b.id = q.buyurtma
  WHERE q.login = ${login} AND b.holat = 'tolandi' AND b.sinov = ${sinov})`;

export interface Holati { ishlayapti: boolean; oxiri: string | null; bepul_gacha: string | null; yopiq: boolean }
/** Bitta o'quvchi: qachongacha to'langan va kabineti yopiqmi. Bepul muddat tugaguncha hech kim yopilmaydi */
export async function holati(login: string): Promise<Holati> {
  const s = await sozlama();
  if (!s.ishlayapti) return { ishlayapti: false, oxiri: null, bepul_gacha: null, yopiq: false };
  let m = muddatlar.get(login);
  if (!m || Date.now() - m.vaqt > KESH_MS) {
    await proTayyor;
    const r = await queryOne<{ oxiri: string | null }>(`SELECT GREATEST(${OXIRI("$1", "FALSE")}, to_char(${PRO_OXIRI} $1), 'YYYY-MM-DD')) AS oxiri`, [login]);
    const kun = uzDateStr();
    // To'lovi ham, bepul muddati ham tugagan: tangaga olingan Pro kuni bo'lsa shu yerda yoqiladi
    if (r && !(r.oxiri && r.oxiri >= kun) && !(s.bepul_gacha && s.bepul_gacha >= kun)) r.oxiri = (await proYoq(login)) ?? r.oxiri;
    if (muddatlar.size > 20_000) muddatlar.clear();
    muddatlar.set(login, m = { oxiri: r?.oxiri ?? null, vaqt: Date.now() });
  }
  const bugun = uzDateStr();
  return { ishlayapti: true, oxiri: m.oxiri, bepul_gacha: s.bepul_gacha, yopiq: !(s.bepul_gacha && s.bepul_gacha >= bugun) && !(m.oxiri && m.oxiri >= bugun) };
}

export interface Kim { login: string; ism: string; rol: string }
export interface Buyurtma { id: number; kim: string; oy: Oy; soni: number; summa: number; sinov: boolean; holat: "kutilmoqda" | "tolandi" | "bekor"; usul: string }
export const USTUN = "id, kim, oy, soni, summa, sinov, holat, usul";

export async function buyurtmaOch(kim: Kim, maktab: number, loginlar: string[], oy: unknown, sinov: boolean): Promise<Buyurtma> {
  if (!OYLAR.includes(oy as Oy)) throw new Refusal(400, "Muddatni tanlang: 3 oy, 6 oy yoki 1 yil");
  const { narxlar } = await sozlama();
  return inTransaction(async (tx) => {
    const [b] = await tx<Buyurtma>(
      `INSERT INTO tolov_buyurtmalar (maktab_id, kim, kim_ism, kim_rol, oy, soni, summa, sinov) VALUES ($1, $2, $3, $4, $5, $6, $7, $8) RETURNING ${USTUN}`,
      [maktab, kim.login, kim.ism, kim.rol, oy, loginlar.length, narxlar[oy as Oy] * loginlar.length, sinov]);
    await tx("INSERT INTO tolov_oquvchilar (buyurtma, login) SELECT $1, unnest($2::text[])", [b!.id, loginlar]);
    return b!;
  });
}

/** Pul tushdi: har bir o'quvchining muddati oxiridan davom etadi. Qayta chaqirilsa hech narsa o'zgarmaydi */
export async function tolandi(tx: Db, id: number, usul: string): Promise<boolean> {
  const [b] = await tx<Buyurtma>(`SELECT ${USTUN} FROM tolov_buyurtmalar WHERE id = $1 FOR UPDATE`, [id]);
  if (!b) throw new Refusal(404, "Buyurtma topilmadi");
  if (b.holat === "tolandi") return false;
  if (b.holat === "bekor") throw new Refusal(409, "Bu buyurtma bekor qilingan");
  const bolalar = await tx<{ login: string }>("SELECT login FROM tolov_oquvchilar WHERE buyurtma = $1 ORDER BY login", [id]);
  // Ikki kishi bir vaqtda bitta bola uchun to'lasa, ikkinchisining davri birinchisidan keyin boshlanadi
  for (const { login } of bolalar) await tx("SELECT pg_advisory_xact_lock(hashtext('tolov:' || $1))", [login]);
  const { bepul_gacha } = await sozlama();
  await proTayyor;
  const bugun = uzDateStr(), eng = !b.sinov && bepul_gacha && bepul_gacha >= bugun ? addDays(bepul_gacha, 1) : bugun;
  await tx(
    `UPDATE tolov_oquvchilar t SET boshi = d.boshi, oxiri = (d.boshi + make_interval(months => $2) - INTERVAL '1 day')::date
       FROM (SELECT x.login, GREATEST($3::date, ${b.sinov ? "NULL::date" : `${PRO_OXIRI} x.login) + 1`}, (SELECT MAX(q.oxiri) + 1 FROM tolov_oquvchilar q JOIN tolov_buyurtmalar p ON p.id = q.buyurtma
               WHERE q.login = x.login AND p.holat = 'tolandi' AND p.sinov = $4)) AS boshi FROM tolov_oquvchilar x WHERE x.buyurtma = $1) d
      WHERE t.buyurtma = $1 AND t.login = d.login`, [id, b.oy, eng, b.sinov]);
  await tx("UPDATE tolov_buyurtmalar SET holat = 'tolandi', tolandi = NOW(), usul = $2 WHERE id = $1", [id, usul]);
  return true;
}

/** To'lovdan keyin: kesh tozalanadi, ulangan ota-onaga kim qancha muddatga to'lagani aytiladi (naqd bergan bo'lsa ham bilib turadi) */
export async function tolandiXabari(id: number): Promise<void> {
  keshniTozala();
  const bolalar = await query<{ login: string; oxiri: string; oy: number; kim_ism: string; kim_rol: string; sinov: boolean }>(
    `SELECT q.login, to_char(q.oxiri, 'YYYY-MM-DD') AS oxiri, b.oy, b.kim_ism, b.kim_rol, b.sinov FROM tolov_oquvchilar q JOIN tolov_buyurtmalar b ON b.id = q.buyurtma WHERE b.id = $1`, [id]);
  for (const b of bolalar) {
    if (b.sinov) return;
    try {
      const { ism, telegramlar } = await otaOnaTelegramlari(b.login);
      if (!telegramlar.length) continue;
      const L = tilda(await oquvchiTili(b.login)), kim = b.kim_rol === "ota-ona" ? "" : L(`\nTo'ladi: ${esc(b.kim_ism)}`, `\nОплатил(а): ${esc(b.kim_ism)}`);
      for (const t of telegramlar) await sendToChat(t, L(`✅ ${esc(ism)}: ${b.oy} oy uchun to'landi, ${dotDate(b.oxiri)} gacha ochiq.${kim}`, `✅ ${esc(ism)}: оплачено на ${b.oy} мес., открыто до ${dotDate(b.oxiri)}.${kim}`));
    } catch (err) { logger.warn({ err }, "To'lov xabari ketmadi"); }
  }
}
