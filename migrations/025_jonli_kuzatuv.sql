-- 025: tuman xodimi maktab Face ID kioskini masofadan ko'rishi. Faqat ikkita yangi jadval, mavjudlari o'zgarmaydi.
-- Video va ovoz hech qayerda saqlanmaydi, faqat kim, qachon va necha daqiqa kuzatgani yoziladi.
-- Server ishga tushganda ham shu jadvallar tekshiriladi (faceid/watch-log.ts).
CREATE TABLE IF NOT EXISTS kuzatuv_sessiyalar (
  id         UUID        PRIMARY KEY DEFAULT gen_random_uuid(),
  maktab_id  INT         NOT NULL,
  kim        TEXT        NOT NULL,
  boshlandi  TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  tugadi     TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  navbatchi  TEXT        NOT NULL DEFAULT '',
  chaqirildi TIMESTAMPTZ,
  javob      TEXT        NOT NULL DEFAULT ''
);
CREATE INDEX IF NOT EXISTS idx_kuzatuv_sessiyalar_maktab ON kuzatuv_sessiyalar (maktab_id, boshlandi DESC);

-- Har maktabda bitta doimiy navbatchi
CREATE TABLE IF NOT EXISTS kuzatuv_navbatchi (
  maktab_id  INT         PRIMARY KEY,
  staff_id   UUID        NOT NULL,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
