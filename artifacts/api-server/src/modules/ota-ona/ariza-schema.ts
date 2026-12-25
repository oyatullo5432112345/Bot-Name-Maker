// Jadval server ishga tushganda tekshiriladi (idempotent). migrations/032_ariza.sql va 052_ariza_tasdiq.sql bilan bir xil.
import { query } from "../../lib/db.js";
import { logger } from "../../lib/logger.js";

export const arizaTayyor = query(`
CREATE TABLE IF NOT EXISTS kelmaslik_arizalari (
  id          UUID        PRIMARY KEY DEFAULT gen_random_uuid(),
  login       TEXT        NOT NULL,
  maktab_id   INT         NOT NULL,
  boshi       DATE        NOT NULL,
  oxiri       DATE        NOT NULL,
  sabab       TEXT        NOT NULL,
  holat       TEXT        NOT NULL DEFAULT 'kutilmoqda' CHECK (holat IN ('kutilmoqda', 'tasdiqlandi', 'rad', 'bekor')),
  javob       TEXT        NOT NULL DEFAULT '',
  qaror_kim   TEXT        NOT NULL DEFAULT '',
  qaror_vaqti TIMESTAMPTZ,
  yuborildi   TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS kelmaslik_arizalari_bola ON kelmaslik_arizalari (login, yuborildi DESC);
CREATE INDEX IF NOT EXISTS kelmaslik_arizalari_maktab ON kelmaslik_arizalari (maktab_id, holat, yuborildi DESC);
ALTER TABLE kelmaslik_arizalari
  ADD COLUMN IF NOT EXISTS tur        TEXT NOT NULL DEFAULT 'boshqa',
  ADD COLUMN IF NOT EXISTS bosqich    TEXT NOT NULL DEFAULT 'sinf',
  ADD COLUMN IF NOT EXISTS sinf_kim   TEXT NOT NULL DEFAULT '',
  ADD COLUMN IF NOT EXISTS sinf_vaqti TIMESTAMPTZ,
  ADD COLUMN IF NOT EXISTS hujjat     BYTEA,
  ADD COLUMN IF NOT EXISTS tekshiruv  TEXT NOT NULL DEFAULT '',
  ADD COLUMN IF NOT EXISTS qr         TEXT NOT NULL DEFAULT '',
  ADD COLUMN IF NOT EXISTS chek       TEXT NOT NULL DEFAULT '';
CREATE INDEX IF NOT EXISTS kelmaslik_arizalari_chek ON kelmaslik_arizalari (chek) WHERE chek <> '';
`).catch((err) => logger.error({ err }, "Arizalar jadvalini yaratishda xato"));
