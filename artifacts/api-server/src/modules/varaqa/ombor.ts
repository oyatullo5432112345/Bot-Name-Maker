// Shaxsiy varaqa jadvali va kimning varaqasini kim ko'ra olishi.
import { telefonTayyor } from "../auth/telefon.js";
import type { Request } from "express";
import { query, queryOne } from "../../lib/db.js";
import { logger } from "../../lib/logger.js";
import { Refusal } from "../../lib/reply-error.js";
import { getAuthUser, MANAGE_ROLES, schoolOf } from "../auth/session.js";
import { namunami, namunaSinf } from "../admin/namuna.js";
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

export interface Kim { rol: string; id: string; login: string; ism: string; maktab: number | null; /** Bosh admin namuna profil bilan ko'ryapti */ namuna?: { sinf: string | null; class_name: string } }
export interface Ega {
  egasi: "oquvchi" | "xodim"; id: string; login: string; full_name: string; maktab_id: number | null; telegram_id: number | null;
  class_name: string; role: string; phone: string; telefon_ozi: string; telefon_tg: string; birthday: string | null; jins: string; ish_boshladi: string | null; toifa: string;
  /** Arxivda bo'lsa: qachon va nima sabab */
  arxiv?: { holat: string; sana: string; oquv_yili: number; izoh: string };
}

export function kim(req: Request): Kim {
  const u = getAuthUser(req.headers.authorization) ?? {};
  return { rol: String(u["role"] ?? ""), id: String(u["id"] ?? ""), login: String(u["login"] ?? ""), ism: String(u["full_name"] ?? ""), maktab: schoolOf(u),
    ...(namunami(u) ? { namuna: { sinf: namunaSinf(u)?.name ?? null, class_name: String(u["class_name"] ?? "") } } : {}) };
}
export const rahbar = (k: Kim) => MANAGE_ROLES.includes(k.rol);

const OQUVCHI = `SELECT 'oquvchi' AS egasi, id::text AS id, login, full_name, maktab_id, telegram_id::float8 AS telegram_id, class_name, 'student' AS role,
  phone_number AS phone, telefon_ozi, telefon_tg, birthday, jins, NULL AS ish_boshladi, '' AS toifa FROM users`;
const XODIM = `SELECT 'xodim' AS egasi, id::text AS id, login, full_name, maktab_id, telegram_id::float8 AS telegram_id, '' AS class_name, role,
  '' AS phone, telefon_ozi, telefon_tg, birthday, '' AS jins, ish_boshladi, toifa FROM staff`;

/** So'ralgan varaqa egasi. `o` o'quvchi, `x` xodim, `a` arxivdagi odam, hech biri yo'q bo'lsa o'ziniki. Ruxsat bo'lmasa topilmadi deyiladi. */
export async function egaTop(k: Kim, q: { o?: unknown; x?: unknown; a?: unknown }): Promise<Ega & { ozi: boolean }> {
  await Promise.all([tayyor, telefonTayyor]);
  if (typeof q.a === "string" && q.a) {
    if (!rahbar(k)) throw new Refusal(404, "Varaqa topilmadi");
    const r = await queryOne<{ tur: Ega["egasi"]; id: string; maktab_id: number; full_name: string; sinf: string; holat: string; sana: string; oquv_yili: number; izoh: string; q: Record<string, string | null> }>(
      `SELECT tur, id::text AS id, maktab_id, full_name, sinf, holat, sana, oquv_yili, izoh, qator - 'password' AS q FROM arxiv
        WHERE id::text = $1 AND tiklandi IS NULL AND ($2::int IS NULL OR maktab_id = $2)`, [q.a, k.maktab]);
    if (!r) throw new Refusal(404, "Varaqa topilmadi");
    const m = (nom: string) => r.q[nom] ?? "";
    return {
      egasi: r.tur, id: r.id, login: m("login"), full_name: r.full_name, maktab_id: r.maktab_id, telegram_id: null, class_name: r.sinf, role: m("role"),
      phone: m("phone_number"), telefon_ozi: m("telefon_ozi"), telefon_tg: m("telefon_tg"), birthday: m("birthday") || null, jins: m("jins"), ish_boshladi: m("ish_boshladi") || null, toifa: m("toifa"), ozi: false,
      arxiv: { holat: r.holat, sana: r.sana, oquv_yili: r.oquv_yili, izoh: r.izoh },
    };
  }
  const o = typeof q.o === "string" ? q.o : "", x = typeof q.x === "string" ? q.x : "";
  if (!o && !x && k.namuna) return {
    egasi: k.rol === "student" ? "oquvchi" : "xodim", id: k.id, login: k.login, full_name: k.ism, maktab_id: k.maktab, telegram_id: null, class_name: k.rol === "student" ? k.namuna.class_name : "", role: k.rol,
    phone: "", telefon_ozi: "", telefon_tg: "", birthday: null, jins: "", ish_boshladi: null, toifa: "", ozi: true,
  };
  const e = o ? await queryOne<Ega>(`${OQUVCHI} WHERE telegram_id::text = $1`, [o])
    : x ? await queryOne<Ega>(`${XODIM} WHERE id::text = $1`, [x])
    : k.rol === "student" ? await queryOne<Ega>(`${OQUVCHI} WHERE login = $1`, [k.login])
    : await queryOne<Ega>(`${XODIM} WHERE id::text = $1`, [k.id]);
  if (!e) throw new Refusal(404, "Varaqa topilmadi");
  const ozi = e.egasi === "oquvchi" ? k.rol === "student" && e.login === k.login : e.id === k.id;
  if (ozi) return { ...e, ozi };
  const maktabida = k.maktab === null || e.maktab_id === k.maktab;
  if (maktabida && rahbar(k)) return { ...e, ozi };
  if (maktabida && e.egasi === "oquvchi" && k.namuna?.sinf && k.namuna.sinf === e.class_name) return { ...e, ozi };
  if (maktabida && e.egasi === "oquvchi" && k.rol !== "student" && await queryOne(
    `SELECT 1 FROM staff s JOIN classes c ON ${IS_HEAD} WHERE s.id::text = $1 AND c.maktab_id = $2 AND c.name = $3`, [k.id, e.maktab_id, e.class_name])) return { ...e, ozi };
  throw new Refusal(404, "Varaqa topilmadi");
}

/** Kimning o'quvchilariga mas'ul: rahbariyat butun maktabga, sinf rahbari o'z sinfiga. Qolganlarga 403 */
export async function boshqaradi(k: Kim): Promise<{ mid: number; sinf: string | null }> {
  if (rahbar(k)) {
    if (k.maktab === null) throw new Refusal(400, "Avval maktabni tanlang");
    return { mid: k.maktab, sinf: null };
  }
  if (k.namuna?.sinf && k.maktab !== null) return { mid: k.maktab, sinf: k.namuna.sinf };
  const c = k.rol === "student" ? null : await queryOne<{ name: string; maktab_id: number }>(
    `SELECT c.name, c.maktab_id FROM staff s JOIN classes c ON ${IS_HEAD} WHERE s.id::text = $1 LIMIT 1`, [k.id]);
  if (!c) throw new Refusal(403, "Ruxsat yo'q");
  return { mid: c.maktab_id, sinf: c.name };
}
