// Shaxsiy varaqa jadvali va kimning varaqasini kim ko'ra olishi.
import type { Request } from "express";
import { query, queryOne } from "../../lib/db.js";
import { logger } from "../../lib/logger.js";
import { Refusal } from "../../lib/reply-error.js";
import { getAuthUser, MANAGE_ROLES, schoolOf } from "../auth/session.js";
import { IS_HEAD } from "../staff/class-teacher.js";

// migrations/044_varaqa.sql bilan bir xil
export const tayyor = query(`
ALTER TABLE staff ADD COLUMN IF NOT EXISTS ish_boshladi DATE;
ALTER TABLE staff ADD COLUMN IF NOT EXISTS toifa TEXT NOT NULL DEFAULT '';
CREATE TABLE IF NOT EXISTS hujjatlar (
  id          UUID        PRIMARY KEY DEFAULT gen_random_uuid(),
  egasi       TEXT        NOT NULL CHECK (egasi IN ('oquvchi', 'xodim')),
  ega_id      UUID        NOT NULL,
  maktab_id   INT,
  tur         TEXT        NOT NULL,
  nom         TEXT        NOT NULL DEFAULT '',
  sana        DATE,
  mime        TEXT        NOT NULL,
  data        BYTEA       NOT NULL,
  kim         TEXT        NOT NULL DEFAULT '',
  kim_ism     TEXT        NOT NULL DEFAULT '',
  qoshildi    TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  ochirildi   TIMESTAMPTZ
);
CREATE INDEX IF NOT EXISTS hujjatlar_ega ON hujjatlar (egasi, ega_id) WHERE ochirildi IS NULL;
`).catch((err) => logger.error({ err }, "hujjatlar jadvalini yaratishda xato"));

export interface Kim { rol: string; id: string; login: string; ism: string; maktab: number | null }
export interface Ega {
  egasi: "oquvchi" | "xodim"; id: string; login: string; full_name: string; maktab_id: number | null; telegram_id: number | null;
  class_name: string; role: string; phone: string; birthday: string | null; jins: string; ish_boshladi: string | null; toifa: string;
}

export function kim(req: Request): Kim {
  const u = getAuthUser(req.headers.authorization) ?? {};
  return { rol: String(u["role"] ?? ""), id: String(u["id"] ?? ""), login: String(u["login"] ?? ""), ism: String(u["full_name"] ?? ""), maktab: schoolOf(u) };
}
export const rahbar = (k: Kim) => MANAGE_ROLES.includes(k.rol);

const OQUVCHI = `SELECT 'oquvchi' AS egasi, id::text AS id, login, full_name, maktab_id, telegram_id::float8 AS telegram_id, class_name, 'student' AS role,
  phone_number AS phone, birthday, jins, NULL AS ish_boshladi, '' AS toifa FROM users`;
const XODIM = `SELECT 'xodim' AS egasi, id::text AS id, login, full_name, maktab_id, telegram_id::float8 AS telegram_id, '' AS class_name, role,
  '' AS phone, birthday, '' AS jins, ish_boshladi, toifa FROM staff`;

/** So'ralgan varaqa egasi. `o` o'quvchi, `x` xodim, ikkalasi yo'q bo'lsa o'ziniki. Ruxsat bo'lmasa topilmadi deyiladi. */
export async function egaTop(k: Kim, q: { o?: unknown; x?: unknown }): Promise<Ega & { ozi: boolean }> {
  await tayyor;
  const o = typeof q.o === "string" ? q.o : "", x = typeof q.x === "string" ? q.x : "";
  const e = o ? await queryOne<Ega>(`${OQUVCHI} WHERE telegram_id::text = $1`, [o])
    : x ? await queryOne<Ega>(`${XODIM} WHERE id::text = $1`, [x])
    : k.rol === "student" ? await queryOne<Ega>(`${OQUVCHI} WHERE login = $1`, [k.login])
    : await queryOne<Ega>(`${XODIM} WHERE id::text = $1`, [k.id]);
  if (!e) throw new Refusal(404, "Varaqa topilmadi");
  const ozi = e.egasi === "oquvchi" ? k.rol === "student" && e.login === k.login : e.id === k.id;
  if (ozi) return { ...e, ozi };
  const maktabida = k.maktab === null || e.maktab_id === k.maktab;
  if (maktabida && rahbar(k)) return { ...e, ozi };
  if (maktabida && e.egasi === "oquvchi" && k.rol !== "student" && await queryOne(
    `SELECT 1 FROM staff s JOIN classes c ON ${IS_HEAD} WHERE s.id::text = $1 AND c.maktab_id = $2 AND c.name = $3`, [k.id, e.maktab_id, e.class_name])) return { ...e, ozi };
  throw new Refusal(404, "Varaqa topilmadi");
}
