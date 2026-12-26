// Face ID ishlaydigan qurilmalar ro'yxati va maktabdagi qurilmalar soni. Kiosk kamerasi ochilganda o'zi yoziladi.
import { query } from "../../lib/db.js";
import { logger } from "../../lib/logger.js";
import { tayyor as turniketTayyor } from "../turniket/schema.js";
import { tayyor as kameraTayyor } from "./koprik.js";

// migrations/065_face_qurilmalar.sql bilan bir xil
const jadval = query(`
CREATE TABLE IF NOT EXISTS face_qurilmalar (
  maktab_id  INT         NOT NULL,
  id         TEXT        NOT NULL,
  nom        TEXT        NOT NULL DEFAULT '',
  tur        TEXT        NOT NULL DEFAULT '',
  yashirin   BOOLEAN     NOT NULL DEFAULT FALSE,
  oxirgi     TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  PRIMARY KEY (maktab_id, id)
);`).catch((err) => logger.error({ err }, "Face ID qurilmalari jadvalini yaratishda xato"));
export const qurilmaTayyor = Promise.all([jadval, turniketTayyor, kameraTayyor]);

const FAOL = "NOT q.yashirin AND q.oxirgi > NOW() - INTERVAL '30 days'"; // bir martalik sinov telefoni bir oydan keyin sanalmaydi

/** `m` — maktablar. Face ID: planshetlar va turniketlar. Admin "bor" deb belgilagan bo'lsa kamida bitta, "yo'q" desa planshet sanalmaydi */
export const qurilmaSoni = (planshetBor: string) => `
  ((CASE WHEN m.planshet_bor IS FALSE THEN 0 ELSE GREATEST((${planshetBor})::int, (SELECT COUNT(*)::int FROM face_qurilmalar q WHERE q.maktab_id = m.id AND ${FAOL})) END)
   + GREATEST(m.turniket_bor::int, (SELECT COUNT(*)::int FROM turniket_qurilmalar t WHERE t.maktab_id = m.id AND t.faol)))::int AS faceid_soni,
  (SELECT COALESCE(SUM(jsonb_array_length(k.kameralar)), 0)::int FROM kuzatuv_kopriklar k WHERE k.maktab_id = m.id AND k.faol) AS kamera_soni`;

export function qurilmaBelgila(mid: number, id: string, tur: string): void {
  void jadval.then(() => query(
    `INSERT INTO face_qurilmalar (maktab_id, id, tur) VALUES ($1, $2, $3)
     ON CONFLICT (maktab_id, id) DO UPDATE SET tur = EXCLUDED.tur, oxirgi = NOW()`, [mid, id, tur]))
    .catch((err) => logger.error({ err }, "Face ID qurilmasi yozilmadi"));
}

export interface FaceQurilma { id: string; nom: string; tur: string; yashirin: boolean }
export async function faceQurilmalar(mid: number): Promise<FaceQurilma[]> {
  await jadval;
  return query<FaceQurilma>("SELECT q.id, q.nom, q.tur, q.yashirin FROM face_qurilmalar q WHERE q.maktab_id = $1 AND q.oxirgi > NOW() - INTERVAL '30 days' ORDER BY q.nom = '', q.nom, q.id", [mid]);
}

/** nom null: ro'yxatdan olinadi. Qayta nom berilsa, yana chiqadi */
export async function qurilmaTahrir(mid: number, id: string, nom: string | null): Promise<boolean> {
  await jadval;
  return (await query("UPDATE face_qurilmalar SET nom = COALESCE($3, nom), yashirin = $3::text IS NULL WHERE maktab_id = $1 AND id = $2 RETURNING id", [mid, id, nom])).length > 0;
}
