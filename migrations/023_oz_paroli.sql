-- 023: xodim parolni o'zi yaratganmi. FALSE bo'lsa, "Ro'yxatdan o'tish"da ismi chiqadi va bir marta parol yaratadi.
-- Eski parollar o'zgarmaydi: yangisi yaratilgunga qadar ishlayveradi.
ALTER TABLE staff ADD COLUMN IF NOT EXISTS self_password BOOLEAN NOT NULL DEFAULT FALSE;
