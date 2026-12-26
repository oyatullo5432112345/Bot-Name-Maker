-- Kuzatuv va PTZ kameralari: maktabdagi dastur (ko'prik) va uning kaliti. Kamera manzili va paroli bu yerda saqlanmaydi.
CREATE TABLE IF NOT EXISTS kuzatuv_kopriklar (
  id            UUID        PRIMARY KEY DEFAULT gen_random_uuid(),
  maktab_id     INT         NOT NULL,
  nom           TEXT        NOT NULL,
  token_hash    TEXT        NOT NULL UNIQUE,
  faol          BOOLEAN     NOT NULL DEFAULT TRUE,
  versiya       TEXT        NOT NULL DEFAULT '',
  kameralar     JSONB       NOT NULL DEFAULT '[]'::jsonb,
  oxirgi_aloqa  TIMESTAMPTZ,
  created_at    TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS idx_kuzatuv_kopriklar_maktab ON kuzatuv_kopriklar (maktab_id);
-- Jurnal: qaysi kamera ko'rilgan ('' — Face ID kioski)
ALTER TABLE kuzatuv_sessiyalar ADD COLUMN IF NOT EXISTS manba TEXT NOT NULL DEFAULT '';
