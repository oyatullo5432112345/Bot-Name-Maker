// Jadvallar server ishga tushganda tekshiriladi (idempotent). migrations/054_tolov.sql bilan bir xil.
import { query } from "../../lib/db.js";
import { logger } from "../../lib/logger.js";

export const tayyor = query(`
CREATE TABLE IF NOT EXISTS tolov_sozlama (
  id           INT         PRIMARY KEY DEFAULT 1 CHECK (id = 1),
  ishlayapti   BOOLEAN     NOT NULL DEFAULT FALSE,
  bepul_gacha  DATE,
  narx_3       INT         NOT NULL DEFAULT 2000,
  narx_6       INT         NOT NULL DEFAULT 3500,
  narx_12      INT         NOT NULL DEFAULT 5000,
  ozgardi      TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
INSERT INTO tolov_sozlama (id) VALUES (1) ON CONFLICT DO NOTHING;
CREATE TABLE IF NOT EXISTS tolov_buyurtmalar (
  id         BIGSERIAL   PRIMARY KEY,
  maktab_id  INT         NOT NULL,
  kim        TEXT        NOT NULL,
  kim_ism    TEXT        NOT NULL,
  kim_rol    TEXT        NOT NULL,
  oy         INT         NOT NULL CHECK (oy IN (3, 6, 12)),
  soni       INT         NOT NULL CHECK (soni > 0),
  summa      BIGINT      NOT NULL CHECK (summa > 0),
  sinov      BOOLEAN     NOT NULL,
  holat      TEXT        NOT NULL DEFAULT 'kutilmoqda' CHECK (holat IN ('kutilmoqda', 'tolandi', 'bekor')),
  usul       TEXT        NOT NULL DEFAULT '',
  yaratildi  TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  tolandi    TIMESTAMPTZ,
  bekor      TIMESTAMPTZ
);
CREATE INDEX IF NOT EXISTS tolov_buyurtmalar_maktab ON tolov_buyurtmalar (maktab_id, holat, yaratildi DESC);
CREATE INDEX IF NOT EXISTS tolov_buyurtmalar_kim ON tolov_buyurtmalar (kim, yaratildi DESC);
CREATE TABLE IF NOT EXISTS tolov_oquvchilar (
  buyurtma  BIGINT NOT NULL REFERENCES tolov_buyurtmalar (id),
  login     TEXT   NOT NULL,
  boshi     DATE,
  oxiri     DATE,
  PRIMARY KEY (buyurtma, login)
);
CREATE INDEX IF NOT EXISTS tolov_oquvchilar_login ON tolov_oquvchilar (login, oxiri DESC);
CREATE TABLE IF NOT EXISTS tolov_payme (
  id         TEXT   PRIMARY KEY,
  buyurtma   BIGINT NOT NULL REFERENCES tolov_buyurtmalar (id),
  summa      BIGINT NOT NULL,
  vaqt       BIGINT NOT NULL,
  ochildi    BIGINT NOT NULL,
  tolandi    BIGINT NOT NULL DEFAULT 0,
  bekor      BIGINT NOT NULL DEFAULT 0,
  holat      INT    NOT NULL DEFAULT 1 CHECK (holat IN (1, 2, -1, -2)),
  sabab      INT
);
CREATE INDEX IF NOT EXISTS tolov_payme_vaqt ON tolov_payme (vaqt);
CREATE UNIQUE INDEX IF NOT EXISTS tolov_payme_bitta ON tolov_payme (buyurtma) WHERE holat IN (1, 2);
`).catch((err) => logger.error({ err }, "To'lov jadvallarini yaratishda xato"));
