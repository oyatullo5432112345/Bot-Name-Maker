// Onlayn kurs: rollar, qoidalar va mazmun (bazadagi yoki tayyor kurs).
import type { Request } from "express";
import { query } from "../../lib/db.js";
import { Refusal } from "../../lib/reply-error.js";
import { getAuthUser, schoolOf } from "../auth/session.js";
import { DEFAULT_COURSES } from "./content.js";

export const PASS_SCORE = 7;
export const MAX_ATTEMPTS = 3;
export const TEST_SIZE = 10;
export const REPORT_ROLES = ["admin", "director", "zam_direktor", "zavuch"]; // MMTB = zam_direktor

export type CourseRole = "oquvchi" | "oqituvchi" | "sinf_rahbari" | "rahbariyat";

export const COURSE_NAMES: Record<CourseRole, string> = {
  oquvchi: "O'quvchi uchun onlayn kurs",
  oqituvchi: "O'qituvchi uchun onlayn kurs",
  sinf_rahbari: "Sinf rahbari uchun onlayn kurs",
  rahbariyat: "Rahbariyat uchun onlayn kurs",
};

function courseRoleOf(role: string): CourseRole {
  if (role === "student") return "oquvchi";
  if (role === "sinf_rahbari") return "sinf_rahbari";
  if (REPORT_ROLES.includes(role)) return "rahbariyat";
  return "oqituvchi";
}

export interface Learner { login: string; role: string; fullName: string; school: number | null; course: CourseRole }

export function requireLearner(req: Request): Learner {
  const u = getAuthUser(req.headers.authorization);
  if (!u) throw new Refusal(401, "Avtorizatsiya talab etiladi");
  const role = String(u["role"] ?? "");
  return { login: String(u["login"] ?? ""), role, fullName: String(u["full_name"] ?? ""), school: schoolOf(u), course: courseRoleOf(role) };
}

export function requireManager(req: Request): Learner {
  const u = requireLearner(req);
  if (!REPORT_ROLES.includes(u.role)) throw new Refusal(403, "Ruxsat yo'q");
  return u;
}

function shuffle<T>(items: T[]): T[] {
  const a = items.slice();
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j]!, a[i]!];
  }
  return a;
}

export interface StoredQuestion {
  id: string;
  matn: string;
  variantlar: string[];
  togri_matn: string; // faqat serverda turadi
}

export const withoutAnswer = ({ id, matn, variantlar }: StoredQuestion) => ({ id, matn, variantlar });

export async function getLessons(course: CourseRole) {
  const rows = await query<{ id: string; tartib: number; sarlavha: string; matn: string }>(
    "SELECT id, tartib, sarlavha, matn FROM kurs_modullar WHERE rol = $1 ORDER BY tartib", [course]
  );
  if (rows.length > 0) return rows;
  return DEFAULT_COURSES[course].lessons.map(([sarlavha, matn], i) => ({ id: `t${i + 1}`, tartib: i + 1, sarlavha, matn }));
}

/** Test uchun tasodifiy savollar. Bazada savol yetmasa, tayyor kursniki olinadi. */
export async function pickQuestions(course: CourseRole): Promise<StoredQuestion[]> {
  const rows = await query<{ id: string; matn: string; javoblar: string[]; togri: number }>(
    "SELECT id, matn, javoblar, togri FROM kurs_savollar WHERE rol = $1 AND faol ORDER BY random() LIMIT $2", [course, TEST_SIZE]
  );
  if (rows.length === TEST_SIZE) {
    return rows.map((q) => ({ id: q.id, matn: q.matn, variantlar: shuffle(q.javoblar), togri_matn: q.javoblar[q.togri] ?? "" }));
  }
  const ready = DEFAULT_COURSES[course].questions.map(([matn, ...javoblar], i) => (
    { id: `t${i + 1}`, matn, variantlar: shuffle(javoblar), togri_matn: javoblar[0]! }
  ));
  return shuffle(ready).slice(0, TEST_SIZE);
}
