// Turniketdan o'tganni davomatga yozish. Yozuv Face ID bilan bir joyga tushadi (markIn/markOut), birinchi kelish saqlanadi.
// Tanaffusda chiqib kirganlar "erta ketdi" bo'lmasin: ketish faqat darslar tugagandan keyin yoziladi.
import { inTransaction, query, queryOne } from "../../lib/db.js";
import { logger } from "../../lib/logger.js";
import { uzDateStr } from "../../lib/tg-shared.js";
import { markIn, markOut, settingsFor } from "../faceid/checkins.js";
import { uzMoment } from "../faceid/clock.js";
import { otishYoz } from "../faceid/otishlar.js";
import { lessonsEnd } from "../faceid/lessons.js";
import { findPerson, type FacePerson } from "../faceid/people.js";
import { STAFF_LOG } from "../faceid/staff-checkins.js";
import { schoolActive } from "../admin/maktab-ochiq.js";
import type { Tur } from "./adapter.js";
import { tayyor } from "./schema.js";

const BIRINCHI_RAQAM = 1001; // kichik raqamlar odatda qurilma adminlariga band
const SOAT_FARQI_MS = 5 * 60_000;

/** Bugungi natija so'z bilan: qurilmalar oynasida ko'rinadi */
async function yoz(mid: number, shaxs: string, tur: Tur, vaqt: Date): Promise<string> {
  const m = await queryOne<{ yoq: boolean }>("SELECT turniket_davomat AS yoq FROM maktablar WHERE id = $1 AND deleted_at IS NULL", [mid]);
  if (!m?.yoq || !(await schoolActive(mid))) return "";
  if (!/^\d{1,9}$/.test(shaxs)) return "raqam noma'lum";
  const r = await queryOne<{ login: string }>("SELECT login FROM turniket_raqamlar WHERE maktab_id = $1 AND raqam = $2", [mid, Number(shaxs)]);
  const p = r && await findPerson(r.login, mid);
  if (!p) return "raqam noma'lum";
  // Internet uzilib, kechikib kelgan xabar o'z vaqti bilan yoziladi; boshqa kunniki va soati noto'g'ri qurilmaniki yozilmaydi
  const { day, time } = uzMoment(vaqt.getTime());
  if (day !== uzDateStr() || vaqt.getTime() > Date.now() + SOAT_FARQI_MS) return "vaqti mos emas";
  void otishYoz(p, vaqt.getTime(), tur === "kirish" || tur === "chiqish" ? tur : "");
  return otdi(p, tur, time);
}

async function otdi(p: FacePerson, tur: Tur, time: string): Promise<string> {
  const xodim = p.kind === "staff", s = await settingsFor(p);
  const [oxiri, bor] = await Promise.all([
    lessonsEnd(p.class_name, s.default_end, p.maktab_id),
    queryOne<{ keldi: string | null; ketdi: string | null }>(
      `SELECT to_char(checked_at AT TIME ZONE 'Asia/Tashkent', 'HH24:MI') AS keldi, to_char(left_at AT TIME ZONE 'Asia/Tashkent', 'HH24:MI') AS ketdi
         FROM ${xodim ? STAFF_LOG : "face_checkins"} d WHERE ${xodim ? "login" : "student_login"} = $1 AND date = $2::date`, [p.login, uzDateStr()]),
  ]);
  const tugadi = !!oxiri && time >= oxiri;
  if (!bor?.keldi) {
    // Darsdan keyin birinchi marta ko'ringan o'quvchi "keldi" bo'lmaydi
    if (tur === "chiqish" || (tugadi && !xodim)) return "";
    await markIn(p, s, { time, device: "turniket" });
    return "keldi";
  }
  if (tur === "kirish" || !tugadi || bor.ketdi || time <= bor.keldi) return "";
  await markOut(p, s, { time, device: "turniket" });
  return "ketdi";
}

/** Bir maktabning hodisalari ketma-ket yoziladi: ikki marta kelgan xabar ikki marta yozilmasin */
const navbat = new Map<number, Promise<void>>();
export function davomatga(hodisa: { id: string; maktab_id: number; shaxs: string; tur: Tur; vaqt: Date }): void {
  const ish = (navbat.get(hodisa.maktab_id) ?? Promise.resolve()).then(async () => {
    try {
      const natija = await yoz(hodisa.maktab_id, hodisa.shaxs, hodisa.tur, hodisa.vaqt);
      if (natija) await query("UPDATE turniket_hodisalar SET natija = $2 WHERE id = $1", [hodisa.id, natija]);
    } catch (err) { logger.error({ err }, "Turniket: davomatga yozilmadi"); }
  });
  navbat.set(hodisa.maktab_id, ish);
  void ish.finally(() => { if (navbat.get(hodisa.maktab_id) === ish) navbat.delete(hodisa.maktab_id); });
}

export interface RaqamQator { raqam: number; ism: string; guruh: string }
/** Raqami yo'qlarga navbatdagi raqam beriladi. Berilgan raqam o'zgarmaydi va boshqaga o'tmaydi */
export async function raqamlar(mid: number, xodimGuruhi: string): Promise<RaqamQator[]> {
  await tayyor;
  return inTransaction(async (tx) => {
    await tx("SELECT pg_advisory_xact_lock(hashtext('turniket-raqam:' || $1))", [String(mid)]);
    await tx(
      `WITH odam AS (
         SELECT login, 1 AS n, class_name AS g, full_name FROM users WHERE maktab_id = $1
         UNION ALL SELECT login, 2, '', full_name FROM staff s WHERE maktab_id = $1 AND role <> 'admin' AND login <> '' AND NOT EXISTS (SELECT 1 FROM users u WHERE u.login = s.login))
       INSERT INTO turniket_raqamlar (maktab_id, login, raqam)
       SELECT $1, o.login, (SELECT COALESCE(MAX(raqam), $2 - 1) FROM turniket_raqamlar WHERE maktab_id = $1) + ROW_NUMBER() OVER (ORDER BY n, g, full_name, login)
         FROM odam o WHERE NOT EXISTS (SELECT 1 FROM turniket_raqamlar r WHERE r.maktab_id = $1 AND r.login = o.login)`, [mid, BIRINCHI_RAQAM]);
    return tx<RaqamQator>(
      `SELECT r.raqam, COALESCE(u.full_name, s.full_name) AS ism, CASE WHEN u.login IS NOT NULL THEN COALESCE(u.class_name, '') ELSE $2 END AS guruh
         FROM turniket_raqamlar r LEFT JOIN users u ON u.login = r.login AND u.maktab_id = $1 LEFT JOIN staff s ON s.login = r.login AND s.maktab_id = $1 AND u.login IS NULL
        WHERE r.maktab_id = $1 AND (u.login IS NOT NULL OR s.login IS NOT NULL) ORDER BY (u.login IS NULL), guruh, ism`, [mid, xodimGuruhi]);
  });
}
