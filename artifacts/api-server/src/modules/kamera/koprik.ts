// Kuzatuv kameralari dasturi (ko'prik): maktab kompyuteridagi kamera-dastur/ shu kalit bilan ulanadi.
// Bazada faqat kalitning izi va kamera nomlari turadi. Davomatga aloqasi yo'q.
import { query } from "../../lib/db.js";
import { logger } from "../../lib/logger.js";
import { tokenHash } from "../turniket/token.js";

/** Saytda berilgan nomlar: kamera id -> nom */
export type Nomlar = Record<string, string>;
export interface KoprikKamera { id: string; nom: string; ptz: boolean; aniq: boolean; /** Dasturda yozilgan nomi; `nom` esa saytda berilgani bo'lsa, o'sha */ asl: string }
const MAX_KAMERA = 64;

// migrations/063_kuzatuv_kameralari.sql va 064_kamera_nomlari.sql bilan bir xil
export const tayyor = query(`
CREATE TABLE IF NOT EXISTS kuzatuv_kopriklar (
  id            UUID        PRIMARY KEY DEFAULT gen_random_uuid(),
  maktab_id     INT         NOT NULL,
  nom           TEXT        NOT NULL,
  token_hash    TEXT        NOT NULL UNIQUE,
  faol          BOOLEAN     NOT NULL DEFAULT TRUE,
  versiya       TEXT        NOT NULL DEFAULT '',
  kameralar     JSONB       NOT NULL DEFAULT '[]'::jsonb,
  oxirgi_aloqa  TIMESTAMPTZ,
  created_at    TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS idx_kuzatuv_kopriklar_maktab ON kuzatuv_kopriklar (maktab_id);
ALTER TABLE kuzatuv_kopriklar ADD COLUMN IF NOT EXISTS nomlar JSONB NOT NULL DEFAULT '{}'::jsonb;
`).catch((err) => logger.error({ err }, "Kamera jadvalini yaratishda xato"));

export async function koprikTop(token: string): Promise<{ id: string; maktab_id: number; maktab: string; nomlar: Nomlar } | null> {
  if (token.length < 20 || token.length > 200) return null;
  await tayyor;
  const [k] = await query<{ id: string; maktab_id: number; maktab: string; nomlar: Nomlar }>(
    `SELECT k.id, k.maktab_id, k.nomlar, m.nom AS maktab FROM kuzatuv_kopriklar k JOIN maktablar m ON m.id = k.maktab_id AND m.deleted_at IS NULL
      WHERE k.token_hash = $1 AND k.faol`, [tokenHash(token)]);
  return k ?? null;
}

/** Dastur yuborgan ro'yxat: faqat nomi va imkoniyatlari olinadi */
export function royxatOl(v: unknown, nomlar: Nomlar): KoprikKamera[] {
  const bor = new Map<string, KoprikKamera>();
  for (const x of Array.isArray(v) ? v.slice(0, MAX_KAMERA) : []) {
    const { id, nom, ptz, aniq } = (x ?? {}) as Record<string, unknown>;
    if (typeof id !== "string" || !/^[\w-]{4,40}$/.test(id)) continue;
    const asl = String(nom ?? "").trim().slice(0, 40) || "Kamera";
    bor.set(id, { id, asl, nom: nomlar[id] || asl, ptz: ptz === true, aniq: aniq === true });
  }
  return [...bor.values()];
}

export function aloqadaBelgila(id: string, kameralar: KoprikKamera[], versiya: string): void {
  void query("UPDATE kuzatuv_kopriklar SET oxirgi_aloqa = NOW(), kameralar = $2::jsonb, versiya = $3 WHERE id = $1", [id, JSON.stringify(kameralar.map(({ asl, ...k }) => ({ ...k, nom: asl }))), versiya])
    .catch((err) => logger.error({ err }, "Kamera dasturi holati yozilmadi"));
}

/** Kamera saytda shu belgi bilan yuradi: kompyuter belgisi va dasturdagi id */
export const kameraId = (koprik: string, kamera: string) => `${koprik.slice(0, 8)}-${kamera}`;

export interface SaytKamera { id: string; nom: string; ptz: boolean }
/** Maktabning hamma kameralari, hozir ulanmaganlari ham. Hech narsa o'rnatilmagan bo'lsa null */
export async function maktabKameralari(mid: number): Promise<SaytKamera[] | null> {
  await tayyor;
  const l = await query<{ id: string; kameralar: SaytKamera[]; nomlar: Nomlar }>(
    "SELECT id, kameralar, nomlar FROM kuzatuv_kopriklar WHERE maktab_id = $1 AND faol ORDER BY created_at", [mid]);
  return l.length ? l.flatMap((k) => k.kameralar.map((c) => ({ id: kameraId(k.id, c.id), nom: k.nomlar[c.id] || c.nom, ptz: c.ptz }))) : null;
}

/** Bo'sh nom: dasturdagi nomiga qaytadi. Kamera topilmasa null */
export async function nomBer(mid: number, id: string, nom: string): Promise<string | null> {
  await tayyor;
  const [k] = await query<{ kameralar: SaytKamera[] }>(
    `UPDATE kuzatuv_kopriklar SET nomlar = CASE WHEN $4 = '' THEN nomlar - $3 ELSE nomlar || jsonb_build_object($3::text, $4::text) END
      WHERE maktab_id = $1 AND left(id::text, 8) = $2 AND kameralar @> jsonb_build_array(jsonb_build_object('id', $3::text)) RETURNING kameralar`,
    [mid, id.slice(0, 8), id.slice(9), nom]);
  return k ? nom || k.kameralar.find((c) => c.id === id.slice(9))!.nom : null;
}
