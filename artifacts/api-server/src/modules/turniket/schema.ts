// Turniket jadvallari: server ishga tushganda tekshiriladi (idempotent).
import { query } from "../../lib/db.js";
import { logger } from "../../lib/logger.js";

// migrations/026_turniket.sql, 027_planshet.sql va 034_turniket_davomat.sql bilan bir xil
const SCHEMA = `
ALTER TABLE maktablar ADD COLUMN IF NOT EXISTS turniket_bor BOOLEAN NOT NULL DEFAULT FALSE;
ALTER TABLE maktablar ADD COLUMN IF NOT EXISTS planshet_bor BOOLEAN;
CREATE TABLE IF NOT EXISTS turniket_qurilmalar (
  id             UUID        PRIMARY KEY DEFAULT gen_random_uuid(),
  maktab_id      INT         NOT NULL,
  nom            TEXT        NOT NULL,
  yonalish       TEXT        NOT NULL DEFAULT 'ikkala',
  token_hash     TEXT        NOT NULL UNIQUE,
  faol           BOOLEAN     NOT NULL DEFAULT TRUE,
  oxirgi_signal  TIMESTAMPTZ,
  oxirgi_hodisa  TIMESTAMPTZ,
  created_at     TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS idx_turniket_qurilmalar_maktab ON turniket_qurilmalar (maktab_id);
CREATE TABLE IF NOT EXISTS turniket_hodisalar (
  id           BIGSERIAL   PRIMARY KEY,
  qurilma_id   UUID        NOT NULL,
  maktab_id    INT         NOT NULL,
  tur          TEXT        NOT NULL DEFAULT 'nomalum',
  heartbeat    BOOLEAN     NOT NULL DEFAULT FALSE,
  shaxs        TEXT        NOT NULL DEFAULT '',
  tashqi_id    TEXT        NOT NULL DEFAULT '',
  vaqt         TIMESTAMPTZ NOT NULL,
  qabul_vaqti  TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  format       TEXT        NOT NULL DEFAULT '',
  xato         TEXT        NOT NULL DEFAULT '',
  xom          TEXT        NOT NULL DEFAULT ''
);
CREATE INDEX IF NOT EXISTS idx_turniket_hodisalar_qurilma ON turniket_hodisalar (qurilma_id, id DESC);
CREATE UNIQUE INDEX IF NOT EXISTS uq_turniket_hodisa ON turniket_hodisalar (qurilma_id, tashqi_id, vaqt) WHERE tashqi_id <> '';
ALTER TABLE maktablar ADD COLUMN IF NOT EXISTS turniket_davomat BOOLEAN NOT NULL DEFAULT FALSE;
ALTER TABLE turniket_hodisalar ADD COLUMN IF NOT EXISTS natija TEXT NOT NULL DEFAULT '';
CREATE TABLE IF NOT EXISTS turniket_raqamlar (
  maktab_id  INT         NOT NULL,
  raqam      INT         NOT NULL,
  login      TEXT        NOT NULL,
  berildi    TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  PRIMARY KEY (maktab_id, raqam),
  UNIQUE (maktab_id, login)
);
`;
export const tayyor = query(SCHEMA).catch((err) => logger.error({ err }, "Turniket jadvallarini yaratishda xato"));
