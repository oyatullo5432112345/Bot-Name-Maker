// Bir sinfni boshqasiga qo'shish yoki undan bir necha o'quvchini ko'chirish. Hammasi ko'chsa eski sinf yopiladi.
// Baho, davomat va tangalar o'quvchi logini bo'yicha turadi: ularga tegilmaydi.
import { inTransaction, query, type Db } from "../../lib/db.js";
import { logger } from "../../lib/logger.js";
import { Refusal } from "../../lib/reply-error.js";
import { sinfiOzgardi } from "../auth/session.js";
import { daraja, tayyor as oquvYiliTayyor } from "../oquv-yili/otish.js";
import { IS_HEAD } from "../staff/class-teacher.js";

// migrations/048_sinf_kochirish.sql bilan bir xil
export const tayyor = oquvYiliTayyor.then(() => query(`
CREATE TABLE IF NOT EXISTS sinf_kochirish (
  id          UUID        PRIMARY KEY DEFAULT gen_random_uuid(),
  maktab_id   INT         NOT NULL,
  manba       TEXT        NOT NULL,
  qabul_id    UUID        NOT NULL,
  qabul       TEXT        NOT NULL,
  soni        INT         NOT NULL,
  yopildi     BOOLEAN     NOT NULL,
  nusxa       JSONB       NOT NULL,
  kim         TEXT        NOT NULL DEFAULT '',
  vaqt        TIMESTAMPTZ NOT NULL,
  qaytarildi  TIMESTAMPTZ
);
CREATE INDEX IF NOT EXISTS sinf_kochirish_maktab ON sinf_kochirish (maktab_id, vaqt DESC);
`)).then(async () => {
  // Kirgan odamning tokenida eski sinf nomi yozilgan (30 kun): server qayta ishga tushsa ham yangisi bilan ishlaydi
  const rows = await query<{ manba: string; qabul: string; nusxa: Nusxa; ms: number; q: number | null }>(
    `SELECT manba, qabul, nusxa, (EXTRACT(EPOCH FROM vaqt) * 1000)::float8 AS ms, (EXTRACT(EPOCH FROM qaytarildi) * 1000)::float8 AS q
       FROM sinf_kochirish WHERE GREATEST(vaqt, qaytarildi) > NOW() - INTERVAL '31 days'`);
  rows.flatMap((r) => [{ ...r, ortga: false }, ...(r.q ? [{ ...r, ms: r.q, ortga: true }] : [])]).sort((a, b) => a.ms - b.ms)
    .forEach((r) => tokenlar(r.nusxa, r.ortga ? r.manba : r.qabul, r.ortga, r.ms));
}).catch((err) => logger.error({ err }, "sinf_kochirish jadvalini yaratishda xato"));

interface Nusxa {
  oquvchilar: string[]; rahbarlar: string[]; rahbarKochdi: boolean; jadvalKochdi: boolean; fanlarKochdi: boolean;
  sinf: unknown[]; jadval: unknown[]; fanlar: unknown[]; guruhlar: { chat_id: string }[];
}
function tokenlar(n: Nusxa, sinf: string, ortga: boolean, ms: number): void {
  n.oquvchilar.forEach((id) => sinfiOzgardi(id, sinf, ms));
  n.rahbarlar.forEach((id, i) => sinfiOzgardi(id, ortga || (n.rahbarKochdi && i === 0) ? sinf : "", ms));
}

interface Sinf { id: string; name: string; teacher_id: string | null }

