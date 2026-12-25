// "Botni sinf guruhingizga ulash" moduli: xodimning sinflari va ularning guruhi ulanganmi.
import { query, queryOne } from "../../lib/db.js";
import { botNomi } from "../../lib/telegram-api.js";
import { classOfStaff } from "../staff/class-teacher.js";
import { ulashHavola } from "../students/guruh-ulash.js";

export interface GuruhHolati {
  /** Sinf rahbariga faqat o'z sinfi, fan o'qituvchisiga dars beradigan sinflari */
  sinflar: { id: string; nom: string; guruh: string | null; havola: string | null }[];
  /** Bosqich bajarildimi. Sinfi yo'q xodim ulay olmaydi, shuning uchun u to'xtatilmaydi */
  tayyor: boolean;
}

export async function guruhHolati(login: string): Promise<GuruhHolati> {
  const x = await queryOne<{ id: string; class_id: string | null; maktab_id: number | null }>("SELECT id, class_id, maktab_id FROM staff WHERE login = $1", [login]);
  if (!x) return { sinflar: [], tayyor: true };
  const ozi = await classOfStaff(x.id, x.class_id);
  const rows = await query<{ id: string; nom: string; guruh: string | null }>(
    `SELECT c.id::text AS id, c.name AS nom,
            (SELECT COALESCE(NULLIF(t.title, ''), 'Sinf guruhi') FROM tg_chats t WHERE t.purpose = 'class' AND t.class_id = c.id ORDER BY t.created_at LIMIT 1) AS guruh
       FROM classes c
      WHERE c.name <> '' AND CASE WHEN $2::text IS NOT NULL THEN c.id::text = $2 ELSE c.maktab_id = $3 AND (
            c.id IN (SELECT class_id FROM timetable WHERE teacher_id = $1)
         OR c.id IN (SELECT class_id FROM teacher_subjects WHERE teacher_id = $1 AND class_id IS NOT NULL)) END`,
    [x.id, ozi?.id ?? null, x.maktab_id]);
  const bot = botNomi();
  const sinflar = rows
    .map((r) => ({ ...r, havola: bot && !r.guruh ? ulashHavola(bot, r.id) : null }))
    .sort((a, b) => a.nom.localeCompare(b.nom, "uz", { numeric: true }));
  return { sinflar, tayyor: sinflar.length === 0 || sinflar.some((s) => s.guruh) };
}
