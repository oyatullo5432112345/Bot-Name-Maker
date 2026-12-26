-- Face ID ishlaydigan planshet va kompyuterlar: nechtaligi va nomi uchun. Kiosk kamerasi ochilganda o'zi yoziladi, davomatga aloqasi yo'q.
CREATE TABLE IF NOT EXISTS face_qurilmalar (
  maktab_id  INT         NOT NULL,
  id         TEXT        NOT NULL,
  nom        TEXT        NOT NULL DEFAULT '',
  tur        TEXT        NOT NULL DEFAULT '',
  yashirin   BOOLEAN     NOT NULL DEFAULT FALSE,
  oxirgi     TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  PRIMARY KEY (maktab_id, id)
);
