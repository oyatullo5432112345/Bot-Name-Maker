-- Avto xabarlar: har maktab qaysi xabarni qaysi kun va soatda guruhlarga yuborishi.
-- Server ham o'zi qo'shadi: artifacts/api-server/src/modules/avto/ombor.ts
CREATE TABLE IF NOT EXISTS avto_xabar (
  maktab_id  INT         NOT NULL,
  tur        TEXT        NOT NULL,
  yoqilgan   BOOLEAN     NOT NULL DEFAULT FALSE,
  kun        SMALLINT    NOT NULL CHECK (kun BETWEEN 0 AND 6),
  vaqt       TEXT        NOT NULL CHECK (vaqt ~ '^[0-2][0-9]:[0-5][0-9]$'),
  kimga      TEXT        NOT NULL DEFAULT 'sinf' CHECK (kimga IN ('sinf', 'maktab', 'hammasi')),
  yangilandi TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  oxirgi     TIMESTAMPTZ,
  natija     TEXT,
  iz         TEXT,
  PRIMARY KEY (maktab_id, tur)
);
