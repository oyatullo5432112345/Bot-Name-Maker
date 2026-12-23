// ─────────────────────────────────────────────────────────────────────────────
// MONITORING — chorak testlari va so'rovnomalar
//
//   kind = "test"    → to'g'ri javobli, ball hisoblanadigan test (reyting/tahlilga kiradi)
//   kind = "survey"  → to'g'ri javobsiz so'rovnoma (faqat fikrlar statistikasi,
//                      reyting va tahlilga KIRMAYDI, Telegram o'yinlarining savol bankiga ham kirmaydi)
//
// Maktab izolyatsiyasi: admin (tuman) hammasini, qolganlar faqat o'z maktabini ko'radi.
// ─────────────────────────────────────────────────────────────────────────────
import { createHmac } from "node:crypto";
import type { Request, Response } from "express";
import { query, queryOne } from "../../lib/db.js";
import { isoUtc } from "../../lib/iso-utc.js";
import { isUuid } from "../../lib/uuid.js";
import { getAuthUser, schoolOf } from "../auth/session.js";

export type User = Record<string, unknown>;
export type Kind = "test" | "survey";

// Boshqaruv: barcha maktab testlari; o'qituvchilar — faqat o'zi yaratganlari
export const MANAGE_ROLES = ["admin", "director", "zam_direktor", "zavuch"];
export const STAFF_ROLES = [...MANAGE_ROLES, "teacher", "sinf_rahbari", "boshlangich_oqituvchi"];
const SECRET = process.env["TOKEN_SECRET"] ?? process.env["JWT_SECRET"] ?? "talim-dev-secret";

export const str = (v: unknown): string => (typeof v === "string" ? v : "");
export const roleOf = (u: User): string => str(u["role"]);
export const loginOf = (u: User): string => str(u["login"]);

export function pct(score: number, total: number): number {
  if (total <= 0) return 0;
  return Math.round((score / total) * 1000) / 10;
}

/** O'quv yili va chorak — hozirgi sanaga qarab */
export function currentAcademicYear(d = new Date()): string {
  const y = d.getFullYear();
  return d.getMonth() >= 7 ? `${y}-${y + 1}` : `${y - 1}-${y}`;
}
export function currentQuarter(d = new Date()): number {
  const m = d.getMonth() + 1;
  if (m >= 9 && m <= 10) return 1;
  if (m >= 11 || m === 12) return 2;
  if (m >= 1 && m <= 3) return 3;
  return 4;
}

/** Anonim so'rovnomada o'quvchi shaxsini yashiruvchi, lekin "bir marta" qoidasini saqlovchi kalit */
function anonKey(login: string, testId: string): string {
  return "anon_" + createHmac("sha256", SECRET).update(`${testId}:${login}`).digest("hex").slice(0, 32);
}

export interface TestRow {
  id: string; title: string; subject: string; class_name: string | null;
  quarter: number; academic_year: string; duration_minutes: number;
  is_anonymous: boolean; show_result_immediately: boolean; has_options: boolean;
  status: "draft" | "open" | "closed"; opens_at: string | null; closes_at: string | null;
  scheduled_open_at: string | null; timed: boolean; pause_seconds: number;
  maktab_id: number; kind: Kind; created_by_login: string | null; created_at: string;
}
export interface QuestionRow {
  id: string; test_id: string; question: string; options: string[] | null;
  correct_index: number | null; correct_text: string | null; order_index: number;
  difficulty: "oson" | "orta" | "qiyin"; time_seconds: number | null;
}
export interface StoredAnswer { question_id: string; chosen_index?: number; text_answer?: string }

