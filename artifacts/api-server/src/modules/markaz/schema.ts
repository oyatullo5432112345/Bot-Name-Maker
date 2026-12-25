// O'quv markazlari jadvallari: server ishga tushganda tekshiriladi. migrations/058_oquv_markaz.sql bilan bir xil.
import { query } from "../../lib/db.js";
import { logger } from "../../lib/logger.js";

export const markazTayyor = query(`
CREATE TABLE IF NOT EXISTS oquv_markazlar (
  id          UUID        PRIMARY KEY DEFAULT gen_random_uuid(),
  nom         TEXT        NOT NULL,
  manzil      TEXT        NOT NULL DEFAULT '',
  telefon     TEXT        NOT NULL DEFAULT '',
  platforma   TEXT        NOT NULL DEFAULT '',
  lat         DOUBLE PRECISION,
  lng         DOUBLE PRECISION,
  token_hash  TEXT        UNIQUE,
  faol        BOOLEAN     NOT NULL DEFAULT TRUE,
  signal      TIMESTAMPTZ,
  yaratildi   TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE TABLE IF NOT EXISTS kurs_yozilish (
  id          UUID        PRIMARY KEY DEFAULT gen_random_uuid(),
  markaz_id   UUID        NOT NULL REFERENCES oquv_markazlar(id),
  login       TEXT        NOT NULL,
  kod         TEXT        NOT NULL,
  fan         TEXT        NOT NULL DEFAULT '',
  kunlar      INT[]       NOT NULL,
  boshlanish  TEXT        NOT NULL,
  tugash      TEXT        NOT NULL,
  yaratildi   TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  bekor       TIMESTAMPTZ,
  UNIQUE (markaz_id, kod)
);
CREATE INDEX IF NOT EXISTS kurs_yozilish_login ON kurs_yozilish (login) WHERE bekor IS NULL;
CREATE TABLE IF NOT EXISTS kurs_davomat (
  yozilish_id UUID        NOT NULL REFERENCES kurs_yozilish(id),
  sana        DATE        NOT NULL,
  keldi       TIMESTAMPTZ,
  ketdi       TIMESTAMPTZ,
  tugash      TEXT,
  PRIMARY KEY (yozilish_id, sana)
);
CREATE INDEX IF NOT EXISTS kurs_davomat_sana ON kurs_davomat (sana);
-- Birinchi markaz: joyi va telefoni o'z saytidan (registan-edu.uz/fargona)
INSERT INTO oquv_markazlar (id, nom, manzil, telefon, platforma)
VALUES ('5e0f7a52-1c1b-4d57-9b52-7e6f0a2d9c01', 'Registon, Farg''ona', 'Farg''ona shahri, Terakmozor ko''chasi, Istiqlol restorani oldida', '+998 93 900 27 00', 'Edu Tizim')
ON CONFLICT (id) DO NOTHING;
`).catch((err) => logger.error({ err }, "O'quv markazlari jadvallarini yaratishda xato"));
