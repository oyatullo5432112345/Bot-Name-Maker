-- Ro'yxatdan o'tishda yozilgan raqam va Telegram tasdiqlagan raqam: ikki xil bo'lsa ikkalasi ham saqlanadi.
ALTER TABLE users ADD COLUMN IF NOT EXISTS telefon_ozi TEXT NOT NULL DEFAULT '', ADD COLUMN IF NOT EXISTS telefon_tg TEXT NOT NULL DEFAULT '';
ALTER TABLE staff ADD COLUMN IF NOT EXISTS telefon_ozi TEXT NOT NULL DEFAULT '', ADD COLUMN IF NOT EXISTS telefon_tg TEXT NOT NULL DEFAULT '';
