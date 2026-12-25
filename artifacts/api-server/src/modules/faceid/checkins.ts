// Keldi/ketdi yozuvi: kiosk ham, qo'lda belgilash ham shu yerdan yozadi.
import { query, queryOne } from "../../lib/db.js";
import { logger } from "../../lib/logger.js";
import { isHoliday } from "../../lib/tatil.js";
import { isRealTelegramId, sendTrackedMessage, uzDateStr } from "../../lib/tg-shared.js";
import { postClassGroup } from "./class-posts.js";
import { uzTime } from "./clock.js";
import { approvedExit } from "./excuses.js";
import { classStarts, isTwoShift, lessonsEnd, outFrom } from "./lessons.js";
import { otaOnaga } from "./ota-ona-xabar.js";
import type { FacePerson } from "./people.js";
import { STAFF_LOG, staffIn, staffOut } from "./staff-checkins.js";
import { classSmena, messagingAllowed, type FaceSettings } from "./settings.js";
import { shiftSettings } from "../timetable/shifts.js";

export interface MarkOptions {
  /** "HH:MM" — bo'sh bo'lsa hozir */
  time?: string | null;
  distance?: number | null;
  device: string;
  /** Qo'lda belgilagan odam; kioskda bo'lmaydi */
  manualBy?: string;
  /** Rahbariyat "ruxsat bilan ketdi" deb belgiladi */
  excused?: boolean;
}

/** O'quvchining maktabi va smenasi bo'yicha sozlama */
export async function settingsFor(p: FacePerson): Promise<FaceSettings> {
  return shiftSettings(p.maktab_id, await classSmena(p.class_name, p.maktab_id));
}

const timestamp = (day: string, time?: string | null) => (time ? `${day}T${time}:00+05:00` : null); // Toshkent = UTC+5

/** Odamning o'ziga va botga ulangan ota-onasiga. Ota-ona bolaning Telegramidan foydalansa, bitta xabar boradi */
function tell(p: FacePerson, s: FaceSettings, kind: "in" | "out", text: string, otaOnaUchun: Parameters<typeof otaOnaga>[2]): void {
  if (!messagingAllowed(s) || !s.notify) return;
  void (async () => {
    const ketdi = p.kind === "student" ? await otaOnaga(p.login, kind, otaOnaUchun).catch((err) => { logger.warn({ err }, "Ota-onaga keldi-ketdi xabari ketmadi"); return []; }) : [];
    if (isRealTelegramId(p.telegram_id) && !ketdi.includes(Number(p.telegram_id))) await sendTrackedMessage(p.telegram_id!, text, { login: p.login, date: uzDateStr(), kind });
  })();
}

const tellIn = (p: FacePerson, s: FaceSettings, time: string, status: string, startsAt: string) =>
  tell(p, s, "in", status === "late"
    ? `⏰ Maktabga keldingiz: ${time} (kechikish — dars ${startsAt} da boshlanadi)`
    : `✅ Maktabga keldingiz: ${time}. Xayrli kun!`, (l, ism) => status === "late"
    ? l(`⏰ ${ism} maktabga kechikib keldi: ${time}. Dars ${startsAt} da boshlangan.`, `⏰ ${ism}: опоздание, в школе с ${time}. Урок начался в ${startsAt}.`)
    : l(`✅ ${ism} maktabga keldi: ${time}`, `✅ ${ism}: в школе с ${time}`));

/** Sinf jurnali: faqat o'quvchilar. "Kelmagan" yozuvi "keldi"ga aylanadi, o'qituvchining boshqa belgisi qoladi. */
async function writeAttendance(p: FacePerson, day: string, status: string, note: string): Promise<void> {
  await query(
    `INSERT INTO attendance (class_id, class_name, student_login, student_name, date, status, note, teacher_login, maktab_id)
     VALUES ((SELECT id FROM classes WHERE name = $1 AND maktab_id = $2 LIMIT 1), $1, $3, $4, $5::date, $6, $7, 'faceid', $2)
     ON CONFLICT (student_login, date) DO UPDATE
       SET status = EXCLUDED.status, note = EXCLUDED.note, teacher_login = 'faceid'
       WHERE attendance.status = 'absent'`,
    [p.class_name, p.maktab_id, p.login, p.full_name, day, status, note],
  ).catch((err) => logger.warn({ err }, "Face ID: davomatga yozilmadi"));
}

