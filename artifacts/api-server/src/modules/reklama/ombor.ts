// Adsgram reklamasi: jadvallar, sozlama va server tasdig'i kaliti
import { createHmac, timingSafeEqual } from "node:crypto";
import { query, type Db } from "../../lib/db.js";
import { logger } from "../../lib/logger.js";

// migrations/068_reklama.sql va 069_reklama_kunlik_10.sql bilan bir xil
export const tayyor: Promise<unknown> = query(`
CREATE TABLE IF NOT EXISTS reklama_korish (
  kalit       TEXT        PRIMARY KEY,
  login       TEXT        NOT NULL,
  telegram_id BIGINT      NOT NULL,
  boshlandi   TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  tugadi      TIMESTAMPTZ,
  tanga       INT         NOT NULL DEFAULT 0,
  server      BOOLEAN     NOT NULL DEFAULT FALSE
);
CREATE INDEX IF NOT EXISTS reklama_korish_login ON reklama_korish (login, boshlandi DESC);
CREATE INDEX IF NOT EXISTS reklama_korish_tg ON reklama_korish (telegram_id, boshlandi DESC);
CREATE TABLE IF NOT EXISTS reklama_sozlama (
  id         INT         PRIMARY KEY CHECK (id = 1),
  yoqilgan   BOOLEAN     NOT NULL DEFAULT FALSE,
  tanga      INT         NOT NULL DEFAULT 2 CHECK (tanga BETWEEN 1 AND 5),
  kunlik     INT         NOT NULL DEFAULT 3 CHECK (kunlik BETWEEN 1 AND 5),
  blok       TEXT,
  tasdiqladi TEXT,
  tasdiq_vaqti TIMESTAMPTZ
);
INSERT INTO reklama_sozlama (id) VALUES (1) ON CONFLICT DO NOTHING;
DO $ch$ BEGIN
  IF EXISTS (SELECT 1 FROM pg_constraint WHERE conrelid = 'reklama_sozlama'::regclass AND conname = 'reklama_sozlama_kunlik_check' AND pg_get_constraintdef(oid) NOT LIKE '%10%') THEN
    ALTER TABLE reklama_sozlama DROP CONSTRAINT reklama_sozlama_kunlik_check;
    ALTER TABLE reklama_sozlama ADD CONSTRAINT reklama_sozlama_kunlik_check CHECK (kunlik BETWEEN 1 AND 10);
    UPDATE reklama_sozlama SET tanga = 3, kunlik = 10 WHERE id = 1;
  END IF;
END $ch$;
`).catch((err: unknown) => logger.error({ err }, "reklama jadvallarini yaratishda xato"));

export interface Sozlama { yoqilgan: boolean; tanga: number; kunlik: number; blok: string | null }
export async function sozlama(db: Db = query): Promise<Sozlama> {
  await tayyor;
  const [r] = await db<Sozlama>("SELECT yoqilgan, tanga, kunlik, blok FROM reklama_sozlama WHERE id = 1");
  return r ?? { yoqilgan: false, tanga: 3, kunlik: 10, blok: null };
}

export const BUGUN = "(tugadi AT TIME ZONE 'Asia/Tashkent')::date = (NOW() AT TIME ZONE 'Asia/Tashkent')::date";
/** Bugun nechta reklama uchun tanga olgan */
export async function bugunSoni(login: string, db: Db = query): Promise<number> {
  const [r] = await db<{ n: number }>(`SELECT COUNT(*)::int AS n FROM reklama_korish WHERE login = $1 AND ${BUGUN}`, [login]);
  return r!.n;
}

// Reward URL kaliti alohida saqlanmaydi, server sirridan hisoblanadi
export const mukofotKaliti = (): string =>
  createHmac("sha256", process.env["TOKEN_SECRET"] ?? process.env["JWT_SECRET"] ?? "talim-dev-secret").update("adsgram-mukofot").digest("hex").slice(0, 40);
export function kalitTogri(k: unknown): boolean {
  const a = Buffer.from(String(k ?? "")), b = Buffer.from(mukofotKaliti());
  return a.length === b.length && timingSafeEqual(a, b);
}
