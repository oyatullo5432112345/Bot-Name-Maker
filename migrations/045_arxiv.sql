-- Arxiv: ishdan ketgan xodimlar, maktabdan ketgan va bitirgan o'quvchilar. Odamning butun yozuvi "qator" da saqlanadi va
-- shu holicha qaytarilishi mumkin. Server ham o'zi yaratadi: artifacts/api-server/src/modules/arxiv/ombor.ts
CREATE TABLE IF NOT EXISTS arxiv (
  id          UUID        PRIMARY KEY,
  tur         TEXT        NOT NULL CHECK (tur IN ('oquvchi', 'xodim')),
  holat       TEXT        NOT NULL CHECK (holat IN ('ketgan', 'bitirgan')),
  maktab_id   INT         NOT NULL,
  full_name   TEXT        NOT NULL,
  sinf        TEXT        NOT NULL DEFAULT '',
  oquv_yili   INT         NOT NULL,
  sana        DATE        NOT NULL,
  izoh        TEXT        NOT NULL DEFAULT '',
  qator       JSONB       NOT NULL,
  kim         TEXT        NOT NULL DEFAULT '',
  vaqt        TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  tiklandi    TIMESTAMPTZ
);
CREATE INDEX IF NOT EXISTS arxiv_maktab ON arxiv (maktab_id, tur, oquv_yili) WHERE tiklandi IS NULL;
