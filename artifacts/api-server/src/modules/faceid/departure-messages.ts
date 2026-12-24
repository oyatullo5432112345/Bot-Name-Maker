// Kun yakuni: ruxsatsiz ketganlarni belgilash va ketganlar xulosasi.
import { query } from "../../lib/db.js";
import { notifyUser } from "../../lib/notify.js";
import { esc, getClassChats, isRealTelegramId, sendToChat, sleep, uzDateStr } from "../../lib/tg-shared.js";
import { dotDate } from "./clock.js";
import { exitApprovedSql } from "./excuses.js";
import { dailyAttendanceChats, schoolName } from "./recipients.js";
import { WHOLE_SCHOOL, type ShiftRun } from "../timetable/shifts.js";

/** Kelgan, lekin chiqishi belgilanmaganlar "ruxsatsiz ketgan" bo'ladi (sababli, to'garakda qolgan va ruxsat olganlardan tashqari) */
export async function markTruants(mid: number, run: ShiftRun = WHOLE_SCHOOL): Promise<{ telegram_id: number | null }[]> {
  return query<{ telegram_id: number | null }>(
    `UPDATE face_checkins fc
        SET left_at = NOW(), left_early = TRUE, truant = TRUE
       FROM users u
      WHERE fc.student_login = u.login AND u.maktab_id = $2
        AND fc.date = $1::date AND fc.checked_at IS NOT NULL AND fc.left_at IS NULL
        AND NOT fc.excused AND NOT fc.club
        AND ($3::text[] IS NULL OR u.class_name = ANY($3))
        AND NOT ${exitApprovedSql("fc.student_login", "fc.date")}
      RETURNING u.telegram_id`,
    [uzDateStr(), mid, run.classes],
  );
}

