// Sabablilik: qo'lda qo'yilgan belgi, oldindan aytilgan kelmaslik va tasdiqlangan ketish so'rovi.
import { queryOne } from "../../lib/db.js";

/** SQL sharti: o'quvchi shu kuni sababli kelmagan yoki ruxsat bilan ketgan (fc — face_checkins qatori, bo'lmasligi mumkin).
 *  O'quvchi baribir kelgan bo'lsa, oldindan aytilgan kelmaslik hisobga olinmaydi. */
export const excusedSql = (login: string, date: string, fc = "fc") =>
  `(COALESCE(${fc}.excused, FALSE) OR (${fc}.checked_at IS NULL AND EXISTS (
     SELECT 1 FROM absence_notices an WHERE an.student_login = ${login} AND an.date = ${date})))`;

/** SQL ifodasi: sababi (belgidagi, bo'lmasa oldindan yozilgani) */
export const reasonSql = (login: string, date: string, fc = "fc") =>
  `COALESCE(NULLIF(${fc}.excuse_reason, ''),
     (SELECT an.reason FROM absence_notices an WHERE an.student_login = ${login} AND an.date = ${date} AND ${fc}.checked_at IS NULL), '')`;

/** SQL sharti: shu kuni erta ketishga ruxsat berilgan */
export const exitApprovedSql = (login: string, date: string) =>
  `EXISTS (SELECT 1 FROM exit_requests ex
            WHERE ex.student_login = ${login} AND ex.date = ${date} AND ex.status = 'approved')`;

/** Tasdiqlangan ketish so'rovining sababi va vaqti; bo'lmasa null */
export function approvedExit(login: string, date: string): Promise<{ reason: string; decided_by: string } | null> {
  return queryOne(
    `SELECT reason, decided_by FROM exit_requests
      WHERE student_login = $1 AND date = $2::date AND status = 'approved' ORDER BY decided_at DESC LIMIT 1`,
    [login, date],
  );
}
