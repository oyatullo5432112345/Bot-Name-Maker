-- 026: turniket ulanishi. Maktab jadvaliga bitta belgi va ikkita yangi jadval. Mavjud ma'lumot o'zgarmaydi.
-- Davomat jadvallariga tegilmaydi: hodisalar faqat shu yerda saqlanadi.
-- Server ishga tushganda ham shu tuzilma tekshiriladi (modules/turniket/schema.ts).
ALTER TABLE maktablar ADD COLUMN IF NOT EXISTS turniket_bor BOOLEAN NOT NULL DEFAULT FALSE;

CREATE TABLE IF NOT EXISTS turniket_qurilmalar (
  id             UUID        PRIMARY KEY DEFAULT gen_random_uuid(),
  maktab_id      INT         NOT NULL,
  nom            TEXT        NOT NULL,
  yonalish       TEXT        NOT NULL DEFAULT 'ikkala', -- kirish | chiqish | ikkala
  token_hash     TEXT        NOT NULL UNIQUE,           -- SHA-256. Kalitning o'zi saqlanmaydi
  faol           BOOLEAN     NOT NULL DEFAULT TRUE,
  oxirgi_signal  TIMESTAMPTZ,                           -- har qanday so'rov
  oxirgi_hodisa  TIMESTAMPTZ,                           -- odam o'tgan payt
  created_at     TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS idx_turniket_qurilmalar_maktab ON turniket_qurilmalar (maktab_id);

CREATE TABLE IF NOT EXISTS turniket_hodisalar (
  id           BIGSERIAL   PRIMARY KEY,
  qurilma_id   UUID        NOT NULL,
  maktab_id    INT         NOT NULL,
  tur          TEXT        NOT NULL DEFAULT 'nomalum', -- kirish | chiqish | nomalum
  heartbeat    BOOLEAN     NOT NULL DEFAULT FALSE,
  shaxs        TEXT        NOT NULL DEFAULT '',        -- qurilmadagi xodim/o'quvchi raqami
  tashqi_id    TEXT        NOT NULL DEFAULT '',        -- qurilma bergan tartib raqami
  vaqt         TIMESTAMPTZ NOT NULL,
  qabul_vaqti  TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  format       TEXT        NOT NULL DEFAULT '',
  xato         TEXT        NOT NULL DEFAULT '',
  xom          TEXT        NOT NULL DEFAULT ''         -- faqat matn, rasm saqlanmaydi
);
CREATE INDEX IF NOT EXISTS idx_turniket_hodisalar_qurilma ON turniket_hodisalar (qurilma_id, id DESC);
CREATE UNIQUE INDEX IF NOT EXISTS uq_turniket_hodisa ON turniket_hodisalar (qurilma_id, tashqi_id, vaqt) WHERE tashqi_id <> '';
