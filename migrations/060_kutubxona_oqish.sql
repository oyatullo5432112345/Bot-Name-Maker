-- Kitobni platformada o'qish: qayerda to'xtagan, qaysi sahifalar o'qilgan, rangli belgilar, kunlik o'qish.
CREATE TABLE IF NOT EXISTS elib_oqish (
  login      TEXT        NOT NULL,
  kitob_id   UUID        NOT NULL,
  sahifa     INT         NOT NULL DEFAULT 1,
  sahifalar  INT         NOT NULL,
  oqilgan    INT[]       NOT NULL DEFAULT '{}',
  xatchoplar INT[]       NOT NULL DEFAULT '{}',
  belgilar   JSONB       NOT NULL DEFAULT '[]', -- rangli marker: [{s sahifa, t tepa, p past (0..1), r rang, m matn}]
  soniya     INT         NOT NULL DEFAULT 0,
  tugatdi    TIMESTAMPTZ,
  yangilandi TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  PRIMARY KEY (login, kitob_id)
);
CREATE TABLE IF NOT EXISTS elib_kunlik (
  login  TEXT NOT NULL,
  kun    DATE NOT NULL,
  sahifa INT  NOT NULL DEFAULT 0,
  soniya INT  NOT NULL DEFAULT 0,
  PRIMARY KEY (login, kun)
);
CREATE INDEX IF NOT EXISTS elib_kunlik_kun ON elib_kunlik (kun);
