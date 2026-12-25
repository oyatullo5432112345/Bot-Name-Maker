-- Shaxsiy varaqa: hujjatlar (sertifikat, attestat, shahodatnoma, diplom, toifa) va xodimning ish ma'lumoti.
-- Server ham o'zi yaratadi: artifacts/api-server/src/modules/varaqa/ombor.ts
ALTER TABLE staff ADD COLUMN IF NOT EXISTS ish_boshladi DATE;
ALTER TABLE staff ADD COLUMN IF NOT EXISTS toifa TEXT NOT NULL DEFAULT '';
CREATE TABLE IF NOT EXISTS hujjatlar (
  id          UUID        PRIMARY KEY DEFAULT gen_random_uuid(),
  egasi       TEXT        NOT NULL CHECK (egasi IN ('oquvchi', 'xodim')),
  ega_id      UUID        NOT NULL,
  maktab_id   INT,
  tur         TEXT        NOT NULL,
  nom         TEXT        NOT NULL DEFAULT '',
  sana        DATE,
  mime        TEXT        NOT NULL,
  data        BYTEA       NOT NULL,
  kim         TEXT        NOT NULL DEFAULT '',
  kim_ism     TEXT        NOT NULL DEFAULT '',
  qoshildi    TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  ochirildi   TIMESTAMPTZ
);
CREATE INDEX IF NOT EXISTS hujjatlar_ega ON hujjatlar (egasi, ega_id) WHERE ochirildi IS NULL;
