// 4/5 xonali kirish IDlari: yaratish va saqlash. O'quvchi va xodim modullari ham ishlatadi.
import crypto from "node:crypto";
import { query, queryOne } from "../../lib/db.js";
import { logger } from "../../lib/logger.js";

// ─── Sxema (server ishga tushganda, idempotent — Render free'da preDeploy yo'q) ──
const AUTH_SCHEMA_SQL = `
ALTER TABLE users ADD COLUMN IF NOT EXISTS login_id TEXT NOT NULL DEFAULT '';
ALTER TABLE staff ADD COLUMN IF NOT EXISTS login_id TEXT NOT NULL DEFAULT '';
DROP INDEX IF EXISTS idx_users_login_id;
CREATE UNIQUE INDEX IF NOT EXISTS idx_users_school_login_id ON users(maktab_id, login_id) WHERE login_id <> '';
CREATE UNIQUE INDEX IF NOT EXISTS idx_staff_login_id ON staff(login_id) WHERE login_id <> '';
CREATE TABLE IF NOT EXISTS auth_settings (
  id SMALLINT PRIMARY KEY, data JSONB NOT NULL DEFAULT '{}'::jsonb, updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);`;
void query(AUTH_SCHEMA_SQL)
  .then(() => logger.info("Kirish (auth login_id) sxemasi tayyor ✅"))
  .catch((err) => logger.error({ err }, "auth login_id sxemasini yaratishda xato"));

interface AuthSettings { admin_login_id?: string }
export async function getAuthSettings(): Promise<AuthSettings> {
  const row = await queryOne<{ data: AuthSettings }>("SELECT data FROM auth_settings WHERE id = 1").catch(() => null);
  return row?.data ?? {};
}
async function saveAuthSettings(next: AuthSettings): Promise<void> {
  await query(
    `INSERT INTO auth_settings (id, data, updated_at) VALUES (1, $1, NOW())
     ON CONFLICT (id) DO UPDATE SET data = $1, updated_at = NOW()`,
    [JSON.stringify(next)]
  );
}

// ─── 5 xonali ID ──────────────────────────────────────────────────────────
async function idTaken(code: string): Promise<boolean> {
  const [a, b] = await Promise.all([
    queryOne("SELECT 1 FROM users WHERE login_id = $1", [code]),
    queryOne("SELECT 1 FROM staff WHERE login_id = $1", [code]),
  ]);
  const s = await getAuthSettings();
  return !!a || !!b || s.admin_login_id === code;
}
// Kod formati: 3-maktab — eski (prefiks siz) 5 xonali. Boshqa maktablar:
// maktab raqami + 5 xona (1-maktab → 1xxxxx, 7-maktab → 7xxxxx). Kodlar
// butun tuman bo'yicha yagona (idTaken global tekshiradi).
// O'quvchi: 4 xonali (1000–9999, tuman bo'yicha yagona). Xodim/o'qituvchi: 5 xonali.
// O'quvchi kodi faqat o'z maktabi ichida yagona (kirishda maktab tanlanadi).
// Xodim kodi esa butun tuman bo'yicha yagona (ID+parol kirishi maktabsiz).
export async function genUniqueLoginId(schoolId: number = 3, kind: "student" | "staff" = "staff"): Promise<string> {
  const isStudent = kind === "student";
  // Prefiks ishlatilmaydi: maktab raqami 2 xonali bo'lsa kod 7 xonali bo'lib qolardi (xato edi).
  for (let i = 0; i < 200; i++) {
    const code = isStudent
      ? String(crypto.randomInt(1000, 10000))
      : String(crypto.randomInt(10000, 100000));
    const taken = isStudent
      ? await queryOne("SELECT 1 FROM users WHERE login_id = $1 AND maktab_id = $2", [code, schoolId])
      : await idTaken(code);
    if (!taken) return code;
  }
  throw new Error("Bo'sh ID topilmadi");
}
/** users/staff qatoriga login_id yo'q bo'lsa — maktabiga mos kod beradi va qaytaradi */
export async function ensureLoginId(table: "users" | "staff", id: string): Promise<string> {
  const row = await queryOne<{ login_id: string; maktab_id: number }>(`SELECT login_id, maktab_id FROM ${table} WHERE id = $1`, [id]);
  if (row?.login_id) return row.login_id;
  const code = await genUniqueLoginId(row?.maktab_id ?? 3, table === "users" ? "student" : "staff");
  await query(`UPDATE ${table} SET login_id = $1 WHERE id = $2`, [code, id]);
  return code;
}
export async function ensureAdminId(): Promise<string> {
  const s = await getAuthSettings();
  if (s.admin_login_id) return s.admin_login_id;
  const code = await genUniqueLoginId();
  await saveAuthSettings({ ...s, admin_login_id: code });
  return code;
}
