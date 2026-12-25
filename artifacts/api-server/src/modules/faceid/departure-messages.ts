// Kun yakuni: ruxsatsiz ketganlarni belgilash va ketganlar xulosasi.
import { query } from "../../lib/db.js";
import { notifyUser } from "../../lib/notify.js";
import { esc, getClassChats, isRealTelegramId, sleep, uzDateStr } from "../../lib/tg-shared.js";
import { korsatkichlar, rasmiyXabar, rasmiyYubor } from "../../lib/xabar.js";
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

const vaqtli = (r: { full_name: string; t: string }) => `${esc(r.full_name)}, <b>${r.t}</b>`;

/** Smena yakunida (14:30) — kun yakuni: ketganlar, erta/ruxsatsiz ketganlar, javob so'raganlar va to'garakda qolganlar */
export async function sendDepartureSummary(mid: number, truants: { telegram_id: number | null }[], run: ShiftRun = WHOLE_SCHOOL): Promise<{ classes: number; sent: number }> {
  const today = uzDateStr();
  const maktab = await schoolName(mid);
  const classes = await query<{ id: string; name: string }>("SELECT id, name FROM classes WHERE name <> '' AND maktab_id = $1 AND ($2::text[] IS NULL OR name = ANY($2)) ORDER BY name", [mid, run.classes]);
  let sent = 0, done = 0;
  const schoolTruant: string[] = [];   // "7-A Ism F., chiqishi belgilanmagan"
  const schoolExcusedOut: string[] = []; // "7-A Ism F., 12:30"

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
    for (const r of runaway) schoolTruant.push(`<b>${esc(c.name)}</b> ${esc(r.full_name)}, ${r.truant ? "chiqishi belgilanmagan" : `<b>${r.t}</b>`}`);
    for (const r of excusedOut) schoolExcusedOut.push(`<b>${esc(c.name)}</b> ${vaqtli(r)}`);

    // Bugun maktab to'garig'ida qolganlar (qochgan deb belgilanmaydi).
    const clubRows = await query<{ full_name: string }>(
      `SELECT u.full_name
         FROM face_checkins fc JOIN users u ON u.login = fc.student_login
        WHERE fc.class_name = $1 AND fc.date = $2::date AND COALESCE(fc.club, FALSE) = TRUE AND fc.maktab_id = $3
        ORDER BY u.full_name`,
      [c.name, today, mid]
    ).catch(() => [] as { full_name: string }[]);

    if (chats.length === 0 || (left.length === 0 && clubRows.length === 0)) continue;
    const text = rasmiyXabar({ maktab, sinf: c.name, nom: "🏁 Kun yakuni", vaqt: run.departAt, smena: run.label }, [
      korsatkichlar([
        `🏠 Uyga ketdi: <b>${normal.length}</b>`,
        ...(runaway.length ? [`🏃 Erta yoki ruxsatsiz ketdi: <b>${runaway.length}</b>`] : []),
        ...(excusedOut.length ? [`📝 Ruxsat bilan ketdi: <b>${excusedOut.length}</b>`] : []),
        ...(clubRows.length ? [`🎨 To'garakda qoldi: <b>${clubRows.length}</b>`] : []),
      ]),
      { nom: "🏃 Erta yoki ruxsatsiz ketganlar", qatorlar: runaway.map((r) => `${esc(r.full_name)}, ${r.truant ? "chiqishi belgilanmagan" : `<b>${r.t}</b>`}`) },
      { nom: "📝 Ruxsat bilan ketganlar", qatorlar: excusedOut.map(vaqtli) },
      { nom: "🎨 To'garakda qolganlar", qatorlar: clubRows.map((r) => esc(r.full_name)) },
      { nom: "🏠 Uyga ketganlar", qatorlar: normal.map(vaqtli) },
    ]);
    for (const ch of chats) { if (await rasmiyYubor(ch.chat_id, "kun-yakuni", text)) sent++; done++; await sleep(80); }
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
    const text = rasmiyXabar({ maktab, nom: "🏁 Kun yakuni", vaqt: run.departAt, smena: run.label }, [
      korsatkichlar([
        `🏃 Erta yoki ruxsatsiz ketdi: <b>${schoolTruant.length}</b>`,
        `📝 Ruxsat bilan ketdi: <b>${schoolExcusedOut.length}</b>`,
      ]),
      { nom: "🏃 Erta yoki ruxsatsiz ketganlar", qatorlar: schoolTruant },
      { nom: "📝 Ruxsat bilan ketganlar", qatorlar: schoolExcusedOut },
    ], run.last ? "Kunlik Face ID yopildi, ertaga 06:00 da ochiladi." : undefined);
    for (const ch of schoolChats) { if (await rasmiyYubor(ch.chat_id, "kun-yakuni", text)) sent++; done++; await sleep(80); }
  }

  return { classes: done, sent };
}