export async function kochir(mid: number, manbaId: string, qabulId: string, loginlar: string[] | null, kim: string) {
  await tayyor;
  if (manbaId === qabulId) throw new Refusal(400, "Boshqa sinfni tanlang");
  const vaqt = new Date();
  const r = await inTransaction(async (db) => {
    const sinflar = await db<Sinf>("SELECT id::text AS id, name, teacher_id::text AS teacher_id FROM classes WHERE maktab_id = $1 AND id::text = ANY($2) ORDER BY id FOR UPDATE", [mid, [manbaId, qabulId]]);
    const manba = sinflar.find((s) => s.id === manbaId), qabul = sinflar.find((s) => s.id === qabulId);
    if (!manba || !qabul) throw new Refusal(404, "Sinf topilmadi");
    if (daraja(manba.name) !== daraja(qabul.name)) throw new Refusal(400, "Faqat bir xil sinflar qo'shiladi: masalan 10-B faqat 10-sinflarga");
    const hamma = await db<{ id: string; login: string }>("SELECT id::text AS id, login FROM users WHERE maktab_id = $1 AND class_name = $2", [mid, manba.name]);
    const kochadi = loginlar ? hamma.filter((o) => loginlar.includes(o.login)) : hamma;
    if (loginlar && !kochadi.length) throw new Refusal(400, "O'quvchilarni tanlang");
    const yopiladi = kochadi.length === hamma.length;
    const n: Nusxa = { oquvchilar: kochadi.map((o) => o.id), rahbarlar: [], rahbarKochdi: false, jadvalKochdi: false, fanlarKochdi: false, sinf: [], jadval: [], fanlar: [], guruhlar: [] };
    await db("UPDATE users SET class_name = $1 WHERE id::text = ANY($2)", [qabul.name, n.oquvchilar]);
    if (yopiladi) await yop(db, manba, qabul, n);
    const [q] = await db<{ id: string }>(
      "INSERT INTO sinf_kochirish (maktab_id, manba, qabul_id, qabul, soni, yopildi, nusxa, kim, vaqt) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9) RETURNING id::text AS id",
      [mid, manba.name, qabul.id, qabul.name, kochadi.length, yopiladi, JSON.stringify(n), kim, vaqt]);
    return { n, javob: { id: q!.id, manba: manba.name, qabul: qabul.name, soni: kochadi.length, yopildi: yopiladi } };
  });
  tokenlar(r.n, r.javob.qabul, false, vaqt.getTime());
  return r.javob;
}

/** Yopilayotgan sinfda bor, qabul qiluvchida yo'q narsa (rahbar, dars jadvali, fanlar) unga o'tadi. Telegram guruhi doim o'tadi */
async function yop(db: Db, manba: Sinf, qabul: Sinf, n: Nusxa): Promise<void> {
  const nusxa = (sql: string) => db<{ j: never[] }>(`SELECT COALESCE(jsonb_agg(to_jsonb(x)), '[]') AS j FROM (${sql}) x`, [manba.id]).then((r) => r[0]!.j);
  n.sinf = await nusxa("SELECT * FROM classes WHERE id::text = $1");
  n.jadval = await nusxa("SELECT * FROM timetable WHERE class_id::text = $1");
  n.fanlar = await nusxa("SELECT * FROM teacher_subjects WHERE class_id::text = $1");
  n.guruhlar = await nusxa("SELECT chat_id::text AS chat_id FROM tg_chats WHERE class_id::text = $1");
  const rahbarlar = (id: string) => db<{ id: string }>(`SELECT s.id::text AS id FROM staff s JOIN classes c ON ${IS_HEAD} WHERE c.id::text = $1 ORDER BY (s.id = c.teacher_id) DESC NULLS LAST`, [id]);
  n.rahbarlar = (await rahbarlar(manba.id)).map((s) => s.id);
  n.rahbarKochdi = n.rahbarlar.length > 0 && (await rahbarlar(qabul.id)).length === 0;
  await db("UPDATE staff SET class_id = NULL WHERE class_id::text = $1", [manba.id]);
  if (n.rahbarKochdi) {
    await db("UPDATE staff SET class_id = $1 WHERE id::text = $2", [qabul.id, n.rahbarlar[0]]);
    await db("UPDATE classes SET teacher_id = $2 WHERE id = $1", [qabul.id, n.rahbarlar[0]]);
  }
  const kochsin = async (jadval: "timetable" | "teacher_subjects") => (await db(
    `UPDATE ${jadval} SET class_id = $2 WHERE class_id::text = $1 AND NOT EXISTS (SELECT 1 FROM ${jadval} WHERE class_id = $2) RETURNING 1`, [manba.id, qabul.id])).length > 0;
  n.jadvalKochdi = await kochsin("timetable");
  n.fanlarKochdi = await kochsin("teacher_subjects");
  await db("UPDATE tg_chats SET class_id = $2 WHERE class_id::text = $1", [manba.id, qabul.id]);
  await db("DELETE FROM classes WHERE id::text = $1", [manba.id]);
}

