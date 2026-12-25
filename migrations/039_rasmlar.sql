-- Profil va sinf suratlari. Manzildagi "kalit" tasodifiy: faqat o'z maktabidagi kirgan odamga beriladi.
CREATE TABLE IF NOT EXISTS rasmlar (
  kalit       TEXT        PRIMARY KEY,
  tur         TEXT        NOT NULL CHECK (tur IN ('oquvchi', 'xodim', 'sinf')),
  ega         TEXT        NOT NULL,
  maktab_id   INT,
  mime        TEXT        NOT NULL,
  data        BYTEA       NOT NULL,
  yangilandi  TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (tur, ega)
);
