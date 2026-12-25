// Kun yakuni: ruxsatsiz ketganlarni belgilash va ketganlar xulosasi.
import { query } from "../../lib/db.js";
import { notifyUser } from "../../lib/notify.js";
import { esc, getClassChats, isRealTelegramId, sleep, uzDateStr } from "../../lib/tg-shared.js";
import { oquvchiTili, tilda, type Til } from "../../lib/til.js";
import { korsatkichlar, rasmiyXabar, rasmiyYubor } from "../../lib/xabar.js";
import { exitApprovedSql } from "./excuses.js";
import { dailyAttendanceChats, schoolName } from "./recipients.js";
import { WHOLE_SCHOOL, type ShiftRun } from "../timetable/shifts.js";

/** Kelgan, lekin chiqishi belgilanmaganlar "ruxsatsiz ketgan" bo'ladi (sababli, to'garakda qolgan va ruxsat olganlardan tashqari) */
export async function markTruants(mid: number, run: ShiftRun = WHOLE_SCHOOL): Promise<{ telegram_id: number | null; login: string }[]> {
  return query<{ telegram_id: number | null; login: string }>(
    `UPDATE face_checkins fc
        SET left_at = NOW(), left_early = TRUE, truant = TRUE
       FROM users u
      WHERE fc.student_login = u.login AND u.maktab_id = $2
        AND fc.date = $1::date AND fc.checked_at IS NOT NULL AND fc.left_at IS NULL
        AND NOT fc.excused AND NOT fc.club
        AND ($3::text[] IS NULL OR u.class_name = ANY($3))
        AND NOT ${exitApprovedSql("fc.student_login", "fc.date")}
      RETURNING u.telegram_id, u.login`,
    [uzDateStr(), mid, run.classes],
  );
}

const vaqtli = (r: { full_name: string; t: string }) => `${esc(r.full_name)}, <b>${r.t}</b>`;

/** Smena yakunida (14:30) — kun yakuni: ketganlar, erta/ruxsatsiz ketganlar, javob so'raganlar va to'garakda qolganlar */
export async function sendDepartureSummary(mid: number, truants: { telegram_id: number | null; login: string }[], run: ShiftRun = WHOLE_SCHOOL): Promise<{ classes: number; sent: number }> {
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
    const til = chats[0]!.til, L = tilda(til);
    const text = rasmiyXabar({ til, maktab, sinf: c.name, nom: L("🏁 Kun yakuni", "🏁 Итоги дня"), vaqt: run.departAt, smena: run.label }, [
      korsatkichlar([
        `🏠 ${L("Uyga ketdi", "Ушли домой")}: <b>${normal.length}</b>`,
        ...(runaway.length ? [`🏃 ${L("Erta yoki ruxsatsiz ketdi", "Ушли рано или без разрешения")}: <b>${runaway.length}</b>`] : []),
        ...(excusedOut.length ? [`📝 ${L("Ruxsat bilan ketdi", "Ушли с разрешения")}: <b>${excusedOut.length}</b>`] : []),
        ...(clubRows.length ? [`🎨 ${L("To'garakda qoldi", "Остались на кружке")}: <b>${clubRows.length}</b>`] : []),
      ]),
      { nom: L("🏃 Erta yoki ruxsatsiz ketganlar", "🏃 Ушли рано или без разрешения"), qatorlar: runaway.map((r) => `${esc(r.full_name)}, ${r.truant ? L("chiqishi belgilanmagan", "выход не отмечен") : `<b>${r.t}</b>`}`) },
      { nom: L("📝 Ruxsat bilan ketganlar", "📝 Ушли с разрешения"), qatorlar: excusedOut.map(vaqtli) },
      { nom: L("🎨 To'garakda qolganlar", "🎨 Остались на кружке"), qatorlar: clubRows.map((r) => esc(r.full_name)) },
      { nom: L("🏠 Uyga ketganlar", "🏠 Ушли домой"), qatorlar: normal.map(vaqtli) },
    ]);
    for (const ch of chats) { if (await rasmiyYubor(ch.chat_id, "kun-yakuni", text)) sent++; done++; await sleep(80); }
  }

  // Qochib ketganlarga shaxsiy eslatma (ota-onasiga)
  for (const s of truants) {
    if (isRealTelegramId(s.telegram_id)) {
      const L = tilda(await oquvchiTili(s.login).catch((): Til => "uz"));
      void notifyUser(s.telegram_id!, L("🏃 Bugun maktabdan chiqish (Face ID) belgilanmadi — darsdan ruxsatsiz ketilgan deb qayd etildi. Xato bo'lsa sinf rahbaringizga murojaat qiling.",
        "🏃 Сегодня выход из школы (Face ID) не отмечен, записано как уход без разрешения. Если это ошибка, обратитесь к классному руководителю."));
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
