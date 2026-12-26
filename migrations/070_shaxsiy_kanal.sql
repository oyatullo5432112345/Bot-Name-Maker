-- Bosh adminning shaxsiy kanali: maktabga ulanmaydi, a'zolik majburiy emas. Ma'lumot o'zgarmaydi, faqat ruxsat etilgan tur qo'shiladi.
ALTER TABLE tg_chats DROP CONSTRAINT IF EXISTS tg_chats_purpose_check;
ALTER TABLE tg_chats ADD CONSTRAINT tg_chats_purpose_check CHECK (purpose IN ('class', 'school', 'teachers', 'tuman', 'shaxsiy'));
