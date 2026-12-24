-- Ota-ona sahifasining havolalari. Havola kaliti saqlanmaydi: u server kaliti bilan imzolanadi.
CREATE TABLE IF NOT EXISTS ota_ona_havolalar (
  id             UUID        PRIMARY KEY DEFAULT gen_random_uuid(),
  login          TEXT        NOT NULL,
  yaratdi        TEXT        NOT NULL DEFAULT '',
  yaratildi      TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  oxirgi_kirish  TIMESTAMPTZ,
  bekor          TIMESTAMPTZ
);
-- Har bolada bitta amaldagi havola
CREATE UNIQUE INDEX IF NOT EXISTS ota_ona_havola_bitta ON ota_ona_havolalar (login) WHERE bekor IS NULL;
