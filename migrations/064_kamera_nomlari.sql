-- Kuzatuv kameralariga saytda berilgan nomlar: {"kamera id": "9-A sinf"}. Berilmaganida dasturdagi nomi ko'rinadi.
ALTER TABLE kuzatuv_kopriklar ADD COLUMN IF NOT EXISTS nomlar JSONB NOT NULL DEFAULT '{}'::jsonb;
