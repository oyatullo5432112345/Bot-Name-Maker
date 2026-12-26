// Jonli kuzatuv jurnali va maktab navbatchisi. Video va ovoz saqlanmaydi.
import { query } from "../../lib/db.js";
import { logger } from "../../lib/logger.js";

// migrations/025_jonli_kuzatuv.sql va 063_kuzatuv_kameralari.sql bilan bir xil
const SCHEMA = `
CREATE TABLE IF NOT EXISTS kuzatuv_sessiyalar (
  id         UUID        PRIMARY KEY DEFAULT gen_random_uuid(),
  maktab_id  INT         NOT NULL,
  kim        TEXT        NOT NULL,
  boshlandi  TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  tugadi     TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  navbatchi  TEXT        NOT NULL DEFAULT '',
  chaqirildi TIMESTAMPTZ,
  javob      TEXT        NOT NULL DEFAULT ''
);
CREATE INDEX IF NOT EXISTS idx_kuzatuv_sessiyalar_maktab ON kuzatuv_sessiyalar (maktab_id, boshlandi DESC);
CREATE TABLE IF NOT EXISTS kuzatuv_navbatchi (
  maktab_id  INT         PRIMARY KEY,
  staff_id   UUID        NOT NULL,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
ALTER TABLE kuzatuv_sessiyalar ADD COLUMN IF NOT EXISTS manba TEXT NOT NULL DEFAULT '';`;
void query(SCHEMA).catch((err) => logger.error({ err }, "Kuzatuv jadvallarini yaratishda xato"));

export type Answer = "ovoz" | "tugma" | "rad" | "javobsiz";
export interface Duty { id: string; full_name: string; telegram_id: string | null }

export async function dutyOf(mid: number): Promise<Duty | null> {
  const [d] = await query<Duty>(
    `SELECT s.id, s.full_name, s.telegram_id::text AS telegram_id
       FROM kuzatuv_navbatchi n JOIN staff s ON s.id = n.staff_id AND s.maktab_id = n.maktab_id
      WHERE n.maktab_id = $1`, [mid]);
  return d ?? null;
}

/** Kameralar orasida almashganda jurnal to'lib ketmasin: shu odam shu kamerani 2 daqiqa ichida qayta ochsa, oldingi yozuv davom etadi */
export async function openLog(mid: number, who: string, manba: string): Promise<string> {
  const [davom] = await query<{ id: string }>(
    `UPDATE kuzatuv_sessiyalar SET tugadi = NOW() WHERE id = (
       SELECT id FROM kuzatuv_sessiyalar WHERE maktab_id = $1 AND kim = $2 AND manba = $3 AND chaqirildi IS NULL AND tugadi > NOW() - INTERVAL '2 minutes' ORDER BY boshlandi DESC LIMIT 1) RETURNING id`, [mid, who, manba]);
  if (davom) return davom.id;
  const [r] = await query<{ id: string }>("INSERT INTO kuzatuv_sessiyalar (maktab_id, kim, manba) VALUES ($1, $2, $3) RETURNING id", [mid, who, manba]);
  return r!.id;
}

const quiet = (p: Promise<unknown>) => void p.catch((err) => logger.error({ err }, "Kuzatuv jurnaliga yozilmadi"));

/** Ko'rish davomida har daqiqada va oxirida: server to'satdan to'xtasa ham davomiyligi qoladi */
export const touchLog = (id: string) => quiet(query("UPDATE kuzatuv_sessiyalar SET tugadi = NOW() WHERE id = $1", [id]));
export const logCall = (id: string, duty: string) =>
  quiet(query("UPDATE kuzatuv_sessiyalar SET chaqirildi = NOW(), navbatchi = $2, javob = '' WHERE id = $1", [id, duty]));
export const logAnswer = (id: string, answer: Answer) =>
  quiet(query("UPDATE kuzatuv_sessiyalar SET javob = $2 WHERE id = $1", [id, answer]));

export const readLog = (mid: number | null) => query(
  `SELECT k.id, k.maktab_id, COALESCE(m.nom, k.maktab_id || '-maktab') AS maktab, k.kim, k.manba, k.boshlandi, k.navbatchi,
          k.chaqirildi IS NOT NULL AS chaqirildi, k.javob,
          GREATEST(0, EXTRACT(EPOCH FROM k.tugadi - k.boshlandi))::int AS soniya
     FROM kuzatuv_sessiyalar k LEFT JOIN maktablar m ON m.id = k.maktab_id
    WHERE $1::int IS NULL OR k.maktab_id = $1
    ORDER BY k.boshlandi DESC LIMIT 50`, [mid]);
