// Arxiv ombori: ketgan odam faol ro'yxatdan (staff, users) shu jadvalga ko'chadi, shuning uchun qolgan bo'limlar uni ko'rmaydi.
// Baho, davomat, tanga va hujjatlar login yoki id bo'yicha o'z joyida qoladi.
import { query, type Db } from "../../lib/db.js";
import { logger } from "../../lib/logger.js";
import { Refusal } from "../../lib/reply-error.js";
import { genUniqueLoginId } from "../auth/login-id.js";
import { bekorQil } from "../auth/session.js";

export type Tur = "oquvchi" | "xodim";
const JADVAL: Record<Tur, string> = { oquvchi: "users", xodim: "staff" };

// migrations/045_arxiv.sql bilan bir xil
export const tayyor = query(`
CREATE TABLE IF NOT EXISTS arxiv (
  id          UUID        PRIMARY KEY,
  tur         TEXT        NOT NULL CHECK (tur IN ('oquvchi', 'xodim')),
  holat       TEXT        NOT NULL CHECK (holat IN ('ketgan', 'bitirgan')),
  maktab_id   INT         NOT NULL,
  full_name   TEXT        NOT NULL,
  sinf        TEXT        NOT NULL DEFAULT '',
  oquv_yili   INT         NOT NULL,
  sana        DATE        NOT NULL,
  izoh        TEXT        NOT NULL DEFAULT '',
  qator       JSONB       NOT NULL,
  kim         TEXT        NOT NULL DEFAULT '',
  vaqt        TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  tiklandi    TIMESTAMPTZ
);
CREATE INDEX IF NOT EXISTS arxiv_maktab ON arxiv (maktab_id, tur, oquv_yili) WHERE tiklandi IS NULL;
`).then(async () => bekorQil((await query<{ id: string }>("SELECT id::text AS id FROM arxiv WHERE tiklandi IS NULL")).map((r) => r.id)))
  .catch((err) => logger.error({ err }, "arxiv jadvalini yaratishda xato"));

/** O'quv yili boshlangan yil: 1-sentabrdan yangisi */
export const oquvYili = (sana: string): number => Number(sana.slice(0, 4)) - (Number(sana.slice(5, 7)) < 9 ? 1 : 0);

export interface Ketish { holat: "ketgan" | "bitirgan"; sana: string; izoh: string; kim: string; oquv_yili?: number }

/** Odamlarni arxivga ko'chiradi. Tranzaksiya ichida chaqiriladi, keyin `bekorQil` kerak: eski kirishlari yopiladi. */
export async function arxivla(db: Db, tur: Tur, ids: string[], k: Ketish): Promise<string[]> {
  if (tur === "xodim") {
    await db("UPDATE timetable SET teacher_id = NULL WHERE teacher_id::text = ANY($1)", [ids]);
  }
  const sinf = tur === "oquvchi" ? "q.class_name" : "COALESCE((SELECT c.name FROM classes c WHERE c.id = q.class_id OR c.teacher_id = q.id ORDER BY (c.id = q.class_id) DESC NULLS LAST LIMIT 1), '')";
  const r = await db<{ id: string }>(
    `WITH q AS (DELETE FROM ${JADVAL[tur]} WHERE id::text = ANY($1) RETURNING *)
     INSERT INTO arxiv (id, tur, holat, maktab_id, full_name, sinf, oquv_yili, sana, izoh, qator, kim)
     SELECT q.id, $2, $3, q.maktab_id, q.full_name, ${sinf}, $4, $5, $6, to_jsonb(q), $7 FROM q
     ON CONFLICT (id) DO UPDATE SET holat = EXCLUDED.holat, maktab_id = EXCLUDED.maktab_id, full_name = EXCLUDED.full_name, sinf = EXCLUDED.sinf,
       oquv_yili = EXCLUDED.oquv_yili, sana = EXCLUDED.sana, izoh = EXCLUDED.izoh, qator = EXCLUDED.qator, kim = EXCLUDED.kim, vaqt = NOW(), tiklandi = NULL
     RETURNING id::text AS id`,
    [ids, tur, k.holat, k.oquv_yili ?? oquvYili(k.sana), k.sana, k.izoh, k.kim]);
  return r.map((x) => x.id);
}

/** Arxivdagi odamni o'z joyiga qaytaradi. Shu orada kirish ID band bo'lgan bo'lsa yangisi beriladi. */
export async function tikla(db: Db, id: string, sinf?: string): Promise<{ full_name: string; yangi_id: boolean }> {
  const [a] = await db<{ tur: Tur; full_name: string; maktab_id: number; login_id: string }>(
    "UPDATE arxiv SET tiklandi = NOW() WHERE id::text = $1 AND tiklandi IS NULL RETURNING tur, full_name, maktab_id, COALESCE(qator->>'login_id', '') AS login_id", [id]);
  if (!a) throw new Refusal(404, "Arxivda topilmadi");
  const jadval = JADVAL[a.tur];
  // Arxivlangandan keyin jadvalga yangi ustun qo'shilgan bo'lsa u o'zining odatiy qiymatini oladi
  const [u] = await db<{ ustunlar: string }>(
    `SELECT string_agg(quote_ident(c.column_name), ', ') AS ustunlar FROM information_schema.columns c, arxiv a
      WHERE c.table_schema = current_schema() AND c.table_name = $2 AND a.id::text = $1 AND a.qator ? c.column_name`, [id, jadval]);
  // O'quvchi IDsi o'z maktabida, xodimniki butun tumanda yagona
  const [band] = !a.login_id ? [] : a.tur === "oquvchi" ? await db("SELECT 1 FROM users WHERE login_id = $1 AND maktab_id = $2", [a.login_id, a.maktab_id])
    : await db("SELECT 1 FROM users WHERE login_id = $1 UNION ALL SELECT 1 FROM staff WHERE login_id = $1", [a.login_id]);
  const ozgar: Record<string, unknown> = {};
  if (band) ozgar["login_id"] = await genUniqueLoginId(a.maktab_id, a.tur === "oquvchi" ? "student" : undefined);
  if (a.tur === "oquvchi" && sinf) ozgar["class_name"] = sinf;
  if (a.tur === "xodim") ozgar["class_id"] = null; // sinfiga boshqa rahbar tayinlangan bo'lishi mumkin
  try {
    await db(`INSERT INTO ${jadval} (${u!.ustunlar}) SELECT ${u!.ustunlar} FROM jsonb_populate_record(NULL::${jadval}, (SELECT a.qator || $2::jsonb FROM arxiv a WHERE a.id::text = $1))`, [id, JSON.stringify(ozgar)]);
  } catch (err) {
    if ((err as { code?: string }).code === "23505") throw new Refusal(409, `${a.full_name} ro'yxatda bor yoki uning logini band`);
    throw err;
  }
  return { full_name: a.full_name, yangi_id: !!band };
}
