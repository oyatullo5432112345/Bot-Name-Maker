-- Xalq ta'limi bo'limi rahbari: tuman maktablarini faqat ko'radi. Admin qo'shadi va bekor qiladi
CREATE TABLE IF NOT EXISTS tuman_rahbarlari (
  id           UUID        PRIMARY KEY DEFAULT gen_random_uuid(),
  full_name    TEXT        NOT NULL,
  telefon      TEXT        NOT NULL,           -- faqat raqamlar: 998901234567
  telegram_id  BIGINT,                         -- raqamini botda tasdiqlagach yoziladi
  qoshildi     TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  ulandi       TIMESTAMPTZ,
  bekor        TIMESTAMPTZ
);
CREATE UNIQUE INDEX IF NOT EXISTS tuman_rahbar_telefon ON tuman_rahbarlari (telefon) WHERE bekor IS NULL;
CREATE UNIQUE INDEX IF NOT EXISTS tuman_rahbar_telegram ON tuman_rahbarlari (telegram_id) WHERE bekor IS NULL;
