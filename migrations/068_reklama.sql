-- Adsgram video reklamasi uchun tanga: har ko'rish bitta qator, sozlamasi bitta qatorda.
CREATE TABLE IF NOT EXISTS reklama_korish (
  kalit       TEXT        PRIMARY KEY,
  login       TEXT        NOT NULL,
  telegram_id BIGINT      NOT NULL,
  boshlandi   TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  tugadi      TIMESTAMPTZ,
  tanga       INT         NOT NULL DEFAULT 0,
  server      BOOLEAN     NOT NULL DEFAULT FALSE
);
CREATE INDEX IF NOT EXISTS reklama_korish_login ON reklama_korish (login, boshlandi DESC);
CREATE INDEX IF NOT EXISTS reklama_korish_tg ON reklama_korish (telegram_id, boshlandi DESC);
CREATE TABLE IF NOT EXISTS reklama_sozlama (
  id         INT         PRIMARY KEY CHECK (id = 1),
  yoqilgan   BOOLEAN     NOT NULL DEFAULT FALSE,
  tanga      INT         NOT NULL DEFAULT 2 CHECK (tanga BETWEEN 1 AND 5),
  kunlik     INT         NOT NULL DEFAULT 3 CHECK (kunlik BETWEEN 1 AND 5),
  blok       TEXT,
  tasdiqladi TEXT,
  tasdiq_vaqti TIMESTAMPTZ
);
INSERT INTO reklama_sozlama (id) VALUES (1) ON CONFLICT DO NOTHING;
