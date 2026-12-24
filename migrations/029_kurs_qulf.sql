-- Yakuniy tekshiruvdan ketma-ket 3 marta o'ta olmagan odam 1 kun kutadi va modulni qaytadan o'tadi.
ALTER TABLE kurs_modul_holat ADD COLUMN IF NOT EXISTS xato INT NOT NULL DEFAULT 0;  -- oxirgi qulfdan keyingi muvaffaqiyatsiz urinishlar
ALTER TABLE kurs_modul_holat ADD COLUMN IF NOT EXISTS qulf_gacha TIMESTAMPTZ;       -- shu vaqtgacha yakuniy tekshiruv yopiq
