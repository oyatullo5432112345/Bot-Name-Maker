// Sinf rahbari ikki joyda saqlanadi: classes.teacher_id va staff.class_id (bot va kirish shundan o'qiydi).
// Ikkalasi doim birga o'zgarishi uchun faqat shu fayldagi funksiyalardan foydalaning.
import { pool, queryOne } from "../../lib/db.js";

/**
 * SQL sharti: s (staff) — c (classes) sinfining rahbari. Eski yozuvlarda faqat bittasi to'ldirilgan:
 * staff.class_id ustun, u bo'sh bo'lsa classes.teacher_id. "Rahbar kim?" hamma joyda shu shart bilan so'ralsin.
 */
export const IS_HEAD = "(s.class_id = c.id OR (s.class_id IS NULL AND s.id = c.teacher_id))";

export interface ClassRef { id: string; name: string }

/** Xodim rahbarlik qiladigan sinf. Ilgari faqat classes.teacher_id yozilgan holatlarni ham topadi. */
export function classOfStaff(staffId: string, classId?: string | null): Promise<ClassRef | null> {
  return queryOne<ClassRef>(
    `SELECT id, name FROM classes WHERE id::text = $2 OR teacher_id::text = $1
      ORDER BY (id::text = $2) DESC NULLS LAST, name LIMIT 1`,
    [staffId, classId ?? null]
  );
}

/** Sinfga rahbar biriktiradi; avvalgi rahbar shu sinfdan, yangi rahbar eski sinfidan bo'shaydi */
export async function setClassTeacher(classId: string, staffId: string): Promise<void> {
  const c = await pool.connect();
  try {
    await c.query("BEGIN");
    await c.query("UPDATE staff SET class_id = NULL WHERE class_id = $1 AND id <> $2", [classId, staffId]);
    await c.query("UPDATE staff SET class_id = $1 WHERE id = $2", [classId, staffId]);
    await c.query("UPDATE classes SET teacher_id = NULL WHERE teacher_id = $2 AND id <> $1", [classId, staffId]);
    await c.query("UPDATE classes SET teacher_id = $2 WHERE id = $1", [classId, staffId]);
    await c.query("COMMIT");
  } catch (err) {
    await c.query("ROLLBACK").catch(() => undefined);
    throw err;
  } finally {
    c.release();
  }
}

/** Xodimni sinf rahbarligidan bo'shatadi */
export async function clearStaffClass(staffId: string): Promise<void> {
  await pool.query("UPDATE classes SET teacher_id = NULL WHERE teacher_id = $1", [staffId]);
  await pool.query("UPDATE staff SET class_id = NULL WHERE id = $1", [staffId]);
}
