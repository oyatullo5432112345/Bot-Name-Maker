// Har bir Face ID (va turniket) o'tishi: davomatda faqat birinchi kelish va oxirgi ketish turadi, bu yerda hammasi.
// migrations/062_face_otishlar.sql bilan bir xil. Bir odamga kuniga bitta qator, vaqt ikki marta yozilmaydi.
import { query } from "../../lib/db.js";
import { logger } from "../../lib/logger.js";
import type { FacePerson } from "./people.js";

export type OtishTuri = "keldi" | "ketdi" | "kirish" | "chiqish" | "";
export interface Otish { vaqt: string; tur: OtishTuri }

const tayyor = query(`CREATE TABLE IF NOT EXISTS face_otishlar (
  login     TEXT  NOT NULL,
  sana      DATE  NOT NULL,
  maktab_id INT   NOT NULL,
  otishlar  JSONB NOT NULL DEFAULT '{}'::jsonb,
  PRIMARY KEY (login, sana)
)`).catch((err) => logger.error({ err }, "O'tishlar jadvalini yaratishda xato"));

/** Yozilmasa ham davomat to'xtamaydi. Qayta yuborilgan belgi birinchi yozilgan turini saqlaydi */
export async function otishYoz(p: Pick<FacePerson, "login" | "maktab_id">, ms: number, tur: OtishTuri): Promise<void> {
  try {
    await tayyor;
    const iso = new Date(ms + 5 * 3_600_000).toISOString(); // Toshkent = UTC+5
    await query(
      `INSERT INTO face_otishlar AS o (login, sana, maktab_id, otishlar) VALUES ($1, $2::date, $3, jsonb_build_object($4::text, $5::text))
       ON CONFLICT (login, sana) DO UPDATE SET otishlar = EXCLUDED.otishlar || o.otishlar`,
      [p.login, iso.slice(0, 10), p.maktab_id, iso.slice(11, 19), tur]);
  } catch (err) { logger.warn({ err }, "O'tish yozilmadi"); }
}

const tartibla = (o: Record<string, OtishTuri>): Otish[] =>
  Object.entries(o).sort(([a], [b]) => (a < b ? -1 : 1)).map(([vaqt, tur]) => ({ vaqt: vaqt.slice(0, 5), tur }));

/** Maktabning bir kundagi o'tishlari, login bo'yicha */
export async function kunOtishlari(mid: number, sana: string): Promise<Map<string, Otish[]>> {
  await tayyor;
  const rows = await query<{ login: string; otishlar: Record<string, OtishTuri> }>(
    "SELECT login, otishlar FROM face_otishlar WHERE maktab_id = $1 AND sana = $2::date", [mid, sana]);
  return new Map(rows.map((r) => [r.login, tartibla(r.otishlar)]));
}

/** Bir odamning kunlari, sana bo'yicha */
export async function odamOtishlari(login: string, from: string, to: string): Promise<Map<string, Otish[]>> {
  await tayyor;
  const rows = await query<{ sana: string; otishlar: Record<string, OtishTuri> }>(
    "SELECT sana::text, otishlar FROM face_otishlar WHERE login = $1 AND sana BETWEEN $2::date AND $3::date", [login, from, to]);
  return new Map(rows.map((r) => [r.sana, tartibla(r.otishlar)]));
}

/** "07:52 keldi, 10:15, 13:31 ketdi" */
export const otishMatni = (l: Otish[]) => l.map((o) => (o.tur ? `${o.vaqt} ${o.tur}` : o.vaqt)).join(", ");
