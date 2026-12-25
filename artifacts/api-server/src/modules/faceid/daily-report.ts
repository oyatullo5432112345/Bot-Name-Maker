// Kunlik davomat hisoboti (butun maktab, bitta sana) — Word, Excel va Telegram hujjati shundan yasaladi.
import { query, queryOne } from "../../lib/db.js";
import { foiz, sanaMatni } from "../../lib/xabar.js";
import { esc, sendDocumentToChat, sleep } from "../../lib/tg-shared.js";
import { autoQuarterStart } from "./clock.js";
import { exitApprovedSql } from "./excuses.js";
import { unexcusedHours } from "./hours.js";
import { dailyAttendanceChats, mgmtRecipients, schoolName } from "./recipients.js";
import { dailyReportDoc } from "./report-files.js";
import { schoolRoster } from "./roster.js";
import { getSettings } from "./settings.js";

export interface DailyReport {
  date: string;
  counts: { total: number; arrived: number; excusedAbsent: number; unexcusedAbsent: number; leftEarly: number; noExit: number; excusedOut: number };
  excused: { class_name: string; full_name: string; reason: string }[];
  unexcused: { class_name: string; full_name: string; hours: number }[];
  chronic: { class_name: string; full_name: string; note: string }[];
  quarterStart: string;
}

export async function dailyReport(mid: number, date: string): Promise<DailyReport> {
  const quarterStart = autoQuarterStart(date, (await getSettings(mid)).quarter_start);
  const [roster, hours, left, chronic] = await Promise.all([
    schoolRoster(mid, date),
    unexcusedHours(mid, quarterStart, date),
    queryOne<{ early: number; no_exit: number; excused: number }>(
      `SELECT COUNT(*) FILTER (WHERE fc.left_early AND NOT permit AND NOT fc.truant)::int AS early,
              COUNT(*) FILTER (WHERE fc.truant AND NOT permit)::int AS no_exit,
              COUNT(*) FILTER (WHERE permit)::int AS excused
         FROM face_checkins fc JOIN users u ON u.login = fc.student_login
        CROSS JOIN LATERAL (SELECT fc.excused OR (fc.left_early AND ${exitApprovedSql("u.login", "fc.date")}) AS permit) p
        WHERE fc.date = $1::date AND fc.left_at IS NOT NULL AND u.maktab_id = $2`,
      [date, mid],
    ),
    query<{ class_name: string; full_name: string; note: string }>(
      `SELECT u.class_name, u.full_name, ch.note
         FROM face_chronic ch JOIN users u ON u.login = ch.student_login
        WHERE (ch.until IS NULL OR ch.until >= $1::date) AND u.maktab_id = $2
        ORDER BY u.class_name, u.full_name`,
      [date, mid],
    ),
  ]);
  const excused = roster.filter((r) => r.state === "excused");
  const unexcused = roster.filter((r) => r.state === "unexcused");
  return {
    date, quarterStart, excused, chronic,
    unexcused: unexcused.map((r) => ({ ...r, hours: hours.get(r.login) ?? 0 })),
    counts: {
      total: roster.length,
      arrived: roster.length - excused.length - unexcused.length,
      excusedAbsent: excused.length,
      unexcusedAbsent: unexcused.length,
      leftEarly: left?.early ?? 0,
      noExit: left?.no_exit ?? 0, // chiqishda kameraga qaramagan: "erta ketdi" emas
      excusedOut: left?.excused ?? 0,
    },
  };
}

/** Hisobotni Word hujjat qilib maktab (tuman) guruhi va rahbariyatga yuboradi */
export async function sendDailyReport(mid: number, date: string): Promise<{ sent: number }> {
  const report = await dailyReport(mid, date);
  const { counts } = report;
  const file = Buffer.from(dailyReportDoc(report), "utf-8");
  const caption =
    `🏫 ${esc(await schoolName(mid))}\n<b>🗂 Kunlik davomat hisoboti</b>\n🗓 ${sanaMatni(date)}\n\n` +
    `✅ Keldi: <b>${counts.arrived}</b> / ${counts.total}${foiz(counts.arrived, counts.total)}\n` +
    `📝 Sababli: <b>${counts.excusedAbsent}</b>, ⛔️ sababsiz: <b>${counts.unexcusedAbsent}</b>`;
  const chats = [...(await dailyAttendanceChats(mid)).map((c) => c.chat_id), ...(await mgmtRecipients(mid))];
  let sent = 0;
  for (const id of chats) {
    if (await sendDocumentToChat(id, file, `davomat-${date}.doc`, caption)) sent++;
    await sleep(120);
  }
  return { sent };
}
