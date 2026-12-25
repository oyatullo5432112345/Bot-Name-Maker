-- O'quv yili almashishi: har maktab uchun yilda bitta yozuv. "nusxa" da oldingi holat turadi (sinflar, dars jadvali,
-- kim qaysi sinfdan qaysisiga o'tgani), shu bilan ortga qaytarish mumkin.
-- Server ham o'zi yaratadi: artifacts/api-server/src/modules/oquv-yili/otish.ts
CREATE TABLE IF NOT EXISTS oquv_yili_otish (
  maktab_id   INT         NOT NULL,
  oquv_yili   INT         NOT NULL,
  vaqt        TIMESTAMPTZ NOT NULL,
  kim         TEXT        NOT NULL DEFAULT '',
  hisob       JSONB       NOT NULL DEFAULT '{}',
  nusxa       JSONB       NOT NULL DEFAULT '{}',
  qaytarildi  TIMESTAMPTZ,
  PRIMARY KEY (maktab_id, oquv_yili)
);
-- 9-sinfdan keyin kollej yoki litseyga chiqadigan o'quvchilar
CREATE TABLE IF NOT EXISTS kollej_belgi (
  user_id     UUID        PRIMARY KEY,
  oquv_yili   INT         NOT NULL,
  kim         TEXT        NOT NULL DEFAULT '',
  vaqt        TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
