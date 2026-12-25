-- Sinfning ta'lim tili: 'ru' yoki bo'sh (o'zbekcha). E'lonning ruscha matni.
-- Server ham o'zi qo'shadi: artifacts/api-server/src/lib/til.ts
ALTER TABLE classes ADD COLUMN IF NOT EXISTS til TEXT;
ALTER TABLE announcements ADD COLUMN IF NOT EXISTS title_ru TEXT;
ALTER TABLE announcements ADD COLUMN IF NOT EXISTS content_ru TEXT;
