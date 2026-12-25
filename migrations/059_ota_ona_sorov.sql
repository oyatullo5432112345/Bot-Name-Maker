-- Ota-ona umumiy QR kod orqali botga ulanadi: farzandini topadi, sinf rahbari (yoki rahbariyat) tasdiqlaydi.
CREATE TABLE IF NOT EXISTS ota_ona_sorovlar (
  id           UUID        PRIMARY KEY DEFAULT gen_random_uuid(),
  telegram_id  BIGINT      NOT NULL,
  login        TEXT        NOT NULL,
  ism          TEXT        NOT NULL DEFAULT '',
  username     TEXT        NOT NULL DEFAULT '',
  telefon      TEXT        NOT NULL DEFAULT '',
  kim          TEXT        NOT NULL CHECK (kim IN ('ota', 'ona', 'yaqin')),
  holat        TEXT        NOT NULL DEFAULT 'kutilmoqda' CHECK (holat IN ('kutilmoqda', 'tasdiqlandi', 'rad')),
  qaror_kim    TEXT        NOT NULL DEFAULT '',
  qaror_vaqti  TIMESTAMPTZ,
  yuborildi    TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE UNIQUE INDEX IF NOT EXISTS ota_ona_sorov_bitta ON ota_ona_sorovlar (telegram_id, login) WHERE holat = 'kutilmoqda';
CREATE INDEX IF NOT EXISTS ota_ona_sorov_bola ON ota_ona_sorovlar (login, holat);
