-- Videolar: admin qo'shgan video, uning savoli va o'quvchilar javobi. Mavjud jadvallar o'zgarmaydi.
CREATE TABLE IF NOT EXISTS videolar (
  id         SERIAL      PRIMARY KEY,
  sarlavha   TEXT        NOT NULL,
  instagram  TEXT,
  youtube    TEXT,
  fayl       TEXT        UNIQUE,
  soniya     INT,
  rasm       BYTEA,
  savol      TEXT,
  variantlar JSONB       NOT NULL DEFAULT '[]',
  javob      INT,
  korinadi   BOOLEAN     NOT NULL DEFAULT TRUE,
  yaratildi  TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE TABLE IF NOT EXISTS video_bolaklar (
  fayl      TEXT        NOT NULL,
  n         INT         NOT NULL,
  data      BYTEA       NOT NULL,
  yuklandi  TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  PRIMARY KEY (fayl, n)
);
CREATE TABLE IF NOT EXISTS video_javoblar (
  login     TEXT        NOT NULL,
  video_id  INT         NOT NULL,
  boshlandi TIMESTAMPTZ,
  togri_at  TIMESTAMPTZ,
  tanga     INT         NOT NULL DEFAULT 0,
  PRIMARY KEY (login, video_id)
);
