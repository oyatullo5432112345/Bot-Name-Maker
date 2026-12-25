// Joylashuv ustunlari: server ishga tushganda tekshiriladi. migrations/056_joylashuv.sql bilan bir xil.
import { query } from "../../lib/db.js";
import { logger } from "../../lib/logger.js";
import { tayyor as turniketTayyor } from "../turniket/schema.js";

export const joyTayyor = turniketTayyor.then(() => query(`
ALTER TABLE maktablar
  ADD COLUMN IF NOT EXISTS lat        DOUBLE PRECISION,
  ADD COLUMN IF NOT EXISTS lng        DOUBLE PRECISION,
  ADD COLUMN IF NOT EXISTS joy_radius INT         NOT NULL DEFAULT 200,
  ADD COLUMN IF NOT EXISTS joy_kim    TEXT        NOT NULL DEFAULT '',
  ADD COLUMN IF NOT EXISTS joy_vaqt   TIMESTAMPTZ;
ALTER TABLE turniket_qurilmalar
  ADD COLUMN IF NOT EXISTS lat DOUBLE PRECISION,
  ADD COLUMN IF NOT EXISTS lng DOUBLE PRECISION;
CREATE TABLE IF NOT EXISTS face_planshetlar (
  maktab_id  INT         NOT NULL,
  id         TEXT        NOT NULL,
  nom        TEXT        NOT NULL DEFAULT '',
  lat        DOUBLE PRECISION,
  lng        DOUBLE PRECISION,
  aniqlik    INT,
  vaqt       TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  xabar      DATE,
  PRIMARY KEY (maktab_id, id)
);`)).catch((err) => logger.error({ err }, "Joylashuv ustunlarini qo'shishda xato"));
