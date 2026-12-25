// Kitoblar: ro'yxat, qo'shish, o'chirish, PDF va audio fayllar.
//   Fayl elib_files jadvalida base64 ko'rinishda turadi, ro'yxatda yuborilmaydi.
import { Router, type IRouter } from "express";
import { z } from "zod";
import { inTransaction, query, queryOne } from "../../lib/db.js";
import { isoUtc } from "../../lib/iso-utc.js";
import { Refusal, replyError } from "../../lib/reply-error.js";
import { getAuthUser, requireAuth } from "../auth/session.js";
import { FOND, fonddan, type FondBook } from "./fond.js";
import {
  BORROW_DAYS, QUIZ_TOTAL, cleanQuestions, currentReader, findBook, hasUnfinishedBook, passScore, readerOf,
  requireLibrarian, type Book,
} from "./library.js";

const router: IRouter = Router();

const link = z.string().trim().max(2000).refine((v) => !v || /^https?:\/\//i.test(v)).optional().default("");
const FILE_MAX = 28_000_000; // 20 MB fayl base64 ko'rinishda
const file = z.object({ mime: z.string().max(120), b64: z.string().min(1).max(FILE_MAX) }).optional();

const NewBook = z.object({
  title: z.string().trim().min(1).max(300),
  author: z.string().max(2000).optional().default(""),
  cover_url: z.string().max(3_000_000).optional().default(""), // havola yoki yuklangan rasm (data-URL)
  pdf_url: link,
  audio_url: link,
  pdf_data: file,
  audio_data: file,
  excerpt: z.string().max(8000).optional().default(""),
  description: z.string().max(4000).optional().default(""),
  questions: z.array(z.unknown()).optional().default([]),
});

const FIELD_ERRORS: Record<string, string> = {
  title: "Kitob nomini yozing",
  cover_url: "Muqova rasmi juda katta",
  pdf_url: "PDF havolasi https:// bilan boshlanishi kerak",
  audio_url: "Audio havolasi https:// bilan boshlanishi kerak",
  pdf_data: "PDF fayl juda katta (eng ko'pi 20 MB)",
  audio_data: "Audio fayl juda katta (eng ko'pi 20 MB)",
};

interface MyBorrow {
  id: string; book_id: string; borrowed_at: string; due_at: string; returned_at: string | null;
  quiz_passed: boolean; quiz_score: number;
}

interface Oqish { sahifa: number; sahifalar: number; oqilgan: number; xatchoplar: number[]; tugatdi: boolean }

router.get("/elib/books", requireAuth, async (req, res): Promise<void> => {
  const { login, school, canManage } = currentReader(req);
  try {
    const [baza, borrows, files, locked, oqish] = await Promise.all([
      query<Book>("SELECT * FROM elib_books WHERE $1::int IS NULL OR maktab_id IS NULL OR maktab_id = $1 ORDER BY created_at DESC", [school]),
      // Har kitobning bitta holati: testdan o'tgani, bo'lmasa eng so'nggi olingani
      query<MyBorrow>(
        `SELECT DISTINCT ON (book_id) id, book_id, ${isoUtc("borrowed_at")} AS borrowed_at, ${isoUtc("due_at")} AS due_at,
                ${isoUtc("returned_at")} AS returned_at, quiz_passed, quiz_score
           FROM elib_borrows b WHERE student_login = $1
          ORDER BY book_id, quiz_passed DESC, b.borrowed_at DESC`, [login]),
      query<{ book_id: string; kind: string }>("SELECT book_id, kind FROM elib_files"),
      hasUnfinishedBook(login),
      query<Oqish & { kitob_id: string }>(
        "SELECT kitob_id, sahifa, sahifalar, cardinality(oqilgan) AS oqilgan, xatchoplar, belgilar, soniya, tugatdi IS NOT NULL AS tugatdi FROM elib_oqish WHERE login = $1", [login]),
    ]);
    const mine = new Map(borrows.map(({ book_id, ...borrow }) => [book_id, borrow]));
    const joyi = new Map(oqish.map(({ kitob_id, ...o }) => [kitob_id, o]));
    const books: (Book & Partial<FondBook>)[] = [...baza, ...FOND];
    const uploaded = new Set(files.map((f) => `${f.book_id}:${f.kind}`));
    res.setHeader("Cache-Control", "no-store");
    res.json({
      books: books.map((b) => {
        const questionCount = cleanQuestions(b.questions).length;
        return {
          id: b.id, title: b.title, author: b.author, cover_url: b.cover_url, pdf_url: b.pdf_url, audio_url: b.audio_url,
          pdf_uploaded: uploaded.has(`${b.id}:pdf`), audio_uploaded: uploaded.has(`${b.id}:audio`),
          excerpt: b.excerpt, description: b.description,
          question_count: questionCount, pass_score: passScore(questionCount),
          my_borrow: mine.get(b.id) ?? null,
          // Hammaga ochiq kitob olinmasdan, darhol o'qiladi
          ochiq: b.maktab_id === null, fond: !!fonddan(b.id), oqish: joyi.get(b.id) ?? null,
          sahifa: b.sahifa ?? null, janr: b.janr ?? "", sinf: b.sinf ?? "", manba: b.manba ?? "", litsenziya: b.litsenziya ?? "",
        };
      }),
      locked, borrow_days: BORROW_DAYS, quiz_total: QUIZ_TOTAL, can_manage: canManage, hammaga: canManage && school === null,
    });
  } catch (err) { replyError(res, err); }
});

router.post("/elib/books", requireLibrarian, async (req, res): Promise<void> => {
  const parsed = NewBook.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: FIELD_ERRORS[String(parsed.error.issues[0]?.path[0])] ?? "Noto'g'ri so'rov" });
    return;
  }
  const d = parsed.data;
  const { login, school } = currentReader(req);
  try {
    // Fayl saqlanmasa, kitob ham qo'shilmaydi
    const id = await inTransaction(async (db) => {
      const [book] = await db<{ id: string }>(
        `INSERT INTO elib_books (title, author, cover_url, pdf_url, audio_url, excerpt, description, questions, added_by, maktab_id)
         VALUES ($1, $2, $3, $4, $5, $6, $7, $8::jsonb, $9, $10) RETURNING id`,
        [d.title, d.author, d.cover_url, d.pdf_url, d.audio_url, d.excerpt, d.description,
          JSON.stringify(cleanQuestions(d.questions)), login, school] // maktab tanlamagan admin kitobni hamma maktabga qo'shadi
      );
      for (const [kind, upload] of [["pdf", d.pdf_data], ["audio", d.audio_data]] as const) {
        if (!upload) continue;
        await db("INSERT INTO elib_files (book_id, kind, mime, data, size) VALUES ($1, $2, $3, $4, $5)",
          [book!.id, kind, upload.mime, upload.b64, upload.b64.length]);
      }
      return book!.id;
    });
    res.status(201).json({ id });
  } catch (err) { replyError(res, err); }
});

