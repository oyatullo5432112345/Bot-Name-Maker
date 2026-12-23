-- 021: Elektron kutubxona jadvallari.
-- Avval ularni server har ishga tushganda o'zi yaratardi. Mavjud ma'lumot o'zgarmaydi, qayta ishga tushirsa ham xavfsiz.
BEGIN;

CREATE TABLE IF NOT EXISTS elib_books (
  id          UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  title       TEXT NOT NULL,
  author      TEXT NOT NULL DEFAULT '',
  cover_url   TEXT NOT NULL DEFAULT '',
  pdf_url     TEXT NOT NULL DEFAULT '',
  audio_url   TEXT NOT NULL DEFAULT '',
  excerpt     TEXT NOT NULL DEFAULT '',
  description TEXT NOT NULL DEFAULT '',
  questions   JSONB NOT NULL DEFAULT '[]'::jsonb,
  added_by    TEXT NOT NULL DEFAULT '',
  maktab_id   INT,
  created_at  TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE TABLE IF NOT EXISTS elib_borrows (
  id            UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  book_id       UUID NOT NULL,
  student_login TEXT NOT NULL,
  student_name  TEXT NOT NULL DEFAULT '',
  class_name    TEXT NOT NULL DEFAULT '',
  borrowed_at   TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  due_at        TIMESTAMPTZ NOT NULL,
  returned_at   TIMESTAMPTZ,
  quiz_passed   BOOLEAN NOT NULL DEFAULT FALSE,
  quiz_score    INT NOT NULL DEFAULT -1,
  maktab_id     INT,
  created_at    TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS idx_elib_borrow_student ON elib_borrows(student_login);
CREATE INDEX IF NOT EXISTS idx_elib_borrow_book ON elib_borrows(book_id);
CREATE TABLE IF NOT EXISTS elib_messages (
  id         UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  from_login TEXT NOT NULL,
  from_name  TEXT NOT NULL DEFAULT '',
  class_name TEXT NOT NULL DEFAULT '',
  body       TEXT NOT NULL,
  seen       BOOLEAN NOT NULL DEFAULT FALSE,
  maktab_id  INT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
-- To'g'ridan-to'g'ri yuklangan fayllar (havolasiz): PDF va audio base64 ko'rinishda saqlanadi.
-- Ro'yxatda YUBORILMAYDI — faqat /elib/file/:bookId/:kind orqali oqib olinadi.
CREATE TABLE IF NOT EXISTS elib_files (
  book_id UUID NOT NULL,
  kind    TEXT NOT NULL,
  mime    TEXT NOT NULL DEFAULT '',
  data    TEXT NOT NULL DEFAULT '',
  size    INTEGER NOT NULL DEFAULT 0,
  PRIMARY KEY (book_id, kind)
);

COMMIT;
