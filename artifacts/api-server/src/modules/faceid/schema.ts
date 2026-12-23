// Face ID jadvallari: server ishga tushganda yaratiladi (idempotent).
// face_checkins har yozilganda trigger uni face_checkins_arxiv ga nusxalaydi — hisobotlar arxivdan o'qiydi.
import { query } from "../../lib/db.js";
import { logger } from "../../lib/logger.js";

const FACE_SCHEMA_SQL = `
CREATE TABLE IF NOT EXISTS face_profiles (
  student_login TEXT PRIMARY KEY,
  descriptors   JSONB NOT NULL,
  consent       BOOLEAN NOT NULL DEFAULT FALSE,
  consent_by    TEXT NOT NULL DEFAULT '',
  enrolled_by   TEXT NOT NULL DEFAULT '',
  created_at    TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at    TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE TABLE IF NOT EXISTS face_checkins (
  id            UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  student_login TEXT NOT NULL,
  student_name  TEXT NOT NULL DEFAULT '',
  class_name    TEXT NOT NULL DEFAULT '',
  date          DATE NOT NULL,
  checked_at    TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  status        TEXT NOT NULL DEFAULT 'present',
  distance      REAL,
  device        TEXT NOT NULL DEFAULT '',
  UNIQUE (student_login, date)
);
CREATE INDEX IF NOT EXISTS idx_face_checkins_date ON face_checkins(date, class_name);
ALTER TABLE face_checkins ADD COLUMN IF NOT EXISTS left_at TIMESTAMPTZ;
ALTER TABLE face_checkins ADD COLUMN IF NOT EXISTS left_early BOOLEAN NOT NULL DEFAULT FALSE;
ALTER TABLE face_checkins ADD COLUMN IF NOT EXISTS excused BOOLEAN NOT NULL DEFAULT FALSE;
ALTER TABLE face_checkins ADD COLUMN IF NOT EXISTS excuse_reason TEXT NOT NULL DEFAULT '';
ALTER TABLE face_checkins ADD COLUMN IF NOT EXISTS excused_by TEXT NOT NULL DEFAULT '';
ALTER TABLE face_checkins ADD COLUMN IF NOT EXISTS truant BOOLEAN NOT NULL DEFAULT FALSE;
ALTER TABLE face_checkins ADD COLUMN IF NOT EXISTS club BOOLEAN NOT NULL DEFAULT FALSE;
ALTER TABLE face_checkins ALTER COLUMN checked_at DROP NOT NULL;
CREATE TABLE IF NOT EXISTS face_settings (
  id         SMALLINT PRIMARY KEY,
  data       JSONB NOT NULL DEFAULT '{}'::jsonb,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
-- Har maktab o'z sozlamasini (tugash vaqti va h.k.) belgilaydi; 2 smenali maktabda
-- har smenaga alohida. smena = 0 → maktabning umumiy (1 smenali yoki standart) sozlamasi.
CREATE TABLE IF NOT EXISTS face_settings_school (
  maktab_id  INTEGER  NOT NULL,
  smena      SMALLINT NOT NULL DEFAULT 0,
  data       JSONB    NOT NULL DEFAULT '{}'::jsonb,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  PRIMARY KEY (maktab_id, smena)
);
-- "Muntazam kelmaydigan" o'quvchilar — doimiy belgi (yil oxirigacha).
CREATE TABLE IF NOT EXISTS face_chronic (
  student_login TEXT PRIMARY KEY,
  class_name    TEXT NOT NULL DEFAULT '',
  note          TEXT NOT NULL DEFAULT '',
  marked_by     TEXT NOT NULL DEFAULT '',
  until         DATE,
  created_at    TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  maktab_id     INTEGER
);
-- #11: chorakda 36 soat chegarasidan o'tgan o'quvchilar — bir chorakda bir marta ogohlantiriladi.
CREATE TABLE IF NOT EXISTS hour_limit_alerts (
  student_login TEXT NOT NULL,
  quarter_start DATE NOT NULL,
  maktab_id     INTEGER,
  class_name    TEXT NOT NULL DEFAULT '',
  hours         INTEGER NOT NULL DEFAULT 0,
  created_at    TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  PRIMARY KEY (student_login, quarter_start)
);
-- Davomat xabarlari pauzasi: maktab_id = 0 → barcha maktablar
CREATE TABLE IF NOT EXISTS face_msg_pause (
  maktab_id  INT PRIMARY KEY,
  paused     BOOLEAN NOT NULL DEFAULT FALSE,
  by_name    TEXT NOT NULL DEFAULT '',
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
-- "Bugungi davomat" sahifasidagi arxiv: true = arxivda, false = faol (qo'lda tiklangan).
-- Yozuv yo'q bo'lsa — Face ID aniqlaganlar arxivda, qolganlari faol.
CREATE TABLE IF NOT EXISTS face_today_archive (
  student_login TEXT NOT NULL,
  date          DATE NOT NULL,
  archived      BOOLEAN NOT NULL,
  by_name       TEXT NOT NULL DEFAULT '',
  updated_at    TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  PRIMARY KEY (student_login, date)
);`;