router.delete("/elib/books/:id", requireLibrarian, async (req, res): Promise<void> => {
  try {
    const book = await findBook(req.params["id"], currentReader(req).school);
    if (!book) throw new Refusal(404, "Kitob topilmadi");
    if (fonddan(book.id)) throw new Refusal(400, "Umumiy fonddagi kitob o'chirilmaydi");
    if (book.maktab_id === null && currentReader(req).school !== null) throw new Refusal(403, "Bu kitob hamma maktab uchun, uni faqat admin o'chiradi");
    await inTransaction(async (db) => {
      await db("DELETE FROM elib_borrows WHERE book_id = $1", [book.id]);
      await db("DELETE FROM elib_oqish WHERE kitob_id = $1", [book.id]);
      await db("DELETE FROM elib_files WHERE book_id = $1", [book.id]);
      await db("DELETE FROM elib_books WHERE id = $1", [book.id]);
    });
    res.sendStatus(204);
  } catch (err) { replyError(res, err); }
});

// Brauzer yangi oynada ochganda sarlavha yuborolmaydi, shuning uchun token ?t= orqali ham qabul qilinadi
router.get("/elib/file/:bookId/:kind", async (req, res): Promise<void> => {
  const queryToken = req.query["t"];
  const auth = req.headers.authorization ?? (typeof queryToken === "string" ? `Bearer ${queryToken}` : undefined);
  if (!getAuthUser(auth)) { res.status(401).send("Avtorizatsiya talab etiladi"); return; }
  const { bookId, kind } = req.params;
  if (kind !== "pdf" && kind !== "audio") { res.status(400).send("Noto'g'ri tur"); return; }
  try {
    const book = await findBook(bookId, readerOf(auth).school);
    const row = book && await queryOne<{ mime: string; data: string }>(
      "SELECT mime, data FROM elib_files WHERE book_id = $1 AND kind = $2", [book.id, kind]);
    if (!row) { res.status(404).send("Fayl topilmadi"); return; }
    const data = Buffer.from(row.data, "base64");
    res.setHeader("Content-Type", kind === "pdf" ? "application/pdf" : /^audio\/[\w.+-]+$/.test(row.mime) ? row.mime : "audio/mpeg");
    res.setHeader("X-Content-Type-Options", "nosniff");
    res.setHeader("Content-Disposition", "inline");
    res.setHeader("Cache-Control", "private, max-age=3600");
    res.setHeader("Accept-Ranges", "bytes");
    // iPhone audioni faqat bo'laklab (Range) o'qiydi
    const ranges = req.range(data.length);
    if (ranges === -1) { res.status(416).setHeader("Content-Range", `bytes */${data.length}`); res.end(); return; }
    if (Array.isArray(ranges) && ranges.type === "bytes" && ranges.length === 1) {
      const { start, end } = ranges[0]!;
      res.status(206).setHeader("Content-Range", `bytes ${start}-${end}/${data.length}`);
      res.end(data.subarray(start, end + 1));
      return;
    }
    res.end(data);
  } catch (err) { replyError(res, err); }
});

export default router;
