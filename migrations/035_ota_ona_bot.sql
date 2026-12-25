-- Ota-onaning Telegrami qaysi ota-ona havolasiga ulangan. Havola almashtirilsa (bekor), ulanish ham o'z-o'zidan ishlamay qoladi.
CREATE TABLE IF NOT EXISTS ota_ona_telegram (
  telegram_id  BIGINT      NOT NULL,
  havola_id    UUID        NOT NULL REFERENCES ota_ona_havolalar(id) ON DELETE CASCADE,
  ulandi       TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  PRIMARY KEY (telegram_id, havola_id)
);
CREATE INDEX IF NOT EXISTS ota_ona_telegram_havola ON ota_ona_telegram (havola_id);
