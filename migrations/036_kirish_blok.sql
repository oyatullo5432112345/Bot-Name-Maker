-- ID noto'g'ri kiritilganda kutish vaqti: 3-xatoda 5 daqiqa, keyin har xatoda ikki baravar.
CREATE TABLE IF NOT EXISTS kirish_blok (
  kalit   TEXT        PRIMARY KEY,
  xato    INT         NOT NULL DEFAULT 0,
  gacha   TIMESTAMPTZ,
  oxirgi  TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
