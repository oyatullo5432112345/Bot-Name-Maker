-- Sinflarni qo'shish va o'quvchilarni ko'chirish tarixi. "nusxa" da oldingi holat turadi: shu bilan ortga qaytariladi.
-- Server ham o'zi yaratadi: artifacts/api-server/src/modules/sinf-kochirish/kochirish.ts
CREATE TABLE IF NOT EXISTS sinf_kochirish (
  id          UUID        PRIMARY KEY DEFAULT gen_random_uuid(),
  maktab_id   INT         NOT NULL,
  manba       TEXT        NOT NULL,
  qabul_id    UUID        NOT NULL,
  qabul       TEXT        NOT NULL,
  soni        INT         NOT NULL,
  yopildi     BOOLEAN     NOT NULL,
  nusxa       JSONB       NOT NULL,
  kim         TEXT        NOT NULL DEFAULT '',
  vaqt        TIMESTAMPTZ NOT NULL,
  qaytarildi  TIMESTAMPTZ
);
CREATE INDEX IF NOT EXISTS sinf_kochirish_maktab ON sinf_kochirish (maktab_id, vaqt DESC);
