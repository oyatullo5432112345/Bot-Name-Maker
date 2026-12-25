-- Maktabning xaritadagi joyi (direktor yoki admin belgilaydi) va qurilmalar shu joyda turganini tekshirish.
-- joy_radius: qurilma maktabdan necha metrgacha uzoqda turishi mumkin.
ALTER TABLE maktablar
  ADD COLUMN IF NOT EXISTS lat        DOUBLE PRECISION,
  ADD COLUMN IF NOT EXISTS lng        DOUBLE PRECISION,
  ADD COLUMN IF NOT EXISTS joy_radius INT         NOT NULL DEFAULT 200,
  ADD COLUMN IF NOT EXISTS joy_kim    TEXT        NOT NULL DEFAULT '',
  ADD COLUMN IF NOT EXISTS joy_vaqt   TIMESTAMPTZ;
-- Turniketda GPS yo'q: bo'sh bo'lsa maktab joyida deb olinadi
ALTER TABLE turniket_qurilmalar
  ADD COLUMN IF NOT EXISTS lat DOUBLE PRECISION,
  ADD COLUMN IF NOT EXISTS lng DOUBLE PRECISION;
-- Face ID plansheti: oxirgi joyi. Yurgan yo'li saqlanmaydi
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
);
