// Jadval server ishga tushganda tekshiriladi (idempotent). migrations/030_ota_ona.sql va 035_ota_ona_bot.sql bilan bir xil.
import { query } from "../../lib/db.js";
import { logger } from "../../lib/logger.js";

export const tayyor = query(`
CREATE TABLE IF NOT EXISTS ota_ona_havolalar (
  id             UUID        PRIMARY KEY DEFAULT gen_random_uuid(),
  login          TEXT        NOT NULL,
  yaratdi        TEXT        NOT NULL DEFAULT '',
  yaratildi      TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  oxirgi_kirish  TIMESTAMPTZ,
  bekor          TIMESTAMPTZ
);
CREATE UNIQUE INDEX IF NOT EXISTS ota_ona_havola_bitta ON ota_ona_havolalar (login) WHERE bekor IS NULL;
CREATE TABLE IF NOT EXISTS ota_ona_telegram (
  telegram_id  BIGINT      NOT NULL,
  havola_id    UUID        NOT NULL REFERENCES ota_ona_havolalar(id) ON DELETE CASCADE,
  ulandi       TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  PRIMARY KEY (telegram_id, havola_id)
);
CREATE INDEX IF NOT EXISTS ota_ona_telegram_havola ON ota_ona_telegram (havola_id);
`).catch((err) => logger.error({ err }, "Ota-ona havolalari jadvalini yaratishda xato"));
