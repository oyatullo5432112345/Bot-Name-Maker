-- Turniketdan o'tganni davomatga yozish. Maktab bo'yicha yoqiladi, standart holatda o'chiq.
-- turniket_raqamlar: turniketga yoziladigan raqam (Employee ID). Kirish IDsi emas, u hech qachon turniketga yozilmaydi.
ALTER TABLE maktablar ADD COLUMN IF NOT EXISTS turniket_davomat BOOLEAN NOT NULL DEFAULT FALSE;
ALTER TABLE turniket_hodisalar ADD COLUMN IF NOT EXISTS natija TEXT NOT NULL DEFAULT '';
CREATE TABLE IF NOT EXISTS turniket_raqamlar (
  maktab_id  INT         NOT NULL,
  raqam      INT         NOT NULL,
  login      TEXT        NOT NULL,
  berildi    TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  PRIMARY KEY (maktab_id, raqam),
  UNIQUE (maktab_id, login)
);
