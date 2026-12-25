// Kutubxona qoidalari: kim boshqaradi, test qanday baholanadi, qachon yangi kitob olish mumkin.
import type { Request } from "express";
import { query, queryOne, type Db } from "../../lib/db.js";
import { Refusal } from "../../lib/reply-error.js";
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

/** Qog'oz kitob qaysi maktabniki: xodimda doim o'z maktabi, bosh admin so'rovda tanlaydi */
export async function kitobMaktabi(req: Request): Promise<number> {
  const { school } = currentReader(req);
  if (school !== null) return school;
  const id = Number(req.body?.maktab_id);
  if (!Number.isInteger(id) || !(await queryOne("SELECT 1 FROM maktablar WHERE id = $1 AND deleted_at IS NULL", [id]))) throw new Refusal(400, "Avval maktabni tanlang");
  return id;
}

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
  excerpt: string; description: string; questions: unknown; maktab_id: number | null; janr: string;
}

/** Elektron nusxasi bormi: bunday kitob olinmaydi, hamma maktabda darhol o'qiladi */
const FAYLI = "(b.pdf_url <> '' OR b.audio_url <> '' OR EXISTS (SELECT 1 FROM elib_files f WHERE f.book_id = b.id))";

/** Yuklangan muqova bazada base64 bo'lib turadi: ro'yxatga rasmning o'zi emas, manzili beriladi */
export const MUQOVA = "CASE WHEN b.cover_url LIKE 'data:%' THEN '/api/elib/muqova/' || b.id || '?v=' || LEFT(md5(b.cover_url), 8) ELSE b.cover_url END AS cover_url";

export async function findBook(id: unknown): Promise<(Book & { elektron: boolean }) | null> {
  if (!isUuid(id)) return null;
  const fond = fonddan(id);
  return fond ? { ...fond, elektron: true } : queryOne<Book & { elektron: boolean }>(`SELECT b.*, ${FAYLI} AS elektron FROM elib_books b WHERE id = $1`, [id]);
}

/** Qo'lidagi qog'oz kitob tugamaganmi: topshirilguncha, testi bo'lsa undan o'tguncha ham yangisi berilmaydi */
export async function tugatilmagan(login: string, db: Db = query): Promise<"qolida" | "testi" | null> {
  const rows = await db<{ book_id: string; questions: unknown; returned: boolean }>(
    `SELECT br.book_id, b.questions, br.returned_at IS NOT NULL AS returned
       FROM elib_borrows br LEFT JOIN elib_books b ON b.id = br.book_id
      WHERE br.student_login = $1 AND br.nusxa_maktab IS NOT NULL
        AND (br.returned_at IS NULL OR NOT EXISTS (SELECT 1 FROM elib_borrows p WHERE p.student_login = $1 AND p.book_id = br.book_id AND p.quiz_passed))`,
    [login]
  );
  if (rows.some((r) => !r.returned)) return "qolida";
  return rows.some((r) => cleanQuestions(fonddan(r.book_id)?.questions ?? r.questions).length > 0) ? "testi" : null;
}

export const TUGATING = { qolida: "Avval qo'lingizdagi kitobni kutubxonaga qaytaring", testi: "Avval oldingi kitobning testidan o'ting" };
