// Davomat xabarlarini kim oladi: sinf rahbari va fan o'qituvchilari, rahbariyat, tuman yoki maktab guruhi.
import { query, queryOne } from "../../lib/db.js";
import { IS_HEAD } from "../staff/class-teacher.js";
import { getChatsByPurpose, isRealTelegramId } from "../../lib/tg-shared.js";

export async function schoolName(mid: number): Promise<string> {
  const r = await queryOne<{ nom: string }>("SELECT nom FROM maktablar WHERE id = $1", [mid]).catch(() => null);
  return (r?.nom && r.nom.trim()) || `${mid}-maktab`;
}

/** Barcha maktablarning xulosasi bitta tuman guruhiga tushadi; u ulanmagan bo'lsa — maktab guruhiga */
export async function dailyAttendanceChats(mid: number) {
  const tuman = await getChatsByPurpose("tuman").catch(() => []);
  if (tuman.length) return tuman;
  return getChatsByPurpose("school", mid);
}

/** Bitta sinf bo'yicha: avval sinf rahbari, keyin fan o'qituvchilari (takrorsiz) */
export async function classRecipients(className: string, mid: number): Promise<number[]> {
  const rows = await query<{ telegram_id: number }>(
    `SELECT s.telegram_id, 1 AS n FROM classes c JOIN staff s ON ${IS_HEAD}
      WHERE c.name = $1 AND c.maktab_id = $2 AND s.telegram_id IS NOT NULL
     UNION ALL
     SELECT s.telegram_id, 2 FROM teacher_subjects ts
       JOIN classes c ON c.id = ts.class_id JOIN staff s ON s.id = ts.teacher_id
      WHERE c.name = $1 AND c.maktab_id = $2 AND s.telegram_id IS NOT NULL
      ORDER BY n`,
    [className, mid],
  );
  return [...new Set(rows.map((r) => r.telegram_id))].filter(isRealTelegramId);
}

/** Rahbariyat: direktor, zam_direktor (MMTB), zavuch — faqat shu maktabniki */
export async function mgmtRecipients(mid: number): Promise<number[]> {
  const rows = await query<{ telegram_id: number }>(
    `SELECT telegram_id FROM staff
      WHERE role IN ('director', 'zam_direktor', 'zavuch') AND telegram_id IS NOT NULL AND maktab_id = $1`,
    [mid],
  );
  return [...new Set(rows.map((r) => r.telegram_id))].filter(isRealTelegramId);
}
