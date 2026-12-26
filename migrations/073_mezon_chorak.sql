-- eMaktab jurnalidan: chorak bahosi va shu chorakda qoldirilgan darslar soni. Face ID davomatiga aloqasi yo'q.
-- Server ham o'zi qo'shadi: artifacts/api-server/src/modules/mezon/schema.ts
DO $$ BEGIN -- 3-maktab BSB va CHSB tizimiga bir marta o'tkaziladi (keyin rahbariyat o'zgartirsa, qaytib yoqilmaydi)
  IF to_regclass('mezon_chorak') IS NULL THEN
    UPDATE maktablar SET mezon_dan = 5 WHERE id = 3 AND mezon_dan IS NULL;
  END IF;
END $$;
CREATE TABLE IF NOT EXISTS mezon_chorak (
  login     TEXT        NOT NULL,
  fan       TEXT        NOT NULL,
  yil       SMALLINT    NOT NULL,
  chorak    SMALLINT    NOT NULL CHECK (chorak BETWEEN 1 AND 4),
  baho      SMALLINT    CHECK (baho BETWEEN 2 AND 5),
  sababsiz  SMALLINT    NOT NULL DEFAULT 0,
  sababli   SMALLINT    NOT NULL DEFAULT 0,
  kech      SMALLINT    NOT NULL DEFAULT 0,
  boshqa    SMALLINT    NOT NULL DEFAULT 0,
  yangilandi TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  PRIMARY KEY (login, yil, chorak, fan)
);
