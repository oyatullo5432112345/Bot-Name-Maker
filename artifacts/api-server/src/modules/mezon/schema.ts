// Jadvallar server ishga tushganda tekshiriladi (idempotent). migrations/051_mezon.sql bilan bir xil.
import { query } from "../../lib/db.js";
import { logger } from "../../lib/logger.js";

export const tayyor = query(`
ALTER TABLE IF EXISTS maktablar ADD COLUMN IF NOT EXISTS mezon_dan SMALLINT;
CREATE TABLE IF NOT EXISTS mezon_ishlar (
  id           UUID        PRIMARY KEY DEFAULT gen_random_uuid(),
  maktab_id    INT         NOT NULL,
  class_name   TEXT        NOT NULL,
  fan          TEXT        NOT NULL,
  yil          SMALLINT    NOT NULL,
  chorak       SMALLINT    NOT NULL CHECK (chorak BETWEEN 1 AND 4),
  tur          TEXT        NOT NULL CHECK (tur IN ('fb', 'bsb', 'loyiha', 'chsb')),
  max_ball     SMALLINT    NOT NULL CHECK (max_ball BETWEEN 1 AND 50),
  sana         DATE        NOT NULL,
  ustoz_login  TEXT        NOT NULL,
  ustoz_ism    TEXT        NOT NULL DEFAULT '',
  yaratildi    TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  ochirildi    TIMESTAMPTZ
);
CREATE INDEX IF NOT EXISTS mezon_ishlar_sinf ON mezon_ishlar (maktab_id, yil, chorak, class_name, fan);
CREATE TABLE IF NOT EXISTS mezon_ballar (
  ish_id     UUID        NOT NULL REFERENCES mezon_ishlar(id),
  login      TEXT        NOT NULL,
  ball       SMALLINT    NOT NULL CHECK (ball >= 0),
  qoyildi    TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  PRIMARY KEY (ish_id, login)
);
CREATE INDEX IF NOT EXISTS mezon_ballar_login ON mezon_ballar (login, qoyildi DESC);
`).then(() => undefined).catch((err) => logger.error({ err }, "BSB va CHSB jadvallarini yaratishda xato"));
