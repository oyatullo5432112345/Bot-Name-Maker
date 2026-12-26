-- Tangaga olingan Pro kunlar: boshi NULL bo'lsa zaxirada, kerak bo'lgan kuni yoqiladi.
CREATE TABLE IF NOT EXISTS pro_kunlar (
  id         BIGSERIAL   PRIMARY KEY,
  login      TEXT        NOT NULL,
  kun        INT         NOT NULL CHECK (kun > 0),
  tanga      INT         NOT NULL CHECK (tanga > 0),
  olindi     TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  boshi      DATE,
  oxiri      DATE
);
CREATE INDEX IF NOT EXISTS pro_kunlar_login ON pro_kunlar (login, oxiri);
