// Maktab obunasi (PRO). pro_until = NULL — cheksiz. Yangi maktab 1 oy bepul oladi, admin uzaytiradi.
import { query, queryOne } from "../../lib/db.js";

// Ustunlar server ishga tushganda qo'shiladi (idempotent — Render'da migratsiya avtomatik yurmaydi)
void query(`ALTER TABLE maktablar ADD COLUMN IF NOT EXISTS pro_until TIMESTAMPTZ;
ALTER TABLE maktablar ADD COLUMN IF NOT EXISTS deleted_at TIMESTAMPTZ;
ALTER TABLE maktablar ADD COLUMN IF NOT EXISTS ikki_smena BOOLEAN NOT NULL DEFAULT FALSE;`)
  .catch(() => { /* jadval hali yo'q bo'lsa migratsiya yaratadi */ });

export interface SubInfo { pro_until: string | null; active: boolean; days_left: number | null; warn: boolean }

export function subInfo(proUntil: string | null): SubInfo {
  if (!proUntil) return { pro_until: null, active: true, days_left: null, warn: false };
  const until = new Date(proUntil);
  const ms = until.getTime() - Date.now();
  const days = Math.ceil(ms / 86_400_000);
  return { pro_until: until.toISOString(), active: ms > 0, days_left: days, warn: ms > 0 && days <= 3 };
}

/** Maktab obunasi faolmi (Face ID shu bilan qulflanadi). null — admin, cheklanmaydi. */
export async function schoolActive(mid: number | null): Promise<boolean> {
  if (mid === null) return true;
  const r = await queryOne<{ pro_until: string | null; deleted_at: string | null }>(
    "SELECT pro_until, deleted_at FROM maktablar WHERE id = $1", [mid],
  ).catch(() => null);
  if (!r || r.deleted_at) return false;
  return subInfo(r.pro_until).active;
}
