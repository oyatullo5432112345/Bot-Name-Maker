// Maktab suratlari jadvali: server ishga tushganda tekshiriladi (idempotent).
import { query } from "../../lib/db.js";
import { logger } from "../../lib/logger.js";

// migrations/038_maktab_rasmlari.sql bilan bir xil
export const tayyor = query(`CREATE TABLE IF NOT EXISTS maktab_rasmlari (
  maktab_id   INT         PRIMARY KEY,
  mime        TEXT        NOT NULL,
  data        TEXT        NOT NULL,
  versiya     TEXT        NOT NULL,
  yangilandi  TIMESTAMPTZ NOT NULL DEFAULT NOW()
)`).catch((err) => logger.error({ err }, "maktab_rasmlari jadvalini yaratishda xato"));
