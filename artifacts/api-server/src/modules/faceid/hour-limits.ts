// Chorakda sababsiz qoldirilgan soat chegarasi (odatda 36 soat). Chegaraga yetganda o'quvchiga, sinf guruhiga,
// rahbariyatga va tuman guruhiga xabar boradi — har o'quvchi uchun chorakda bir marta.
import { query, queryOne } from "../../lib/db.js";
import { esc, getClassChats, isRealTelegramId, sendDocumentToChat, sendToChat, sleep, uzDateStr } from "../../lib/tg-shared.js";
import { oquvchiTili, tilda } from "../../lib/til.js";
import { DATE_RE, autoQuarterStart, dotDate } from "./clock.js";
import { unexcusedHours } from "./hours.js";
import { dailyAttendanceChats, mgmtRecipients, schoolName } from "./recipients.js";
import { hourLimitDoc } from "./report-files.js";
import { getSettings } from "./settings.js";

export interface HourOffender { login: string; class_name: string; full_name: string; telegram_id: number | null; hours: number }

const DEFAULT_LIMIT = 36;

export async function notifyHourLimits(mid: number): Promise<{ newly: number }> {
  const settings = await getSettings(mid);
  const today = uzDateStr();
  const from = autoQuarterStart(today, settings.quarter_start);
  const to = DATE_RE.test(settings.quarter_end) && settings.quarter_end < today ? settings.quarter_end : today;
  const limit = settings.hour_limit > 0 ? settings.hour_limit : DEFAULT_LIMIT;

  const over = new Map([...(await unexcusedHours(mid, from, to))].filter(([, h]) => h >= limit));
  if (!over.size) return { newly: 0 };
  const students = await query<Omit<HourOffender, "hours">>(
    `SELECT login, class_name, full_name, telegram_id FROM users u
      WHERE login = ANY($1::text[]) AND maktab_id = $2
        AND NOT EXISTS (SELECT 1 FROM hour_limit_alerts a WHERE a.student_login = u.login AND a.quarter_start = $3::date)`,
    [[...over.keys()], mid, from],
  );
  const fresh = students.map((s) => ({ ...s, hours: over.get(s.login) ?? 0 })).sort((a, b) => b.hours - a.hours);
  if (!fresh.length) return { newly: 0 };

  for (const o of fresh) {
    await query(
      `INSERT INTO hour_limit_alerts (student_login, quarter_start, maktab_id, class_name, hours)
       VALUES ($1, $2::date, $3, $4, $5) ON CONFLICT (student_login, quarter_start) DO NOTHING`,
      [o.login, from, mid, o.class_name, o.hours],
    );
    const L = tilda(await oquvchiTili(o.login));
    if (isRealTelegramId(o.telegram_id)) {
      await sendToChat(o.telegram_id!, L(
        `⚠️ <b>Diqqat!</b> Bu chorakda sababsiz qoldirilgan dars soatlaringiz <b>${o.hours} soat</b>ga yetdi (chegara: ${limit} soat).\nIltimos, sinf rahbaringiz bilan bog'laning.`,
        `⚠️ <b>Внимание!</b> В этой четверти без причины пропущено уроков: <b>${o.hours} ч</b> (предел: ${limit} ч).\nСвяжитесь с классным руководителем.`));
      await sleep(40);
    }
    const cls = await queryOne<{ id: string }>("SELECT id FROM classes WHERE name = $1 AND maktab_id = $2", [o.class_name, mid]);
    for (const chat of cls ? await getClassChats(cls.id) : []) {
      await sendToChat(chat.chat_id, `⚠️ <b>${esc(o.full_name)}</b>\n${L(
        `Bu chorakda sababsiz <b>${o.hours} soat</b> dars qoldirdi (chegara ${limit} soat).\n<i>Sinf rahbari e'tiboriga.</i>`,
        `В этой четверти без причины пропущено уроков: <b>${o.hours} ч</b> (предел ${limit} ч).\n<i>Вниманию классного руководителя.</i>`)}`);
      await sleep(40);
    }
  }

  const name = await schoolName(mid);
  const file = Buffer.from(hourLimitDoc(fresh, name, from, limit), "utf-8");
  const caption = `🏫 ${esc(name)}\n<b>🚨 ${limit} soat chegarasidan o'tganlar</b>\n🗓 Chorak boshi: ${dotDate(from)}\n\nYangi: <b>${fresh.length}</b> ta o'quvchi`;
  for (const id of [...(await mgmtRecipients(mid)), ...(await dailyAttendanceChats(mid)).map((c) => c.chat_id)]) {
    await sendDocumentToChat(id, file, `${limit}-soat-chegara-${today}.doc`, caption);
    await sleep(120);
  }
  return { newly: fresh.length };
}
