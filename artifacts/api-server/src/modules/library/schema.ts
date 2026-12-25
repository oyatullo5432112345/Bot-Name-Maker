// Maktabdagi qog'oz kitoblar jadvallari. migrations/061_maktab_kitoblari.sql bilan bir xil
import { query } from "../../lib/db.js";
import { logger } from "../../lib/logger.js";

export const nusxaTayyor = query(`
ALTER TABLE elib_books ADD COLUMN IF NOT EXISTS janr TEXT NOT NULL DEFAULT '';
ALTER TABLE elib_borrows ADD COLUMN IF NOT EXISTS nusxa_maktab INT;
CREATE TABLE IF NOT EXISTS elib_nusxalar (
  book_id    UUID        NOT NULL,
  maktab_id  INT         NOT NULL,
  soni       INT         NOT NULL,
  yangilandi TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  PRIMARY KEY (book_id, maktab_id)
);
CREATE TABLE IF NOT EXISTS elib_arizalar (
  id              UUID        PRIMARY KEY DEFAULT gen_random_uuid(),
  book_id         UUID        NOT NULL,
  maktab_id       INT         NOT NULL,
  student_login   TEXT        NOT NULL,
  student_name    TEXT        NOT NULL DEFAULT '',
  class_name      TEXT        NOT NULL DEFAULT '',
  oquvchi_maktabi INT,
  holat           TEXT        NOT NULL DEFAULT 'kutilmoqda',
  izoh            TEXT        NOT NULL DEFAULT '',
  yuborildi       TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  qaror_kim       TEXT        NOT NULL DEFAULT '',
  qaror_vaqti     TIMESTAMPTZ
);
CREATE UNIQUE INDEX IF NOT EXISTS elib_arizalar_bitta ON elib_arizalar (student_login) WHERE holat = 'kutilmoqda';
CREATE INDEX IF NOT EXISTS elib_arizalar_maktab ON elib_arizalar (maktab_id, holat);
CREATE INDEX IF NOT EXISTS elib_borrows_qolda ON elib_borrows (nusxa_maktab, book_id) WHERE returned_at IS NULL;
`).catch((err) => logger.error({ err }, "maktab kitoblari jadvallarini yaratishda xato"));