export async function markIn(p: FacePerson, s: FaceSettings, o: MarkOptions): Promise<{ time: string; status: string }> {
  const day = uzDateStr();
  const time = o.time ?? uzTime();
  if (p.kind === "staff") {
    const { status, startsAt } = await staffIn(p, time, s.late_after, o);
    tellIn(p, s, time, status, startsAt);
    return { time, status };
  }
  const startsAt = (await classStarts(p.maktab_id))[p.class_name] || s.late_after;
  const status = time > startsAt && !(await isHoliday(p.maktab_id)) ? "late" : "present";
  // Kiosk birinchi kelishni saqlaydi; qo'lda belgilash vaqtni almashtiradi. Kelgan o'quvchi "sababli" bo'lmaydi.
  await query(
    `INSERT INTO face_checkins (student_login, student_name, class_name, date, checked_at, status, distance, device, maktab_id)
     VALUES ($1, $2, $3, $4::date, COALESCE($5::timestamptz, NOW()), $6, $7, $8, $9)
     ON CONFLICT (student_login, date) DO UPDATE SET
       excused = CASE WHEN face_checkins.checked_at IS NULL AND face_checkins.left_at IS NULL THEN FALSE ELSE face_checkins.excused END,
       excuse_reason = CASE WHEN face_checkins.checked_at IS NULL AND face_checkins.left_at IS NULL THEN '' ELSE face_checkins.excuse_reason END,
       status = CASE WHEN face_checkins.checked_at IS NULL OR $10 THEN EXCLUDED.status ELSE face_checkins.status END,
       checked_at = CASE WHEN face_checkins.checked_at IS NULL OR $10 THEN EXCLUDED.checked_at ELSE face_checkins.checked_at END`,
    [p.login, p.full_name, p.class_name, day, timestamp(day, o.time), status, o.distance ?? null, o.device, p.maktab_id, !!o.manualBy],
  );
  await writeAttendance(p, day, status, o.manualBy ? `Qo'lda: keldi ${time} (${o.manualBy})` : `Face ID: keldi ${time}`);
  tellIn(p, s, time, status, startsAt);
  if (messagingAllowed(s) && s.notify_group) void postClassGroup(p, "in", time, { late: status === "late", manualBy: o.manualBy });
  return { time, status };
}

export async function markOut(p: FacePerson, s: FaceSettings, o: MarkOptions): Promise<{
  time: string; early: boolean; excused: boolean; lessons_end: string | null;
}> {
  const day = uzDateStr();
  const time = o.time ?? uzTime();
  const end = await lessonsEnd(p.class_name, s.default_end, p.maktab_id);
  const early = !!end && time < end;
  // Oldindan so'ralgan va tasdiqlangan ketish "erta ketdi" emas, ruxsat bilan hisoblanadi
  const permit = early && !o.excused ? await approvedExit(p.login, day) : null;
  const excused = !!o.excused || !!permit;
  const reason = permit?.reason ?? "", by = permit?.decided_by ?? (o.excused ? o.manualBy ?? "" : "");
  if (p.kind === "staff") await staffOut(p, { early, excused, reason, by }, o);
  else await query(
    `INSERT INTO face_checkins (student_login, student_name, class_name, date, checked_at, status, distance, device,
                                left_at, left_early, excused, excuse_reason, excused_by, maktab_id)
     VALUES ($1, $2, $3, $4::date, NULL, 'present', $5, $6, COALESCE($7::timestamptz, NOW()), $8, $9, $10, $11, $12)
     ON CONFLICT (student_login, date) DO UPDATE SET
       left_at = EXCLUDED.left_at, left_early = EXCLUDED.left_early, excused = EXCLUDED.excused,
       excuse_reason = EXCLUDED.excuse_reason, excused_by = EXCLUDED.excused_by, truant = FALSE`,
    [p.login, p.full_name, p.class_name, day, o.distance ?? null, o.device, timestamp(day, o.time), early, excused,
      reason, by, p.maktab_id],
  );
  if (p.kind === "student") {
    await query(
      `UPDATE attendance SET note = CASE WHEN note = '' THEN $1 ELSE note || ' · ' || $1 END
        WHERE student_login = $2 AND date = $3::date`,
      [`ketdi ${time}${excused ? " (ruxsat bilan)" : early ? " (erta)" : ""}`, p.login, day],
    ).catch((err) => logger.warn({ err }, "Face ID: davomat izohi yozilmadi"));
  }
  const note = excused ? " (ruxsat bilan)" : early ? ` (darslar ${end} da tugaydi)` : "";
  tell(p, s, "out", `🏠 Maktabdan chiqdingiz: ${time}${note}. Yaxshi dam oling!`, (l, ism) => l(`🏠 ${ism} maktabdan chiqdi: ${time}`, `🏠 ${ism}: ушёл(а) из школы в ${time}`)
    + (excused ? l(". Ruxsat bilan.", ". С разрешения.") : early ? l(`. Darslar ${end} da tugaydi, sababini sinf rahbaridan so'rang.`, `. Уроки заканчиваются в ${end}, уточните причину у классного руководителя.`) : ""));
  if (messagingAllowed(s) && s.notify_group) void postClassGroup(p, "out", time, { early, excused, manualBy: o.manualBy });
  return { time, early, excused, lessons_end: end };
}

