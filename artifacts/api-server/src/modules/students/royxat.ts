// O'quvchining jinsi, yuklangan ro'yxatlar tarixi va to'g'rilangan ismlar jadvali. migrations/042_royxat_ism.sql bilan bir xil
import { query } from "../../lib/db.js";
import { logger } from "../../lib/logger.js";

export const royxatTayyor = query(`
ALTER TABLE users ADD COLUMN IF NOT EXISTS jins TEXT NOT NULL DEFAULT '';
CREATE TABLE IF NOT EXISTS yuklangan_royxatlar (
  id          BIGSERIAL   PRIMARY KEY,
  maktab_id   INT         NOT NULL,
  fayl        TEXT        NOT NULL DEFAULT '',
  kim         TEXT        NOT NULL DEFAULT '',
  qatorlar    JSONB       NOT NULL,
  natija      JSONB       NOT NULL DEFAULT '{}',
  yuklandi    TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS yuklangan_royxatlar_maktab ON yuklangan_royxatlar (maktab_id, yuklandi DESC);
CREATE TABLE IF NOT EXISTS ism_tuzatishlar (
  id        BIGSERIAL   PRIMARY KEY,
  tur       TEXT        NOT NULL,
  login     TEXT        NOT NULL,
  eski      TEXT        NOT NULL,
  yangi     TEXT        NOT NULL,
  kim       TEXT        NOT NULL DEFAULT '',
  vaqt      TIMESTAMPTZ NOT NULL DEFAULT NOW()
);`).catch((err) => logger.error({ err }, "ro'yxat jadvallarini yaratishda xato"));
