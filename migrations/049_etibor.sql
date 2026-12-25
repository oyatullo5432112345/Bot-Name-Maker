-- "E'tibor kerak" ro'yxatidagi o'quvchi bilan kim, qachon va nima haqida gaplashgani.
-- Server ham o'zi yaratadi: artifacts/api-server/src/modules/etibor/hisob.ts
CREATE TABLE IF NOT EXISTS etibor_ish (
  id         UUID        PRIMARY KEY DEFAULT gen_random_uuid(),
  login      TEXT        NOT NULL,
  maktab_id  INT         NOT NULL,
  kim        TEXT        NOT NULL,
  izoh       TEXT        NOT NULL DEFAULT '',
  vaqt       TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS etibor_ish_login ON etibor_ish (login, vaqt DESC);
