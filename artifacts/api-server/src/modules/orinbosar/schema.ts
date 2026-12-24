// Jadval server ishga tushganda tekshiriladi (idempotent). migrations/033_orinbosar.sql bilan bir xil.
import { query } from "../../lib/db.js";
import { logger } from "../../lib/logger.js";

export const tayyor = query(`
CREATE TABLE IF NOT EXISTS orinbosar_darslar (
  id            UUID        PRIMARY KEY DEFAULT gen_random_uuid(),
  maktab_id     INT         NOT NULL,
  sana          DATE        NOT NULL,
  class_id      UUID        NOT NULL,
  dars          INT         NOT NULL,
  fan           TEXT        NOT NULL,
  ustoz_id      UUID        NOT NULL,
  orinbosar_id  UUID        NOT NULL,
  belgiladi     TEXT        NOT NULL DEFAULT '',
  belgilandi    TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  bekor         TIMESTAMPTZ
);
CREATE UNIQUE INDEX IF NOT EXISTS orinbosar_bitta_dars ON orinbosar_darslar (sana, class_id, dars, ustoz_id) WHERE bekor IS NULL;
CREATE INDEX IF NOT EXISTS orinbosar_kun ON orinbosar_darslar (maktab_id, sana);
`).catch((err) => logger.error({ err }, "O'rinbosarlar jadvalini yaratishda xato"));
