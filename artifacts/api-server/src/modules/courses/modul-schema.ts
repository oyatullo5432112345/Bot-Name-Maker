// Modul jadvallari: server ishga tushganda tekshiriladi (idempotent).
import { query } from "../../lib/db.js";
import { logger } from "../../lib/logger.js";

// migrations/028_kurs_modullar.sql, 029_kurs_qulf.sql va 040_kurs_vaqt.sql bilan bir xil
const SCHEMA = `
CREATE TABLE IF NOT EXISTS kurs_modul_holat (
  login       TEXT        NOT NULL,
  modul_id    TEXT        NOT NULL,
  bosqich     INT         NOT NULL DEFAULT 0,
  togrilar    JSONB       NOT NULL DEFAULT '[]'::jsonb,
  urinish     INT         NOT NULL DEFAULT 0,
  updated_at  TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  PRIMARY KEY (login, modul_id)
);
CREATE TABLE IF NOT EXISTS kurs_modul_sertifikatlar (
  kod         TEXT        PRIMARY KEY,
  login       TEXT        NOT NULL,
  modul_id    TEXT        NOT NULL,
  modul_nom   TEXT        NOT NULL,
  kurs_rol    TEXT        NOT NULL,
  ism         TEXT        NOT NULL,
  maktab_id   INT,
  ball        INT         NOT NULL,
  jami        INT         NOT NULL,
  berilgan    TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (login, modul_id)
);
ALTER TABLE kurs_modul_holat ADD COLUMN IF NOT EXISTS xato INT NOT NULL DEFAULT 0;
ALTER TABLE kurs_modul_holat ADD COLUMN IF NOT EXISTS qulf_gacha TIMESTAMPTZ;
ALTER TABLE kurs_modul_holat ADD COLUMN IF NOT EXISTS soniya REAL NOT NULL DEFAULT 0;
ALTER TABLE kurs_modul_holat ADD COLUMN IF NOT EXISTS vaqt_belgi TIMESTAMPTZ;
`;
export const tayyor = query(SCHEMA).catch((err) => logger.error({ err }, "Kurs modullari jadvallarini yaratishda xato"));
