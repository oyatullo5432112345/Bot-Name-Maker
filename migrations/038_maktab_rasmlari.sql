-- Maktab binosining surati: kirish sahifasi va bosh sahifada ko'rinadi. Rasm base64 (JPEG yoki WebP, 1280x720).
CREATE TABLE IF NOT EXISTS maktab_rasmlari (
  maktab_id   INT         PRIMARY KEY,
  mime        TEXT        NOT NULL,
  data        TEXT        NOT NULL,
  versiya     TEXT        NOT NULL,
  yangilandi  TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
