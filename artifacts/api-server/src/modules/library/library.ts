// Kutubxona qoidalari: kim boshqaradi, test qanday baholanadi, qachon yangi kitob olish mumkin.
import type { Request } from "express";
import { query, queryOne, type Db } from "../../lib/db.js";
import { isUuid } from "../../lib/uuid.js";
import { fonddan } from "./fond.js";
import { getAuthUser, requireRole, schoolOf } from "../auth/session.js";

const MANAGERS = ["admin", "kutubxonachi", "director", "zam_direktor", "zavuch"];
export const requireLibrarian = requireRole(...MANAGERS);

export const BORROW_DAYS = 10;
export const QUIZ_TOTAL = 10;
export const READ_REWARD = 25;

/** Testdan o'tish: savollarning yarmidan ko'pi to'g'ri bo'lishi kerak (10 tadan 6 ta) */
export const passScore = (total: number) => Math.floor(total / 2) + 1;

export interface Reader { login: string; name: string; className: string; school: number | null; canManage: boolean }

export function readerOf(authHeader: string | undefined): Reader {
  const user = getAuthUser(authHeader)!;
  return {
    login: String(user["login"]),
    name: String(user["full_name"] ?? ""),
    className: String(user["class_name"] ?? ""),
    school: schoolOf(user),
    canManage: MANAGERS.includes(String(user["role"])),
  };
}

export const currentReader = (req: Request): Reader => readerOf(req.headers.authorization);

export interface Question { q: string; options: string[]; correct: number }

export function cleanQuestions(raw: unknown): Question[] {
  if (!Array.isArray(raw)) return [];
  const out: Question[] = [];
  for (const item of raw as Partial<Question>[]) {
    const q = String(item?.q ?? "").trim();
    if (!q || !Array.isArray(item.options) || item.options.length < 2) continue;
    const options = item.options.slice(0, 4).map((o) => String(o ?? "").trim());
    if (options.some((o) => !o)) continue;
    const correct = Number(item.correct);
    out.push({ q, options, correct: Number.isInteger(correct) && correct >= 0 && correct < options.length ? correct : 0 });
    if (out.length >= QUIZ_TOTAL) break;
  }
  return out;
}

export interface Book {
  id: string; title: string; author: string; cover_url: string; pdf_url: string; audio_url: string;
  excerpt: string; description: string; questions: unknown; maktab_id: number | null;
}

/** Kitobni o'z maktabidan yoki hammaga ochiq kitoblardan topadi; topilmasa null */
export async function findBook(id: unknown, school: number | null): Promise<Book | null> {
  if (!isUuid(id)) return null;
  return fonddan(id) ?? queryOne<Book>(
    "SELECT * FROM elib_books WHERE id = $1 AND ($2::int IS NULL OR maktab_id IS NULL OR maktab_id = $2)", [id, school]);
}

/**
 * Tugatilmagan kitob bormi? Testi bor kitob testdan o'tguncha, testi yo'q kitob topshirilguncha yangisini to'sadi.
 * Hammaga ochiq elektron kitob (maktab_id bo'sh) bunga kirmaydi: uni istalgancha o'qish mumkin.
 */
export async function hasUnfinishedBook(login: string, db: Db = query): Promise<boolean> {
  const rows = await db<{ questions: unknown; returned: boolean }>(
    `SELECT b.questions, br.returned_at IS NOT NULL AS returned
       FROM elib_borrows br JOIN elib_books b ON b.id = br.book_id
      WHERE br.student_login = $1 AND NOT br.quiz_passed AND b.maktab_id IS NOT NULL
        AND NOT EXISTS (SELECT 1 FROM elib_borrows p WHERE p.student_login = $1 AND p.book_id = br.book_id AND p.quiz_passed)`,
    [login]
  );
  return rows.some((r) => !r.returned || cleanQuestions(r.questions).length > 0);
}
