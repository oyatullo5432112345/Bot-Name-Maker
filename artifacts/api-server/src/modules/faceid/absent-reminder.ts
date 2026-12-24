// "Kelmaganlarni eslatish" tugmasi: sinf rahbarlariga ro'yxat, direktor va adminga umumiy holat.
import { IS_HEAD } from "../staff/class-teacher.js";
import { query } from "../../lib/db.js";
import { esc, isRealTelegramId, sendToChat, uzDateStr } from "../../lib/tg-shared.js";
import { dotDate, uzTime } from "./clock.js";
import { rosterByClass } from "./roster.js";
import { startedClasses } from "../timetable/shifts.js";

export async function remindAbsent(mid: number): Promise<{ classes: number; sent: number }> {
  const today = uzDateStr();
  const absent = (await rosterByClass(mid, today, await startedClasses(mid, uzTime())))
    .map((c) => ({ ...c, rows: c.rows.filter((r) => r.state === "unexcused") }))
    .filter((c) => c.rows.length);
  let sent = 0;
  for (const c of absent) {
    const heads = await query<{ telegram_id: number }>(
      `SELECT s.telegram_id FROM classes c JOIN staff s ON ${IS_HEAD}
        WHERE c.id = $1 AND s.telegram_id IS NOT NULL`, [c.id]);
    const text =
      `🚪 <b>${esc(c.name)} — Face ID orqali kelmaganlar</b> (${dotDate(today)}, ${uzTime()})\n\n` +
      c.rows.slice(0, 60).map((r, i) => `${i + 1}. ${esc(r.full_name)}`).join("\n") +
      `\n\n<i>Face ID'da ro'yxatdan o'tmaganlar ham shu ro'yxatda bo'lishi mumkin.</i>`;
    for (const h of heads) if (isRealTelegramId(h.telegram_id) && await sendToChat(h.telegram_id, text)) sent++;
  }

  const summary =
    `🚪 <b>Face ID — bugungi umumiy holat</b> (${dotDate(today)}, ${uzTime()})\n\n` +
    `Hali kelmaganlar: <b>${absent.reduce((n, c) => n + c.rows.length, 0)}</b> ta (${absent.length} sinf)\n` +
    `Sinf rahbarlariga xabar yuborildi: ${sent} ta`;
  const directors = await query<{ telegram_id: number }>(
    "SELECT telegram_id FROM staff WHERE role = 'director' AND telegram_id IS NOT NULL AND maktab_id = $1", [mid]);
  for (const id of [...directors.map((d) => d.telegram_id), Number(process.env["ADMIN_ID"] ?? 0)]) {
    if (isRealTelegramId(id)) await sendToChat(id, summary);
  }
  return { classes: absent.length, sent };
}
