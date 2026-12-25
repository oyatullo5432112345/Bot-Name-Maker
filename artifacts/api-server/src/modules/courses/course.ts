// Onlayn kurs: rollar va kim kira oladi.
import type { Request } from "express";
import { Refusal } from "../../lib/reply-error.js";
import { getAuthUser, schoolOf } from "../auth/session.js";

export const REPORT_ROLES = ["admin", "director", "zam_direktor", "zavuch"]; // MMTB = zam_direktor

export type CourseRole = "oquvchi" | "oqituvchi" | "sinf_rahbari" | "rahbariyat";

export const COURSE_NAMES: Record<CourseRole, string> = {
  oquvchi: "O'quvchi uchun onlayn kurs",
  oqituvchi: "O'qituvchi uchun onlayn kurs",
  sinf_rahbari: "Sinf rahbari uchun onlayn kurs",
  rahbariyat: "Rahbariyat uchun onlayn kurs",
};

export function courseRoleOf(role: string): CourseRole {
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
