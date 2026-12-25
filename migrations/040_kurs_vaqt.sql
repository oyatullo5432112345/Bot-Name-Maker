-- Modulda qatnashgan vaqt: sertifikat uchun kamida 10 daqiqa kerak
ALTER TABLE kurs_modul_holat ADD COLUMN IF NOT EXISTS soniya REAL NOT NULL DEFAULT 0;
ALTER TABLE kurs_modul_holat ADD COLUMN IF NOT EXISTS vaqt_belgi TIMESTAMPTZ;
