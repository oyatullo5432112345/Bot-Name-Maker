// Maktab ochiqmi: arxivga o'tkazilgan maktabda Face ID va turniket belgi qabul qilmaydi. To'lov bunga ta'sir qilmaydi (modules/tolov).
import { query, queryOne } from "../../lib/db.js";

// Ustunlar server ishga tushganda qo'shiladi (idempotent — Render'da migratsiya avtomatik yurmaydi)
void query(`ALTER TABLE maktablar ADD COLUMN IF NOT EXISTS deleted_at TIMESTAMPTZ;
ALTER TABLE maktablar ADD COLUMN IF NOT EXISTS ikki_smena BOOLEAN NOT NULL DEFAULT FALSE;`)
  .catch(() => { /* jadval hali yo'q bo'lsa migratsiya yaratadi */ });

/** null — admin, cheklanmaydi */
export async function schoolActive(mid: number | null): Promise<boolean> {
  if (mid === null) return true;
  const r = await queryOne<{ deleted_at: string | null }>("SELECT deleted_at FROM maktablar WHERE id = $1", [mid]).catch(() => null);
  return !!r && !r.deleted_at;
}
