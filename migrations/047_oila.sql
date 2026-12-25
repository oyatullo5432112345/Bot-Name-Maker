-- Qarindoshlar: bir oiladagi o'quvchi, xodim va ota-onalar bitta "oila" raqami bilan bog'lanadi.
-- Server ham o'zi yaratadi: artifacts/api-server/src/modules/oila/ombor.ts
CREATE TABLE IF NOT EXISTS oila_azolari (
  id         UUID        PRIMARY KEY DEFAULT gen_random_uuid(),
  oila       UUID        NOT NULL,
  tur        TEXT        NOT NULL CHECK (tur IN ('oquvchi', 'xodim', 'tashqi')),
  shaxs      UUID,
  ism        TEXT        NOT NULL DEFAULT '',
  telefon    TEXT        NOT NULL DEFAULT '',
  aloqa      TEXT        NOT NULL DEFAULT '',
  kim        TEXT        NOT NULL DEFAULT '',
  qoshildi   TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  ochirildi  TIMESTAMPTZ
);
CREATE UNIQUE INDEX IF NOT EXISTS oila_shaxs ON oila_azolari (shaxs) WHERE ochirildi IS NULL AND shaxs IS NOT NULL;
CREATE INDEX IF NOT EXISTS oila_raqam ON oila_azolari (oila) WHERE ochirildi IS NULL;
-- "Qarindosh emas" deyilgan takliflar qayta chiqmaydi
CREATE TABLE IF NOT EXISTS oila_rad (
  kalit  TEXT        PRIMARY KEY,
  kim    TEXT        NOT NULL DEFAULT '',
  vaqt   TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
