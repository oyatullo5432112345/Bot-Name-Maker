// Jadvallar server ishga tushganda tekshiriladi (idempotent). migrations/051_mezon.sql va 073_mezon_chorak.sql bilan bir xil.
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
DO $$ BEGIN -- 3-maktab BSB va CHSB tizimiga bir marta o'tkaziladi (keyin rahbariyat o'zgartirsa, qaytib yoqilmaydi)
  IF to_regclass('mezon_chorak') IS NULL THEN
    UPDATE maktablar SET mezon_dan = 5 WHERE id = 3 AND mezon_dan IS NULL;
  END IF;
END $$;
CREATE TABLE IF NOT EXISTS mezon_chorak (
  login     TEXT        NOT NULL,
  fan       TEXT        NOT NULL,
  yil       SMALLINT    NOT NULL,
  chorak    SMALLINT    NOT NULL CHECK (chorak BETWEEN 1 AND 4),
  baho      SMALLINT    CHECK (baho BETWEEN 2 AND 5),
  sababsiz  SMALLINT    NOT NULL DEFAULT 0,
  sababli   SMALLINT    NOT NULL DEFAULT 0,
  kech      SMALLINT    NOT NULL DEFAULT 0,
  boshqa    SMALLINT    NOT NULL DEFAULT 0,
  yangilandi TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  PRIMARY KEY (login, yil, chorak, fan)
);
`).then(() => undefined).catch((err) => logger.error({ err }, "BSB va CHSB jadvallarini yaratishda xato"));
