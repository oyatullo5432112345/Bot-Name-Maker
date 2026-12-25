// Oldindan aytilgan kelmaslik (bugun/ertaga) va dars vaqtida ketish so'rovi.
// Ketishni direktor, zavuch yoki direktor o'rinbosari tasdiqlaydi.
import { Router, type IRouter } from "express";
import { inTransaction, query } from "../../lib/db.js";
import { Refusal } from "../../lib/reply-error.js";
import { uzDateStr } from "../../lib/tg-shared.js";
import { CLASS_AND_MANAGE, allow, chosenSchool, isManager, nameOf } from "./access.js";
import { DATE_RE, TIME_RE, addDays, dateOrToday } from "./clock.js";
import { personFor } from "./people.js";
import { xodimSorovi } from "../ota-ona/ariza.js";

const router: IRouter = Router();
const APPROVERS = ["director", "zavuch", "zam_direktor"];

const cleanReason = (v: unknown) => String(v ?? "").trim().slice(0, 300);

// POST /faceid/absence-notice { student_login, date?, reason }
router.post("/faceid/absence-notice", allow(CLASS_AND_MANAGE, async (u, req) => {
  const { student_login, date, reason } = (req.body ?? {}) as { student_login?: string; date?: string; reason?: string };
  const today = uzDateStr();
  const tomorrow = addDays(today, 1);
  const day = date && DATE_RE.test(date) ? date : tomorrow;
  if (day !== today && day !== tomorrow) throw new Refusal(400, "Sababli belgilash faqat bugun yoki ertaga uchun");
  const why = cleanReason(reason);
  if (!student_login || !why) throw new Refusal(400, "O'quvchi va sabab kerak");
  const person = await personFor(u, student_login);
  // Oldindan ruxsatni faqat rahbariyat beradi: sinf rahbarining so'rovi unga yuboriladi
  if (!isManager(u)) {
    await xodimSorovi(person, day, why, nameOf(u));
    return { ok: true, date: day, kutadi: true };
  }
  await query(
    `INSERT INTO absence_notices (student_login, date, reason, created_by, maktab_id)
     VALUES ($1, $2::date, $3, $4, $5)
     ON CONFLICT (student_login, date) DO UPDATE SET reason = EXCLUDED.reason, created_by = EXCLUDED.created_by`,
    [person.login, day, why, nameOf(u), person.maktab_id],
  );
  return { ok: true, date: day };
}));

// POST /faceid/exit-request { student_login, leave_time: "HH:MM", reason } — faqat bugun
router.post("/faceid/exit-request", allow(CLASS_AND_MANAGE, async (u, req) => {
  const { student_login, leave_time, reason } = (req.body ?? {}) as { student_login?: string; leave_time?: string; reason?: string };
  const why = cleanReason(reason);
  if (!student_login || !why || !TIME_RE.test(String(leave_time ?? ""))) {
    throw new Refusal(400, "O'quvchi, ketish vaqti (HH:MM) va sabab kerak");
  }
  const person = await personFor(u, student_login);
  // Ikki marta bosilsa ham bitta kutilayotgan so'rov qoladi
  const updated = await query(
    `UPDATE exit_requests SET leave_time = $3, reason = $4, requested_by = $5
      WHERE student_login = $1 AND date = $2::date AND status = 'pending' RETURNING id`,
    [person.login, uzDateStr(), leave_time, why, nameOf(u)],
  );
  if (!updated.length) {
    await query(
      `INSERT INTO exit_requests (student_login, student_name, class_name, date, leave_time, reason, requested_by, maktab_id)
       VALUES ($1, $2, $3, $4::date, $5, $6, $7, $8)`,
      [person.login, person.full_name, person.class_name, uzDateStr(), leave_time, why, nameOf(u), person.maktab_id],
    );
  }
  return { ok: true };
}));

// GET /faceid/exit-requests?date= — rahbariyatga hammasi, sinf rahbariga o'z sinfi
router.get("/faceid/exit-requests", allow(CLASS_AND_MANAGE, async (u, req) => {
  const date = dateOrToday(req.query["date"]);
  const requests = await query(
    `SELECT id, student_login, student_name, class_name, to_char(date, 'YYYY-MM-DD') AS date,
            leave_time, reason, requested_by, status, decided_by,
            to_char(decided_at AT TIME ZONE 'Asia/Tashkent', 'HH24:MI') AS decided_time
       FROM exit_requests
      WHERE maktab_id = $1 AND date = $2::date AND ($3::text IS NULL OR class_name = $3)
      ORDER BY created_at DESC`,
    [chosenSchool(u), date, isManager(u) ? null : String(u.class_name ?? "")],
  );
  return { date, can_decide: APPROVERS.includes(String(u.role)), requests };
}));

// POST /faceid/exit-request/:id/decide { approve: boolean }
router.post("/faceid/exit-request/:id/decide", allow(APPROVERS, async (u, req) => {
  const id = Number(req.params["id"]);
  if (!Number.isInteger(id)) throw new Refusal(400, "Noto'g'ri so'rov");
  const approve = req.body?.approve === true;
  await inTransaction(async (tx) => {
    const [r] = await tx<{ student_login: string; date: string; reason: string }>(
      `UPDATE exit_requests SET status = $1, decided_by = $2, decided_at = NOW()
        WHERE id = $3 AND maktab_id = $4 AND status = 'pending'
        RETURNING student_login, date::text AS date, reason`,
      [approve ? "approved" : "rejected", nameOf(u), id, chosenSchool(u)],
    );
    if (!r) throw new Refusal(404, "So'rov topilmadi yoki allaqachon qaror qilingan");
    // O'quvchi qarordan oldin chiqib ketgan bo'lsa — "erta ketdi" ruxsat bilanga aylanadi
    if (approve) {
      await tx(
        `UPDATE face_checkins SET excused = TRUE, truant = FALSE, excuse_reason = $3, excused_by = $4
          WHERE student_login = $1 AND date = $2::date AND left_at IS NOT NULL AND left_early`,
        [r.student_login, r.date, r.reason, nameOf(u)],
      );
    }
  });
  return { ok: true };
}, "Faqat direktor, zavuch yoki MMTB tasdiqlaydi"));

export default router;
