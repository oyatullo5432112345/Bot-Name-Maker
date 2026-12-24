// Jadval server ishga tushganda tekshiriladi (idempotent). migrations/032_ariza.sql bilan bir xil.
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
`).catch((err) => logger.error({ err }, "Arizalar jadvalini yaratishda xato"));
