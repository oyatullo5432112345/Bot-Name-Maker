-- Onlayn kurs: 5 bosqichli modullar bo'yicha yo'l va modul sertifikatlari. Modul mazmuni kodda (courses/modullar/*.json).
CREATE TABLE IF NOT EXISTS kurs_modul_holat (
  login       TEXT        NOT NULL,
  modul_id    TEXT        NOT NULL,
  bosqich     INT         NOT NULL DEFAULT 0,          -- nechta bosqich tugatilgan (0-5)
  togrilar    JSONB       NOT NULL DEFAULT '[]'::jsonb, -- 4-bosqichda to'g'ri javob berilgan savollar
  urinish     INT         NOT NULL DEFAULT 0,          -- yakuniy tekshiruv necha marta topshirilgan
  updated_at  TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  PRIMARY KEY (login, modul_id)
);
CREATE TABLE IF NOT EXISTS kurs_modul_sertifikatlar (
  kod         TEXT        PRIMARY KEY,
  login       TEXT        NOT NULL,
  modul_id    TEXT        NOT NULL,
  modul_nom   TEXT        NOT NULL,
  kurs_rol    TEXT        NOT NULL,
  ism         TEXT        NOT NULL,
  maktab_id   INT,
  ball        INT         NOT NULL,
  jami        INT         NOT NULL,
  berilgan    TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (login, modul_id)
);