const COLS = `student_login, student_name, class_name, date, checked_at, status, distance, device,
  left_at, left_early, excused, excuse_reason, excused_by, truant, club, maktab_id`;

const STEPS: [string, string][] = [
  ["jadvallar", FACE_SCHEMA_SQL],
  ["arxiv_table", `CREATE TABLE IF NOT EXISTS face_checkins_arxiv (
    student_login TEXT NOT NULL, student_name TEXT NOT NULL DEFAULT '', class_name TEXT NOT NULL DEFAULT '',
    date DATE NOT NULL, checked_at TIMESTAMPTZ, status TEXT NOT NULL DEFAULT 'present', distance REAL,
    device TEXT NOT NULL DEFAULT '', left_at TIMESTAMPTZ, left_early BOOLEAN NOT NULL DEFAULT FALSE,
    excused BOOLEAN NOT NULL DEFAULT FALSE, excuse_reason TEXT NOT NULL DEFAULT '',
    excused_by TEXT NOT NULL DEFAULT '', truant BOOLEAN NOT NULL DEFAULT FALSE,
    club BOOLEAN NOT NULL DEFAULT FALSE, maktab_id INT NOT NULL DEFAULT 3,
    archived_at TIMESTAMPTZ NOT NULL DEFAULT NOW(), PRIMARY KEY (student_login, date))`],
  ["backfill", `INSERT INTO face_checkins_arxiv (${COLS}) SELECT ${COLS} FROM face_checkins
    ON CONFLICT (student_login, date) DO NOTHING`],
  ["fn", `CREATE OR REPLACE FUNCTION face_checkins_to_arxiv() RETURNS trigger AS $fn$
  BEGIN
    INSERT INTO face_checkins_arxiv (${COLS}) VALUES (NEW.student_login, NEW.student_name, NEW.class_name,
      NEW.date, NEW.checked_at, NEW.status, NEW.distance, NEW.device, NEW.left_at, NEW.left_early,
      NEW.excused, NEW.excuse_reason, NEW.excused_by, NEW.truant, NEW.club, NEW.maktab_id)
    ON CONFLICT (student_login, date) DO UPDATE SET student_name = EXCLUDED.student_name,
      class_name = EXCLUDED.class_name, checked_at = EXCLUDED.checked_at, status = EXCLUDED.status,
      distance = EXCLUDED.distance, device = EXCLUDED.device, left_at = EXCLUDED.left_at,
      left_early = EXCLUDED.left_early, excused = EXCLUDED.excused, excuse_reason = EXCLUDED.excuse_reason,
      excused_by = EXCLUDED.excused_by, truant = EXCLUDED.truant, club = EXCLUDED.club,
      maktab_id = EXCLUDED.maktab_id, archived_at = NOW();
    RETURN NEW;
  END;
  $fn$ LANGUAGE plpgsql`],
  ["trg_drop", "DROP TRIGGER IF EXISTS trg_face_checkins_arxiv ON face_checkins"],
  ["trg", `CREATE TRIGGER trg_face_checkins_arxiv AFTER INSERT OR UPDATE ON face_checkins
    FOR EACH ROW EXECUTE FUNCTION face_checkins_to_arxiv()`],
  ["absence", `CREATE TABLE IF NOT EXISTS absence_notices (
    id SERIAL PRIMARY KEY, student_login TEXT NOT NULL, date DATE NOT NULL, reason TEXT NOT NULL DEFAULT '',
    created_by TEXT NOT NULL DEFAULT '', maktab_id INT NOT NULL DEFAULT 3, created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    UNIQUE (student_login, date))`],
  ["exits", `CREATE TABLE IF NOT EXISTS exit_requests (
    id SERIAL PRIMARY KEY, student_login TEXT NOT NULL, student_name TEXT NOT NULL DEFAULT '',
    class_name TEXT NOT NULL DEFAULT '', date DATE NOT NULL, leave_time TEXT NOT NULL DEFAULT '',
    reason TEXT NOT NULL DEFAULT '', requested_by TEXT NOT NULL DEFAULT '',
    status TEXT NOT NULL DEFAULT 'pending', decided_by TEXT NOT NULL DEFAULT '',
    decided_at TIMESTAMPTZ, maktab_id INT NOT NULL DEFAULT 3, created_at TIMESTAMPTZ NOT NULL DEFAULT NOW())`],
];

void (async () => {
  for (const [name, sql] of STEPS) {
    // Bitta qadamdagi xato qolganlarini to'xtatmaydi
    await query(sql).catch((err) => logger.error({ err, step: name }, "Face ID sxemasini yaratishda xato"));
  }
  logger.info("Face ID jadvallari tekshirildi");
})();