const DATES = ["opens_at", "closes_at", "scheduled_open_at", "created_at"];
/** monitoring_tests ustunlari (t.*), sanalar hamma brauzer tushunadigan ISO ko'rinishida */
export const TEST_COLUMNS = [
  "t.id", "t.title", "t.subject", "t.class_name", "t.quarter", "t.academic_year", "t.duration_minutes", "t.is_anonymous",
  "t.show_result_immediately", "t.status", "t.created_by_login", "t.has_options", "t.timed", "t.pause_seconds", "t.maktab_id", "t.kind",
  ...DATES.map((c) => `${isoUtc(`t.${c}`)} AS ${c}`),
].join(", ");

/** O'quvchi shu test uchun qanday kalit bilan yozilgan */
export function attemptKey(t: Pick<TestRow, "id" | "kind" | "is_anonymous">, login: string): string {
  return t.kind === "survey" && t.is_anonymous ? anonKey(login, t.id) : login;
}

export function parseAnswers(raw: unknown): StoredAnswer[] {
  let v = raw;
  if (typeof v === "string") { try { v = JSON.parse(v); } catch { return []; } }
  return Array.isArray(v) ? (v as StoredAnswer[]) : [];
}

// ─── Ruxsat yordamchilari ────────────────────────────────────────────────────
export function staffUser(req: Request, res: Response): User | null {
  const u = getAuthUser(req.headers.authorization);
  if (!u || !STAFF_ROLES.includes(roleOf(u))) { res.status(403).json({ error: "Ruxsat yo'q" }); return null; }
  return u;
}
export function analyticsUser(req: Request, res: Response): User | null {
  const u = getAuthUser(req.headers.authorization);
  if (!u || !MANAGE_ROLES.includes(roleOf(u))) { res.status(403).json({ error: "Ruxsat yo'q" }); return null; }
  return u;
}
export function studentUser(req: Request, res: Response): User | null {
  const u = getAuthUser(req.headers.authorization);
  if (!u || roleOf(u) !== "student") { res.status(403).json({ error: "Faqat o'quvchilar uchun" }); return null; }
  return u;
}

export async function loadTest(id: string | undefined): Promise<TestRow | null> {
  if (!isUuid(id)) return null;
  return queryOne<TestRow>(`SELECT ${TEST_COLUMNS} FROM monitoring_tests t WHERE id = $1`, [id]);
}
export function sameSchool(user: User, t: TestRow): boolean {
  const mid = schoolOf(user);
  return mid === null || t.maktab_id === mid;
}
/** Tahrirlash / o'chirish / natijalarni ko'rish huquqi */
export function canManage(user: User, t: TestRow): boolean {
  if (!sameSchool(user, t)) return false;
  return MANAGE_ROLES.includes(roleOf(user)) || t.created_by_login === loginOf(user);
}
/** Staff + test + huquqni bir joyda tekshiradi */
export async function managedTest(req: Request, res: Response): Promise<{ user: User; test: TestRow } | null> {
  const user = staffUser(req, res);
  if (!user) return null;
  const test = await loadTest(req.params["id"] as string | undefined);
  if (!test || !sameSchool(user, test)) { res.status(404).json({ error: "Topilmadi" }); return null; }
  if (!canManage(user, test)) { res.status(403).json({ error: "Bu test sizga tegishli emas" }); return null; }
  return { user, test };
}
export function fail(res: Response, err: unknown, msg: string): void {
  console.error(`[monitoring] ${msg}:`, (err as Error).message);
  res.status(500).json({ error: msg });
}

// ─── Avto-ochilish ───────────────────────────────────────────────────────────
let schedulerStarted = false;
export function startMonitoringScheduler(): void {
  if (schedulerStarted) return;
  schedulerStarted = true;
  const tick = async () => {
    try {
      await query(
        `UPDATE monitoring_tests SET status = 'open', opens_at = NOW()
          WHERE status = 'draft' AND scheduled_open_at IS NOT NULL AND scheduled_open_at <= NOW()`
      );
    } catch (err) {
      console.error("Monitoring scheduler xatosi:", (err as Error).message);
    }
  };
  void tick();
  setInterval(() => void tick(), 20_000);
}
