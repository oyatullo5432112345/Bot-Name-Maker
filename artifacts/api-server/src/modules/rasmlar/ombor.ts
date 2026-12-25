// Profil va sinf suratlari ombori. Ega: o'quvchida login, xodimda staff.id, sinfda classes.id.
import { randomBytes } from "node:crypto";
import { query } from "../../lib/db.js";
import { logger } from "../../lib/logger.js";
import { Refusal } from "../../lib/reply-error.js";

export type Tur = "oquvchi" | "xodim" | "sinf";

// migrations/039_rasmlar.sql bilan bir xil
export const tayyor = query(`CREATE TABLE IF NOT EXISTS rasmlar (
  kalit       TEXT        PRIMARY KEY,
  tur         TEXT        NOT NULL CHECK (tur IN ('oquvchi', 'xodim', 'sinf')),
  ega         TEXT        NOT NULL,
  maktab_id   INT,
  mime        TEXT        NOT NULL,
  data        BYTEA       NOT NULL,
  yangilandi  TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (tur, ega)
)`).catch((err) => logger.error({ err }, "rasmlar jadvalini yaratishda xato"));

/** Faylning o'zi rasmmi: nomi yoki yuborilgan turiga ishonilmaydi */
export function rasmTuri(b: Buffer): string | null {
  if (b.length > 3 && b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff) return "image/jpeg";
  if (b.length > 12 && b.toString("latin1", 0, 4) === "RIFF" && b.toString("latin1", 8, 12) === "WEBP") return "image/webp";
  return null;
}

/** So'rovdagi `rasm` (data URL) ni o'qiydi va tekshiradi */
export function rasmOqi(body: unknown, engKatta: number): { b: Buffer; mime: string } {
  const rasm = (body as { rasm?: unknown } | undefined)?.rasm;
  if (typeof rasm !== "string") throw new Refusal(400, "Surat yuborilmadi");
  const b = Buffer.from(rasm.replace(/^data:[^,]*,/, ""), "base64");
  if (b.length > engKatta) throw new Refusal(400, "Surat juda katta, boshqasini tanlang");
  const mime = rasmTuri(b);
  if (!mime) throw new Refusal(400, "Bu fayl surat emas");
  return { b, mime };
}

/** Surat almashganda kalit ham yangilanadi: eski manzil o'sha zahoti ishlamay qoladi */
export async function saqla(tur: Tur, ega: string, maktab: number | null, body: unknown, engKatta: number): Promise<string> {
  const { b, mime } = rasmOqi(body, engKatta);
  await tayyor;
  const kalit = randomBytes(16).toString("base64url");
  await query(
    `INSERT INTO rasmlar (kalit, tur, ega, maktab_id, mime, data) VALUES ($1, $2, $3, $4, $5, $6)
     ON CONFLICT (tur, ega) DO UPDATE SET kalit = EXCLUDED.kalit, maktab_id = EXCLUDED.maktab_id, mime = EXCLUDED.mime,
       data = EXCLUDED.data, yangilandi = NOW()`, [kalit, tur, ega, maktab, mime, b]);
  return kalit;
}

export async function olibTashla(tur: Tur, ega: string): Promise<void> {
  await tayyor;
  await query("DELETE FROM rasmlar WHERE tur = $1 AND ega = $2", [tur, ega]);
}

/** O'quvchi, xodim yoki sinf o'chirilganda uning surati ham qolmaydi. Arxivdagilarniki saqlanadi */
export function egasizlarniOchir(): void {
  void tayyor.then(() => query(`DELETE FROM rasmlar r WHERE
       (r.tur = 'oquvchi' AND NOT EXISTS (SELECT 1 FROM users u WHERE u.login = r.ega) AND NOT EXISTS (SELECT 1 FROM arxiv a WHERE a.tur = 'oquvchi' AND a.qator->>'login' = r.ega))
    OR (r.tur = 'sinf' AND NOT EXISTS (SELECT 1 FROM classes c WHERE c.id::text = r.ega)
        AND NOT EXISTS (SELECT 1 FROM oquv_yili_otish o WHERE o.nusxa->'sinflar' @> jsonb_build_array(jsonb_build_object('id', r.ega)))
        AND NOT EXISTS (SELECT 1 FROM sinf_kochirish k WHERE k.nusxa->'sinf' @> jsonb_build_array(jsonb_build_object('id', r.ega))))
    OR (r.tur = 'xodim' AND r.maktab_id IS NOT NULL AND NOT EXISTS (SELECT 1 FROM staff s WHERE s.id::text = r.ega) AND NOT EXISTS (SELECT 1 FROM arxiv a WHERE a.id::text = r.ega))`))
    .catch((err) => logger.error({ err }, "egasiz suratlarni o'chirishda xato"));
}
