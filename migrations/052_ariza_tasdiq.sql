-- Kelmaslik arizasi: sabab turi, ikki bosqichli tasdiq (sinf rahbari, keyin rahbariyat), kasallik hujjati rasmi va chek tekshiruvi.
ALTER TABLE kelmaslik_arizalari
  ADD COLUMN IF NOT EXISTS tur        TEXT NOT NULL DEFAULT 'boshqa',
  ADD COLUMN IF NOT EXISTS bosqich    TEXT NOT NULL DEFAULT 'sinf',
  ADD COLUMN IF NOT EXISTS sinf_kim   TEXT NOT NULL DEFAULT '',
  ADD COLUMN IF NOT EXISTS sinf_vaqti TIMESTAMPTZ,
  ADD COLUMN IF NOT EXISTS hujjat     BYTEA,
  ADD COLUMN IF NOT EXISTS tekshiruv  TEXT NOT NULL DEFAULT '',
  ADD COLUMN IF NOT EXISTS qr         TEXT NOT NULL DEFAULT '',
  ADD COLUMN IF NOT EXISTS chek       TEXT NOT NULL DEFAULT '';
CREATE INDEX IF NOT EXISTS kelmaslik_arizalari_chek ON kelmaslik_arizalari (chek) WHERE chek <> '';
