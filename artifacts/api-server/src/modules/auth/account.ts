// Kirgan odamning sessiya ma'lumoti. Hamma kirish yo'li (ID, parol, yuz, Telegram) shu yerdan oladi —
// shunda maktabi va sinfi har doim bir xil aniqlanadi.
import { queryOne } from "../../lib/db.js";
import { rahbarPayload, rahbarTelegram } from "../tuman/rahbarlar.js";
import { classOfStaff } from "../staff/class-teacher.js";

const DEFAULT_SCHOOL = 3; // maktabi yozilmagan eski qatorlar
const TEACHING_ROLES = ["teacher", "sinf_rahbari", "boshlangich_oqituvchi"];

export interface StudentAccount {
  id: string; login: string; full_name: string; class_name: string; password: string;
  login_id: string | null; pin_set: boolean; telegram_id: number | null; pro_expires_at: string | null; maktab_id: number | null;
}
export interface StaffAccount {
  id: string; login: string; full_name: string; role: string; password: string; class_id: string | null;
  telegram_id: number | null; subjects: string[] | null; can_teach: boolean | null;
  pro_expires_at: string | null; maktab_id: number | null;
}

const STUDENT = `SELECT id, login, full_name, class_name, password, login_id, COALESCE(pin_set, false) AS pin_set,
  telegram_id, pro_expires_at, maktab_id FROM users`;
const STAFF = `SELECT id, login, full_name, role, password, class_id, telegram_id, subjects, can_teach,
  pro_expires_at, maktab_id FROM staff`;

export const studentByLogin = (login: string) =>
  queryOne<StudentAccount>(`${STUDENT} WHERE LOWER(login) = LOWER($1)`, [login]);
export const staffByLogin = (login: string) =>
  queryOne<StaffAccount>(`${STAFF} WHERE LOWER(login) = LOWER($1)`, [login]);
export const studentById = (id: string) => queryOne<StudentAccount>(`${STUDENT} WHERE id::text = $1`, [id]);
export const staffById = (id: string) => queryOne<StaffAccount>(`${STAFF} WHERE id::text = $1`, [id]);
export const staffByLoginId = (loginId: string) =>
  queryOne<StaffAccount>(`${STAFF} WHERE login_id = $1`, [loginId]);

/** O'quvchi ID si faqat o'z maktabida yagona: bir nechta maktabda uchrasa — null */
export async function studentByLoginId(loginId: string): Promise<StudentAccount | null> {
  return queryOne<StudentAccount>(
    `${STUDENT} WHERE login_id = $1 AND (SELECT COUNT(*) FROM users WHERE login_id = $1) = 1`, [loginId]);
}

export async function studentPayload(u: StudentAccount) {
  const maktab_id = u.maktab_id ?? DEFAULT_SCHOOL;
  const cls = await queryOne<{ id: string }>(
    "SELECT id FROM classes WHERE name = $1 AND maktab_id = $2", [u.class_name, maktab_id]);
  return {
    id: u.id ?? String(u.telegram_id), role: "student", full_name: u.full_name, login: u.login,
    class_name: u.class_name, class_id: cls?.id ?? null, telegram_id: u.telegram_id,
    pro_expires_at: u.pro_expires_at ?? null, maktab_id,
  };
}

export async function staffPayload(s: StaffAccount) {
  const cls = await classOfStaff(s.id, s.class_id);
  return {
    id: s.id, role: s.role, full_name: s.full_name, login: s.login,
    class_name: cls?.name ?? null, class_id: cls?.id ?? null, telegram_id: s.telegram_id,
    subjects: TEACHING_ROLES.includes(s.role) ? (s.subjects ?? []) : undefined,
    can_teach: s.can_teach ?? false, pro_expires_at: s.pro_expires_at ?? null,
    maktab_id: s.role === "admin" ? null : (s.maktab_id ?? DEFAULT_SCHOOL), // admin — barcha maktablar
  };
}

export function adminPayload(telegram_id: number | null = null) {
  return {
    id: "admin", role: "admin", full_name: "Administrator", login: "admin",
    class_name: null, class_id: null, telegram_id, maktab_id: null,
  };
}

/** Telegram akkaunti qaysi hisobga ulangan? Hech qaysiga bo'lmasa — null */
export async function payloadByTelegram(tgId: number, adminTgId: number) {
  const tuman = tgId === adminTgId ? null : await rahbarTelegram(tgId);
  if (tuman) return rahbarPayload(tuman);
  const staff = await queryOne<StaffAccount>(`${STAFF} WHERE telegram_id = $1 LIMIT 1`, [tgId]);
  if (staff) return staffPayload(staff);
  if (adminTgId > 0 && tgId === adminTgId) return adminPayload(tgId);
  const student = await queryOne<StudentAccount>(`${STUDENT} WHERE telegram_id = $1 LIMIT 1`, [tgId]);
  return student ? studentPayload(student) : null;
}