export async function qaytar(mid: number, id: string): Promise<void> {
  await tayyor;
  const vaqt = new Date();
  try {
    const r = await inTransaction(async (db) => {
      const [k] = await db<{ manba: string; qabul: string; qabul_id: string; yopildi: boolean; nusxa: Nusxa }>(
        "UPDATE sinf_kochirish SET qaytarildi = $3 WHERE maktab_id = $1 AND id::text = $2 AND qaytarildi IS NULL RETURNING manba, qabul, qabul_id::text AS qabul_id, yopildi, nusxa", [mid, id, vaqt]);
      if (!k) throw new Refusal(404, "Qaytariladigan narsa yo'q");
      const { nusxa: n } = k, j = JSON.stringify(n);
      const [q] = await db("SELECT 1 FROM classes WHERE id::text = $1 AND name = $2 FOR UPDATE", [k.qabul_id, k.qabul]);
      if (!q) throw new Refusal(409, `${k.qabul} sinfi keyin o'zgargan, endi ortga qaytarib bo'lmaydi`);
      if (k.yopildi) {
        await db(`INSERT INTO classes (id, name, teacher_id, created_at, maktab_id, smena, til)
          SELECT m.id, m.name, (SELECT s.id FROM staff s WHERE s.id = m.teacher_id), m.created_at, m.maktab_id, m.smena, m.til FROM jsonb_populate_recordset(NULL::classes, $1::jsonb->'sinf') m`, [j]);
        for (const [jadval, kochgan, kalit] of [["timetable", n.jadvalKochdi, "jadval"], ["teacher_subjects", n.fanlarKochdi, "fanlar"]] as const) {
          if (kochgan) await db(`UPDATE ${jadval} t SET class_id = m.class_id FROM jsonb_populate_recordset(NULL::${jadval}, $1::jsonb->'${kalit}') m WHERE t.id = m.id`, [j]);
        }
        if (!n.jadvalKochdi) await db(`INSERT INTO timetable (id, class_id, day_of_week, period, subject, teacher_id, created_at, maktab_id)
          SELECT m.id, m.class_id, m.day_of_week, m.period, m.subject, (SELECT s.id FROM staff s WHERE s.id = m.teacher_id), m.created_at, m.maktab_id
            FROM jsonb_populate_recordset(NULL::timetable, $1::jsonb->'jadval') m ON CONFLICT DO NOTHING`, [j]);
        if (!n.fanlarKochdi) await db(`INSERT INTO teacher_subjects (id, teacher_id, subject, class_id, created_at, maktab_id)
          SELECT m.id, m.teacher_id, m.subject, m.class_id, m.created_at, m.maktab_id FROM jsonb_populate_recordset(NULL::teacher_subjects, $1::jsonb->'fanlar') m
           WHERE EXISTS (SELECT 1 FROM staff s WHERE s.id = m.teacher_id) ON CONFLICT DO NOTHING`, [j]);
        const sinfId = "(SELECT (m->>'id')::uuid FROM jsonb_array_elements($1::jsonb->'sinf') m)";
        await db(`UPDATE tg_chats SET class_id = ${sinfId} WHERE class_id::text = $2 AND chat_id::text = ANY($3)`, [j, k.qabul_id, n.guruhlar.map((g) => g.chat_id)]);
        if (n.rahbarKochdi) await db("UPDATE classes SET teacher_id = NULL WHERE id::text = $1 AND teacher_id::text = ANY($2)", [k.qabul_id, n.rahbarlar]);
        await db(`UPDATE staff SET class_id = ${sinfId} WHERE id::text = ANY($2) AND (class_id IS NULL OR class_id::text = $3)`, [j, n.rahbarlar, k.qabul_id]);
      } else if (!(await db("SELECT 1 FROM classes WHERE maktab_id = $1 AND name = $2", [mid, k.manba])).length) {
        throw new Refusal(409, `${k.manba} sinfi endi yo'q`);
      }
      await db("UPDATE users SET class_name = $1 WHERE id::text = ANY($2) AND maktab_id = $3 AND class_name = $4", [k.manba, n.oquvchilar, mid, k.qabul]);
      return k;
    });
    tokenlar(r.nusxa, r.manba, true, vaqt.getTime());
  } catch (err) {
    if ((err as { code?: string }).code === "23505") throw new Refusal(409, "Shu nomli sinf qayta ochilgan, endi ortga qaytarib bo'lmaydi");
    throw err;
  }
}

/** Oxirgi ko'chirishlar: nomi o'zgarmagan sinflargina ortga qaytadi */
export const tarix = (mid: number) => tayyor.then(() => query(
  `SELECT k.id::text AS id, k.manba, k.qabul, k.soni, k.yopildi, k.kim, to_char(k.vaqt AT TIME ZONE 'Asia/Tashkent', 'DD.MM.YYYY') AS vaqt
     FROM sinf_kochirish k JOIN classes c ON c.id = k.qabul_id AND c.name = k.qabul
    WHERE k.maktab_id = $1 AND k.qaytarildi IS NULL AND k.vaqt > NOW() - INTERVAL '90 days' ORDER BY k.vaqt DESC LIMIT 20`, [mid]));
