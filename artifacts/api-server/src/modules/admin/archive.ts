// O'chirilgan maktab ARCHIVE_DAYS kun arxivda turadi (tiklash mumkin), keyin butunlay o'chiriladi.
import { inTransaction, query, type Db } from "../../lib/db.js";
import { logger } from "../../lib/logger.js";

export const ARCHIVE_DAYS = 2;
export const MAIN_SCHOOL = 3; // asosiy maktab hech qachon o'chirilmaydi

async function purgeSchool(db: Db, id: number, tables: string[]): Promise<boolean> {
  // Shu payt tiklangan bo'lsa tegmaymiz; qator tranzaksiya oxirigacha qulflanadi
  const [still] = await db(
    `SELECT id FROM maktablar WHERE id = $1 AND deleted_at < NOW() - INTERVAL '${ARCHIVE_DAYS} days' FOR UPDATE`, [id],
  );
  if (!still) return false;
  // Jadvallar bir-biriga bog'liq: bog'liqlik sabab o'chmaganini keyingi aylanishda qayta urinamiz
  let left = tables;
  while (left.length > 0) {
    const failed: string[] = [];
    for (const t of left) {
      await db("SAVEPOINT t");
      try { await db(`DELETE FROM "${t}" WHERE maktab_id = $1`, [id]); }
      catch { await db("ROLLBACK TO SAVEPOINT t"); failed.push(t); }
    }
    if (failed.length === left.length) throw new Error(`o'chmagan jadvallar: ${failed.join(", ")}`);
    left = failed;
  }
  await db("DELETE FROM maktablar WHERE id = $1", [id]);
  return true;
}

/** Muddati o'tgan arxiv maktablarini o'chiradi. Biror jadval o'chmasa, o'sha maktabning hammasi joyida qoladi. */
export async function purgeExpiredSchools(): Promise<number> {
  const due = await query<{ id: number }>(
    `SELECT id FROM maktablar WHERE deleted_at < NOW() - INTERVAL '${ARCHIVE_DAYS} days' AND id <> ${MAIN_SCHOOL}`,
  ).catch(() => []);
  if (due.length === 0) return 0;
  // Faqat son turidagi maktab_id: olimpiada_ishtirokchilar.maktab_id boshqa ro'yxatga (uuid) ishora qiladi
  const tables = await query<{ table_name: string }>(
    `SELECT c.table_name FROM information_schema.columns c
     JOIN information_schema.tables t USING (table_schema, table_name)
     WHERE c.column_name = 'maktab_id' AND c.table_schema = 'public' AND t.table_type = 'BASE TABLE'
       AND c.data_type IN ('smallint', 'integer', 'bigint')`,
  );
  let n = 0;
  for (const { id } of due) {
    try {
      if (await inTransaction((db) => purgeSchool(db, id, tables.map((t) => t.table_name)))) n++;
    } catch (err) {
      logger.error({ err, maktab_id: id }, "arxivdagi maktabni o'chirib bo'lmadi");
    }
  }
  return n;
}
void purgeExpiredSchools().catch(() => { /* startup — jim */ });
