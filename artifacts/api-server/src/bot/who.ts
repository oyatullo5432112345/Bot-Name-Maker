// Botga yozayotgan odam kim, qaysi maktabdan va qaysi sinflar bilan ishlay oladi.
// Turli maktablarda sinf nomlari bir xil ("8-B"), shuning uchun sinf hamma joyda maktabi bilan birga olinadi.
import { query, queryOne } from "../lib/db.js";
import { rahbarTelegram } from "../modules/tuman/rahbarlar.js";
import { IS_HEAD } from "../modules/staff/class-teacher.js";

const MANAGEMENT_ROLES = new Set(["admin", "director", "zam_direktor", "zavuch", "mudir"]);
const DEFAULT_SCHOOL = 3; // maktabi yozilmagan eski qatorlar

/** maktab_id: null — bosh admin, barcha maktablar */
export type Who =
  | { kind: "student"; tgId: number; login: string; full_name: string; class_name: string; class_id: string | null; maktab_id: number }
  | { kind: "staff"; tgId: number; id: string; login: string; full_name: string; role: string; class_id: string | null; maktab_id: number | null; is_head: boolean }
  | { kind: "admin"; tgId: number; maktab_id: null }
  /** Xalq ta'limi bo'limi rahbari: botda faqat saytga kiradi. maktab_id = -1, ya'ni hech bir maktab */
  | { kind: "tuman"; tgId: number; full_name: string; maktab_id: -1 };
export type StaffWho = Extract<Who, { kind: "staff" | "admin" }>;

export interface ClassRef { id: string; name: string; maktab_id: number | null; school: string }

export let ADMIN_ID = 0;
export function setAdminId(id: number): void { ADMIN_ID = id; }

export async function whoIs(tgId: number): Promise<Who | null> {
  const tuman = isRootAdmin(tgId) ? null : await rahbarTelegram(tgId);
  if (tuman) return { kind: "tuman", tgId, full_name: tuman.full_name, maktab_id: -1 };
  const staff = await queryOne<{ id: string; login: string; full_name: string; role: string; class_id: string | null; maktab_id: number; is_head: boolean }>(
    `SELECT s.id, s.login, s.full_name, s.role, s.class_id, COALESCE(s.maktab_id, $2) AS maktab_id,
            EXISTS (SELECT 1 FROM classes c WHERE ${IS_HEAD}) AS is_head
       FROM staff s WHERE s.telegram_id = $1 LIMIT 1`,
    [tgId, DEFAULT_SCHOOL]
  );
  if (staff) return { kind: "staff", tgId, ...staff, maktab_id: staff.role === "admin" ? null : staff.maktab_id };
  if (ADMIN_ID > 0 && tgId === ADMIN_ID) return { kind: "admin", tgId, maktab_id: null };

  const student = await queryOne<{ login: string; full_name: string; class_name: string; class_id: string | null; maktab_id: number }>(
    `SELECT u.login, u.full_name, u.class_name, c.id AS class_id, COALESCE(u.maktab_id, $2) AS maktab_id
       FROM users u LEFT JOIN classes c ON c.name = u.class_name AND c.maktab_id = COALESCE(u.maktab_id, $2)
      WHERE u.telegram_id = $1 LIMIT 1`,
    [tgId, DEFAULT_SCHOOL]
  );
  return student ? { kind: "student", tgId, ...student } : null;
}

/** Saytdan kirgan xodim: bot bilan bir xil sinf qoidasi ishlashi uchun */
export async function whoByLogin(login: string): Promise<Who | null> {
  const s = await queryOne<{ id: string; login: string; full_name: string; role: string; class_id: string | null; maktab_id: number; is_head: boolean }>(
    `SELECT s.id, s.login, s.full_name, s.role, s.class_id, COALESCE(s.maktab_id, $2) AS maktab_id,
            EXISTS (SELECT 1 FROM classes c WHERE ${IS_HEAD}) AS is_head FROM staff s WHERE s.login = $1`, [login, DEFAULT_SCHOOL]);
  return s && { kind: "staff", tgId: 0, ...s };
}

