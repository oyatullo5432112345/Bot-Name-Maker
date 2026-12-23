-- Maktab bayram / tatil kunlari. Face ID kechikish hisobi va hisobotlar shu jadvaldan o'qiydi.
-- (Eslatma: kurs_* jadvallari bu faylga hali kiritilmagan — alohida tiklanadi.)
CREATE TABLE IF NOT EXISTS maktab_tatillar (
  id        BIGSERIAL PRIMARY KEY,
  maktab_id INT  NOT NULL DEFAULT 3,
  sana      DATE NOT NULL,
  izoh      TEXT NOT NULL DEFAULT '',
  UNIQUE (maktab_id, sana)
);
CREATE INDEX IF NOT EXISTS idx_maktab_tatillar_maktab ON maktab_tatillar (maktab_id, sana);
