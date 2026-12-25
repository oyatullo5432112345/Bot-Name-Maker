-- Bosh sahifada aylanadigan iqtiboslarga admin qo'shganlari va yil nomi.
-- Server ham o'zi yaratadi: artifacts/api-server/src/modules/announcements/iqtibos.routes.ts
CREATE TABLE IF NOT EXISTS iqtiboslar (
  id       BIGSERIAL   PRIMARY KEY,
  tur      TEXT        NOT NULL DEFAULT 'iqtibos' CHECK (tur IN ('iqtibos', 'yil')),
  matn     TEXT        NOT NULL,
  muallif  TEXT        NOT NULL DEFAULT '',
  kim      TEXT        NOT NULL DEFAULT '',
  vaqt     TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