export function isManagement(who: Who | null): who is StaffWho {
  return who?.kind === "admin" || (who?.kind === "staff" && MANAGEMENT_ROLES.has(who.role));
}
export function isStaffLike(who: Who | null): who is StaffWho {
  return who?.kind === "staff" || who?.kind === "admin";
}
export const isRootAdmin = (tgId: number): boolean => ADMIN_ID > 0 && tgId === ADMIN_ID;

/** Menyu roli: guest — hisobi ulanmagan odam, staff — dars bermaydigan xodim, boss — direktor, zavuch, MMTB */
export type MenuRole = "guest" | "student" | "teacher" | "head" | "staff" | "boss" | "admin" | "tuman";
export function menuRole(who: Who | null): MenuRole {
  if (!who) return "guest";
  if (who.kind === "admin") return "admin";
  if (who.kind === "student") return "student";
  if (who.kind === "tuman") return "tuman";
  if (MANAGEMENT_ROLES.has(who.role)) return who.maktab_id === null ? "admin" : "boss";
  if (who.is_head || ["sinf_rahbari", "boshlangich_oqituvchi"].includes(who.role)) return "head";
  return who.role === "kutubxonachi" ? "staff" : "teacher";
}

export const staffName = (who: Who): string => (who.kind === "admin" ? "Administrator" : who.full_name);
export const staffLogin = (who: Who): string => (who.kind === "admin" ? "admin" : who.kind === "tuman" ? "" : who.login);

/** Shu maktabning ishi unga tegishlimi? Bosh adminga — hammasi */
export const sameSchool = (who: Who, maktabId: number | null): boolean => who.maktab_id === null || who.maktab_id === maktabId;

function sortClasses<T extends { name: string }>(list: T[]): T[] {
  return [...list].sort((a, b) => a.name.localeCompare(b.name, "uz", { numeric: true }));
}

/** Maktab sinflari; null — barcha maktablarniki */
export async function classesOfSchool(maktabId: number | null): Promise<ClassRef[]> {
  return sortClasses(await query<ClassRef>(
    `SELECT c.id, c.name, c.maktab_id, COALESCE(m.nom, '') AS school
       FROM classes c LEFT JOIN maktablar m ON m.id = c.maktab_id
      WHERE c.name <> '' AND ($1::int IS NULL OR c.maktab_id = $1)`, [maktabId]));
}

/** O'qituvchi ishlaydigan sinflar (rahbar bo'lsa — maktabining hammasi) */
export async function classesFor(who: Who): Promise<ClassRef[]> {
  const boss: boolean = isManagement(who);
  if (boss) return classesOfSchool(who.maktab_id);
  if (who.kind !== "staff") return [];
  return sortClasses(await query<ClassRef>(
    `SELECT c.id, c.name, c.maktab_id, '' AS school FROM classes c
      WHERE c.maktab_id = $3
        AND (c.id::text = $2
         OR c.teacher_id = $1
         OR c.id IN (SELECT class_id FROM timetable WHERE teacher_id = $1)
         OR c.id IN (SELECT class_id FROM teacher_subjects WHERE teacher_id = $1 AND class_id IS NOT NULL))`,
    [who.id, who.class_id ?? "", who.maktab_id]
  ));
}

export async function canUseClass(who: Who, classId: string): Promise<boolean> {
  return (await classesFor(who)).some((c) => c.id === classId);
}

export interface Classmate { login: string; full_name: string; telegram_id: number | null }

/** Sinf o'quvchilari: nomi ham, maktabi ham mos kelganlari */
export async function studentsOfClass(classId: string): Promise<Classmate[]> {
  return query<Classmate>(
    `SELECT u.login, u.full_name, u.telegram_id FROM users u
       JOIN classes c ON c.name = u.class_name AND c.maktab_id = COALESCE(u.maktab_id, $2)
      WHERE c.id::text = $1 ORDER BY u.full_name`, [classId, DEFAULT_SCHOOL]);
}
