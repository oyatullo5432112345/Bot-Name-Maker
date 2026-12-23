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

-- ─── Onlayn kurs moduli (routes/kurs.ts) ──────────────────────────────────
-- Savollar bazasi va modul matnlari bu yerda BO'SH. Ularni admin paneldan yoki
-- INSERT orqali to'ldirish kerak (har bir rol uchun kamida 10 ta faol savol).
CREATE TABLE IF NOT EXISTS kurs_modullar (
  id       BIGSERIAL PRIMARY KEY,
  rol      TEXT NOT NULL,
  tartib   INT  NOT NULL DEFAULT 0,
  sarlavha TEXT NOT NULL DEFAULT '',
  matn     TEXT NOT NULL DEFAULT ''
);
CREATE INDEX IF NOT EXISTS idx_kurs_modullar_rol ON kurs_modullar (rol, tartib);

CREATE TABLE IF NOT EXISTS kurs_savollar (
  id       BIGSERIAL PRIMARY KEY,
  rol      TEXT    NOT NULL,
  matn     TEXT    NOT NULL,
  javoblar TEXT[]  NOT NULL,
  togri    INT     NOT NULL DEFAULT 0,   -- to'g'ri javob indeksi (javoblar ichida)
  faol     BOOLEAN NOT NULL DEFAULT TRUE
);
CREATE INDEX IF NOT EXISTS idx_kurs_savollar_rol ON kurs_savollar (rol) WHERE faol;

CREATE TABLE IF NOT EXISTS kurs_urinishlar (
  id         BIGSERIAL PRIMARY KEY,
  login      TEXT    NOT NULL,
  kurs_rol   TEXT    NOT NULL,
  raqam      INT     NOT NULL,
  savollar   JSONB   NOT NULL DEFAULT '[]'::jsonb,
  javoblar   JSONB,
  ball       INT,
  jami       INT     NOT NULL DEFAULT 0,
  otdi       BOOLEAN NOT NULL DEFAULT FALSE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS idx_kurs_urinishlar_login ON kurs_urinishlar (login, kurs_rol);

CREATE TABLE IF NOT EXISTS kurs_sertifikatlar (
  login     TEXT NOT NULL,
  kurs_rol  TEXT NOT NULL,
  ism       TEXT NOT NULL DEFAULT '',
  maktab_id INT  NOT NULL DEFAULT 3,
  kod       TEXT NOT NULL,
  berilgan  TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  PRIMARY KEY (login, kurs_rol)
);