// ─── Kiosk qarori ───────────────────────────────────────────────────────────

export type ScanMode = "auto" | "in" | "out";
export interface ScanResult {
  event: "in" | "out" | "already_in" | "already_out";
  name: string; class_name: string; time: string;
  status?: string; early?: boolean; excused?: boolean; arrived?: string | null; lessons_end?: string | null;
}

const RESCAN_GUARD_MS = 60_000; // shu vaqt ichidagi qayta skan "ketdi" emas
const OUT_REPEAT_MS = 10 * 60_000; // KETDI rejimida takror belgilash oralig'i

export async function scan(p: FacePerson, mode: ScanMode, o: MarkOptions): Promise<ScanResult> {
  const base = { name: p.full_name, class_name: p.class_name };
  const [s, twoShift, row] = await Promise.all([
    settingsFor(p),
    isTwoShift(p.maktab_id),
    queryOne<{ arrived: string | null; arrived_ms: number | null; left: string | null; left_ms: number | null; status: string }>(
      `SELECT to_char(checked_at AT TIME ZONE 'Asia/Tashkent', 'HH24:MI') AS arrived,
              (EXTRACT(EPOCH FROM checked_at) * 1000)::float8 AS arrived_ms,
              to_char(left_at AT TIME ZONE 'Asia/Tashkent', 'HH24:MI') AS "left",
              (EXTRACT(EPOCH FROM left_at) * 1000)::float8 AS left_ms,
              status
         FROM ${p.kind === "staff" ? STAFF_LOG : "face_checkins"} d
        WHERE ${p.kind === "staff" ? "login" : "student_login"} = $1 AND date = $2::date`,
      [p.login, uzDateStr()],
    ),
  ]);
  // Bugun hali kelmagan bo'lsa — rejimdan qat'i nazar "keldi"
  if (!row?.arrived) return { ...base, event: "in", ...(await markIn(p, s, o)) };
  const alreadyIn: ScanResult = { ...base, event: "already_in", time: row.arrived, status: row.status };

  if (mode === "out" && !twoShift) {
    if (row.left && Date.now() - (row.left_ms ?? 0) < OUT_REPEAT_MS) return { ...base, event: "already_out", time: row.left };
  } else {
    if (mode === "in" && !twoShift) return alreadyIn;
    if (row.left) return { ...base, event: "already_out", time: row.left };
    if (Date.now() - (row.arrived_ms ?? 0) < RESCAN_GUARD_MS) return alreadyIn;
    // 2 smena: smenasi tugamagan o'quvchi "ketdi" bo'lmaydi (ketishga ruxsat olganlar bundan mustasno)
    if (twoShift && (o.time ?? uzTime()) < outFrom(s) && !(await approvedExit(p.login, uzDateStr()))) return alreadyIn;
  }
  return { ...base, event: "out", arrived: row.arrived, ...(await markOut(p, s, o)) };
}