/** Smena yakunida (14:30) — kun yakuni: ketganlar, erta/ruxsatsiz ketganlar, javob so'raganlar va to'garakda qolganlar */
export async function sendDepartureSummary(mid: number, truants: { telegram_id: number | null }[], run: ShiftRun = WHOLE_SCHOOL): Promise<{ classes: number; sent: number }> {
  const today = uzDateStr();
  const dateStr = dotDate(today);
  const classes = await query<{ id: string; name: string }>("SELECT id, name FROM classes WHERE name <> '' AND maktab_id = $1 AND ($2::text[] IS NULL OR name = ANY($2)) ORDER BY name", [mid, run.classes]);
  let sent = 0, done = 0;
  const schoolTruant: string[] = [];   // "7-A — Ism F. (chiqishi belgilanmagan)"
  const schoolExcusedOut: string[] = []; // "7-A — Ism F. — 12:30"

  for (const c of classes) {
    const chats = await getClassChats(c.id);
    const left = await query<{ full_name: string; t: string; excused: boolean; early: boolean; truant: boolean }>(
      `SELECT u.full_name,
              to_char(fc.left_at AT TIME ZONE 'Asia/Tashkent', 'HH24:MI') AS t,
              COALESCE(fc.excused, false) AS excused,
              COALESCE(fc.left_early, false) AS early,
              COALESCE(fc.truant, false) AS truant
         FROM face_checkins fc JOIN users u ON u.login = fc.student_login
        WHERE fc.class_name = $1 AND fc.date = $2::date AND fc.left_at IS NOT NULL AND fc.maktab_id = $3
        ORDER BY fc.left_at`,
      [c.name, today, mid]
    );
    const normal = left.filter((r) => !r.excused && !r.early);
    const runaway = left.filter((r) => !r.excused && r.early);       // erta yoki qochib ketgan
    const excusedOut = left.filter((r) => r.excused);                 // javob so'ragan (ruxsat bilan)
    for (const r of runaway) schoolTruant.push(`${c.name} — ${r.full_name}${r.truant ? " (chiqishi belgilanmagan)" : ` (${r.t})`}`);
    for (const r of excusedOut) schoolExcusedOut.push(`${c.name} — ${r.full_name} — ${r.t}`);

    // Bugun maktab to'garig'ida qolganlar (qochgan deb belgilanmaydi).
    const clubRows = await query<{ full_name: string }>(
      `SELECT u.full_name
         FROM face_checkins fc JOIN users u ON u.login = fc.student_login
        WHERE fc.class_name = $1 AND fc.date = $2::date AND COALESCE(fc.club, FALSE) = TRUE AND fc.maktab_id = $3
        ORDER BY u.full_name`,
      [c.name, today, mid]
    ).catch(() => [] as { full_name: string }[]);

    if (chats.length === 0 || (left.length === 0 && clubRows.length === 0)) continue;
    const lines: string[] = [`🏁 <b>${esc(c.name)} — kun yakuni (Face ID, ${run.departAt})${run.label}</b> (${dateStr})`];
    if (normal.length) {
      lines.push(``, `🏠 <b>Ketganlar (${normal.length}):</b>`);
      normal.slice(0, 80).forEach((r, i) => lines.push(`${i + 1}. ${esc(r.full_name)} — ${r.t}`));
    }
    if (runaway.length) {
      lines.push(``, `🏃 <b>Erta / ruxsatsiz ketganlar (${runaway.length}):</b>`);
      runaway.slice(0, 80).forEach((r, i) => lines.push(`${i + 1}. ${esc(r.full_name)}${r.truant ? " — chiqishi belgilanmagan" : ` — ${r.t} (erta)`}`));
    }
    if (excusedOut.length) {
      lines.push(``, `📝 <b>Javob so'raganlar (ruxsat bilan, ${excusedOut.length}):</b>`);
      excusedOut.slice(0, 80).forEach((r, i) => lines.push(`${i + 1}. ${esc(r.full_name)} — ${r.t}`));
    }
    if (clubRows.length) {
      lines.push(``, `🎨 <b>Maktab to'garig'ida qolganlar (${clubRows.length}):</b>`);
      clubRows.slice(0, 80).forEach((r, i) => lines.push(`${i + 1}. ${esc(r.full_name)}`));
    }
    const text = lines.join("\n");
    for (const ch of chats) { if (await sendToChat(ch.chat_id, text)) sent++; done++; await sleep(80); }
  }

  // Qochib ketganlarga shaxsiy eslatma (ota-onasiga)
  for (const s of truants) {
    if (isRealTelegramId(s.telegram_id)) {
      void notifyUser(s.telegram_id!, `🏃 Bugun maktabdan chiqish (Face ID) belgilanmadi — darsdan ruxsatsiz ketilgan deb qayd etildi. Xato bo'lsa sinf rahbaringizga murojaat qiling.`);
      await sleep(30);
    }
  }

  // Tuman/maktab guruhiga umumiy yakun
  const schoolChats = await dailyAttendanceChats(mid);
  if (schoolChats.length) {
    const sName = await schoolName(mid);
    const lines: string[] = [
      `🏫 <b>${esc(sName)} — kun yakuni (Face ID, ${run.departAt})${run.label}</b> (${dateStr})`,
      ``,
      `🏃 Erta / ruxsatsiz ketganlar: <b>${schoolTruant.length}</b>`,
      `📝 Javob so'raganlar (ruxsat bilan): <b>${schoolExcusedOut.length}</b>`,
    ];
    if (schoolTruant.length) {
      lines.push(``, `🏃 <b>Erta / ruxsatsiz ketganlar:</b>`);
      schoolTruant.slice(0, 120).forEach((s, i) => lines.push(`${i + 1}. ${esc(s)}`));
    }
    if (schoolExcusedOut.length) {
      lines.push(``, `📝 <b>Javob so'raganlar:</b>`);
      schoolExcusedOut.slice(0, 120).forEach((s, i) => lines.push(`${i + 1}. ${esc(s)}`));
    }
    if (run.last) lines.push(``, `🔒 <i>Kunlik Face ID yopildi. Ertaga 06:00 dan qayta ochiladi.</i>`);
    const text = lines.join("\n");
    for (const ch of schoolChats) { if (await sendToChat(ch.chat_id, text)) sent++; done++; await sleep(80); }
  }

  return { classes: done, sent };
}
