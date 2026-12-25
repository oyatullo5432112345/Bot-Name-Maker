// Sinf guruhini botga ulash: guruhi yo'q sinflar va bir bosishda ulaydigan havola.
import { query, queryOne } from "../../lib/db.js";

/** Telegram guruh tanlatadi, botni qo'shadi va guruhga /start s_<sinf> yuboradi. Uni bot/groups.ts qabul qiladi */
export const ulashHavola = (bot: string, classId: string): string => `https://t.me/${bot}?startgroup=s_${classId}`;

/** Ro'yxatdan guruhi ulangan sinflarni olib tashlaydi */
export async function ulanmaganlar<T extends { id: string }>(sinflar: T[]): Promise<T[]> {
  if (sinflar.length === 0) return [];
  const band = await query<{ class_id: string }>("SELECT DISTINCT class_id::text AS class_id FROM tg_chats WHERE purpose = 'class' AND class_id IS NOT NULL");
  const s = new Set(band.map((b) => b.class_id));
  return sinflar.filter((c) => !s.has(c.id));
}

/** Sinf boshqa guruhga ulanganmi */
export async function boshqaGuruhda(classId: string, chatId: number): Promise<boolean> {
  return !!(await queryOne("SELECT 1 FROM tg_chats WHERE purpose = 'class' AND class_id::text = $1 AND chat_id <> $2 LIMIT 1", [classId, chatId]));
}
