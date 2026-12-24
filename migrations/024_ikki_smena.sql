-- 024: ikki smenali maktablar. Faqat qo'shadi, mavjud ma'lumot o'zgarmaydi va o'chmaydi. Qayta ishga tushirsa ham zararsiz.
-- (maktablar.ikki_smena va classes.smena avvaldan bor; bo'sh classes.smena 1-smena deb o'qiladi.)

-- Smena vaqtlari, "HH:MM". Bo'sh bo'lsa: Face ID sozlamasidagi vaqt, u ham bo'lmasa 2-smena 13:00 da boshlanadi.
ALTER TABLE maktablar ADD COLUMN IF NOT EXISTS smena1_boshi  TEXT;
ALTER TABLE maktablar ADD COLUMN IF NOT EXISTS smena1_oxiri  TEXT;
ALTER TABLE maktablar ADD COLUMN IF NOT EXISTS smena2_boshi  TEXT;
ALTER TABLE maktablar ADD COLUMN IF NOT EXISTS smena2_oxiri  TEXT;

-- 2-smenaning dars vaqtlari. 1-smenaniki avvalgidek maktab_periods da.
CREATE TABLE IF NOT EXISTS smena_darslari (
  maktab_id  INT      NOT NULL,
  period     SMALLINT NOT NULL,
  start_time TEXT     NOT NULL,
  end_time   TEXT     NOT NULL,
  PRIMARY KEY (maktab_id, period)
);

-- O'qituvchi va xodimlar davomati (o'quvchilarniki face_checkins da qoladi).
CREATE TABLE IF NOT EXISTS xodim_davomat (
  login      TEXT        NOT NULL,
  full_name  TEXT        NOT NULL DEFAULT '',
  maktab_id  INT         NOT NULL,
  date       DATE        NOT NULL,
  checked_at TIMESTAMPTZ,
  left_at    TIMESTAMPTZ,
  status     TEXT        NOT NULL DEFAULT 'present',
  left_early BOOLEAN     NOT NULL DEFAULT FALSE,
  excused    BOOLEAN     NOT NULL DEFAULT FALSE,
  excuse_reason TEXT     NOT NULL DEFAULT '',
  excused_by TEXT        NOT NULL DEFAULT '',
  distance   REAL,
  device     TEXT        NOT NULL DEFAULT '',
  PRIMARY KEY (login, date)
);
CREATE INDEX IF NOT EXISTS idx_xodim_davomat_maktab ON xodim_davomat (maktab_id, date);
