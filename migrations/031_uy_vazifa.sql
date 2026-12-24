-- Uy vazifalari va o'quvchilarning "bajardim" belgisi. O'chirilgan vazifa bazada qoladi (ochirildi).
CREATE TABLE IF NOT EXISTS uy_vazifalar (
  id           UUID        PRIMARY KEY DEFAULT gen_random_uuid(),
  maktab_id    INT         NOT NULL,
  class_name   TEXT        NOT NULL,
  fan          TEXT        NOT NULL,
  matn         TEXT        NOT NULL,
  muddat       DATE        NOT NULL,
  ustoz_login  TEXT        NOT NULL,
  ustoz_ism    TEXT        NOT NULL DEFAULT '',
  yaratildi    TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  ochirildi    TIMESTAMPTZ
);
CREATE INDEX IF NOT EXISTS uy_vazifalar_sinf ON uy_vazifalar (maktab_id, class_name, muddat DESC);
CREATE INDEX IF NOT EXISTS uy_vazifalar_ustoz ON uy_vazifalar (ustoz_login, muddat DESC);
CREATE TABLE IF NOT EXISTS uy_vazifa_bajarildi (
  vazifa_id  UUID        NOT NULL REFERENCES uy_vazifalar(id),
  login      TEXT        NOT NULL,
  vaqt       TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  PRIMARY KEY (vazifa_id, login)
);
