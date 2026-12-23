-- 020: Olimpiada tanlovlari, zakovat, olimpiada e'loni va qo'llab-quvvatlash chati.
-- Kod shu jadvallarni ishlatadi, lekin ularni yaratadigan fayl yo'q edi.
-- Faqat yangi jadval va ustun qo'shadi. Mavjud ma'lumot o'zgarmaydi, qayta ishga tushirsa ham xavfsiz.
BEGIN;

-- ─── Tanlovlar ───────────────────────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS olimpiad_events (
  id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  nomi            TEXT NOT NULL,
  fan             TEXT NOT NULL,
  bosqich         TEXT NOT NULL DEFAULT 'maktab',
  holat           TEXT NOT NULL DEFAULT 'royhat_ochiq'
                  CHECK (holat IN ('royhat_ochiq', 'tugagan', 'natijalar_ellon')),
  sana_boshlanish DATE,
  sana_tugash     DATE,
  roy_tugash      DATE,
  joy             TEXT NOT NULL DEFAULT '',
  max_qatnashchi  INTEGER NOT NULL DEFAULT 0,
  sinf_from       INTEGER NOT NULL DEFAULT 1,
  sinf_to         INTEGER NOT NULL DEFAULT 11,
  tavsif          TEXT NOT NULL DEFAULT '',
  yil             INTEGER NOT NULL,
  created_by      TEXT NOT NULL DEFAULT '',
  created_at      TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS olimpiad_registrations (
  id           UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  event_id     UUID NOT NULL REFERENCES olimpiad_events(id) ON DELETE CASCADE,
  student_id   TEXT NOT NULL,
  student_name TEXT NOT NULL,
  sinf         TEXT NOT NULL DEFAULT '',
  created_at   TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (event_id, student_id)
);

CREATE TABLE IF NOT EXISTS olimpiad_results (
  id           UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  event_id     UUID NOT NULL REFERENCES olimpiad_events(id) ON DELETE CASCADE,
  student_id   TEXT NOT NULL,
  student_name TEXT NOT NULL,
  sinf         TEXT NOT NULL DEFAULT '',
  maktab       TEXT NOT NULL DEFAULT '',
  ball         DOUBLE PRECISION NOT NULL,
  orin         INTEGER,
  created_at   TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS idx_olimpiad_results_event ON olimpiad_results(event_id);

-- ─── Zakovat ─────────────────────────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS zakovat_sessions (
  id            UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  nomi          TEXT NOT NULL,
  sana          DATE,
  raundlar_soni INTEGER NOT NULL DEFAULT 3,
  savollar_soni INTEGER NOT NULL DEFAULT 5,
  holat         TEXT NOT NULL DEFAULT 'tayyorlanmoqda'
                CHECK (holat IN ('tayyorlanmoqda', 'jarayonda', 'tugagan')),
  created_at    TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS zakovat_teams (
  id         UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  session_id UUID NOT NULL REFERENCES zakovat_sessions(id) ON DELETE CASCADE,
  jamoa_nomi TEXT NOT NULL,
  azolar     TEXT[] NOT NULL DEFAULT '{}'
);
CREATE INDEX IF NOT EXISTS idx_zakovat_teams_session ON zakovat_teams(session_id);

CREATE TABLE IF NOT EXISTS zakovat_scores (
  id         UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  session_id UUID NOT NULL REFERENCES zakovat_sessions(id) ON DELETE CASCADE,
  team_id    UUID NOT NULL REFERENCES zakovat_teams(id) ON DELETE CASCADE,
  raund      INTEGER NOT NULL,
  ball       DOUBLE PRECISION NOT NULL DEFAULT 0,
  UNIQUE (session_id, team_id, raund)
);

-- ─── Olimpiada e'loni: jadval bor, ustunlari yetishmaydi ─────────────────────
CREATE TABLE IF NOT EXISTS olimpiada_announcements (
  id         UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  title      TEXT NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
ALTER TABLE olimpiada_announcements
  ADD COLUMN IF NOT EXISTS start_time TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  ADD COLUMN IF NOT EXISTS end_time   TIMESTAMPTZ,
  ADD COLUMN IF NOT EXISTS active     BOOLEAN NOT NULL DEFAULT TRUE,
  ADD COLUMN IF NOT EXISTS created_by TEXT;

-- ─── Qo'llab-quvvatlash chati ────────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS support_messages (
  id            UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id       TEXT NOT NULL,
  user_name     TEXT NOT NULL DEFAULT '',
  user_role     TEXT NOT NULL DEFAULT '',
  message       TEXT NOT NULL,
  is_from_admin BOOLEAN NOT NULL DEFAULT FALSE,
  is_read       BOOLEAN NOT NULL DEFAULT FALSE,
  created_at    TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS idx_support_messages_user ON support_messages(user_id, created_at);

COMMIT;
