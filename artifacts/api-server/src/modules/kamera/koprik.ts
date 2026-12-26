// Kuzatuv kameralari dasturi (ko'prik): maktab kompyuteridagi kamera-dastur/ shu kalit bilan ulanadi.
// Bazada faqat kalitning izi va kamera nomlari turadi. Davomatga aloqasi yo'q.
import { query } from "../../lib/db.js";
import { logger } from "../../lib/logger.js";
import { tokenHash } from "../turniket/token.js";

export interface KoprikKamera { id: string; nom: string; ptz: boolean; aniq: boolean }
const MAX_KAMERA = 64;

// migrations/063_kuzatuv_kameralari.sql bilan bir xil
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
`).catch((err) => logger.error({ err }, "Kamera jadvalini yaratishda xato"));

export async function koprikTop(token: string): Promise<{ id: string; maktab_id: number; maktab: string } | null> {
  if (token.length < 20 || token.length > 200) return null;
  await tayyor;
  const [k] = await query<{ id: string; maktab_id: number; maktab: string }>(
    `SELECT k.id, k.maktab_id, m.nom AS maktab FROM kuzatuv_kopriklar k JOIN maktablar m ON m.id = k.maktab_id AND m.deleted_at IS NULL
      WHERE k.token_hash = $1 AND k.faol`, [tokenHash(token)]);
  return k ?? null;
}

/** Dastur yuborgan ro'yxat: faqat nomi va imkoniyatlari olinadi */
export function royxatOl(v: unknown): KoprikKamera[] {
  const bor = new Map<string, KoprikKamera>();
  for (const x of Array.isArray(v) ? v.slice(0, MAX_KAMERA) : []) {
    const { id, nom, ptz, aniq } = (x ?? {}) as Record<string, unknown>;
    if (typeof id !== "string" || !/^[\w-]{4,40}$/.test(id)) continue;
    bor.set(id, { id, nom: String(nom ?? "").trim().slice(0, 40) || "Kamera", ptz: ptz === true, aniq: aniq === true });
  }
  return [...bor.values()];
}

export function aloqadaBelgila(id: string, kameralar: KoprikKamera[], versiya: string): void {
  void query("UPDATE kuzatuv_kopriklar SET oxirgi_aloqa = NOW(), kameralar = $2::jsonb, versiya = $3 WHERE id = $1", [id, JSON.stringify(kameralar), versiya])
    .catch((err) => logger.error({ err }, "Kamera dasturi holati yozilmadi"));
}
