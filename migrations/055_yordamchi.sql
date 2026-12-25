-- Qo'llab-quvvatlash: savolga avval platformaning o'zi javob beradi. yordamchi = TRUE savol ham, javobi ham shu yozishmaga tegishli.
-- mavzu: javob mavzusi, 'topilmadi' (javob yo'q) yoki 'adminga' (odam admin bilan bog'lanishni so'radi).
ALTER TABLE support_messages
  ADD COLUMN IF NOT EXISTS yordamchi BOOLEAN NOT NULL DEFAULT FALSE,
  ADD COLUMN IF NOT EXISTS mavzu     TEXT    NOT NULL DEFAULT '';
CREATE INDEX IF NOT EXISTS support_messages_yordamchi ON support_messages (created_at DESC) WHERE yordamchi;
