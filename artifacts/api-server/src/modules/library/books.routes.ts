// Kitoblar: ro'yxat, qo'shish, tahrirlash, o'chirish, muqova, PDF va audio fayllar.
//   Katalog hamma maktabga bitta. Elektron kitob darhol o'qiladi, qog'ozi qaysi maktabda nechta ekani elib_nusxalar da.
//   Fayl elib_files jadvalida base64 ko'rinishda turadi, ro'yxatda yuborilmaydi.
import { Router, type IRouter, type Request } from "express";
import { z } from "zod";
import { inTransaction, query, queryOne } from "../../lib/db.js";
import { isoUtc } from "../../lib/iso-utc.js";
import { Refusal, replyError } from "../../lib/reply-error.js";
import { isUuid } from "../../lib/uuid.js";
import { getAuthUser, requireAuth } from "../auth/session.js";
import { FOND, fonddan, type FondBook } from "./fond.js";
import {
  BORROW_DAYS, MUQOVA, QUIZ_TOTAL, cleanQuestions, currentReader, findBook, kitobMaktabi, passScore, requireLibrarian, tugatilmagan, type Book,
} from "./library.js";
import { nusxaTayyor } from "./schema.js";
import { ARIZA_KUNI, KUTADI, kitobQosh, nusxaYoz, nusxalar } from "./nusxa.js";

const router: IRouter = Router();

const link = z.string().trim().max(2000).refine((v) => !v || /^https?:\/\//i.test(v)).optional().default("");
const FILE_MAX = 28_000_000; // 20 MB fayl base64 ko'rinishda
const file = z.object({ mime: z.string().max(120), b64: z.string().min(1).max(FILE_MAX) }).optional();

/** Havola yoki yuklangan rasm (data-URL) */
const muqova = z.string().max(3_000_000).refine((v) => !v || /^(https?:\/\/|\/kitoblar\/|data:image\/(jpeg|png|webp);base64,)/i.test(v));
const soni = z.number().int().min(1).max(5000).optional();

const NewBook = z.object({
  title: z.string().trim().min(1).max(300),
  author: z.string().max(2000).optional().default(""),
  cover_url: muqova.optional().default(""),
  janr: z.string().trim().max(40).optional().default(""),
  soni, // maktabdagi qog'oz nusxalar; bo'lmasa kitob faqat elektron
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
  cover_url: "Muqova rasmi yaroqsiz yoki juda katta",
  soni: "Nusxalar soni 1 dan 5000 gacha bo'lsin",
  pdf_url: "PDF havolasi https:// bilan boshlanishi kerak",
  audio_url: "Audio havolasi https:// bilan boshlanishi kerak",
  pdf_data: "PDF fayl juda katta (eng ko'pi 20 MB)",
  audio_data: "Audio fayl juda katta (eng ko'pi 20 MB)",
};

interface MyBorrow {
  id: string; book_id: string; borrowed_at: string; due_at: string; returned_at: string | null;
  quiz_passed: boolean; quiz_score: number; nusxa_maktab: number | null;
}

interface Oqish { sahifa: number; sahifalar: number; oqilgan: number; xatchoplar: number[]; tugatdi: boolean }

router.get("/elib/books", requireAuth, async (req, res): Promise<void> => {
  const { login, school, canManage } = currentReader(req);
  try {
    await nusxaTayyor;
    const [baza, borrows, files, tosiq, oqish, bor, maktablar, [ariza]] = await Promise.all([
      query<Book>(`SELECT id, title, author, ${MUQOVA}, pdf_url, audio_url, excerpt, description, questions, janr, maktab_id FROM elib_books b ORDER BY created_at DESC`),
      // Har kitobning bitta holati: qo'lidagisi, testdan o'tgani, bo'lmasa eng so'nggi olingani
      query<MyBorrow>(
        `SELECT DISTINCT ON (book_id) id, book_id, ${isoUtc("borrowed_at")} AS borrowed_at, ${isoUtc("due_at")} AS due_at,
                ${isoUtc("returned_at")} AS returned_at, quiz_passed, quiz_score, nusxa_maktab
           FROM elib_borrows b WHERE student_login = $1
          ORDER BY book_id, (nusxa_maktab IS NOT NULL AND returned_at IS NULL) DESC, quiz_passed DESC, b.borrowed_at DESC`, [login]),
      query<{ book_id: string; kind: string }>("SELECT book_id, kind FROM elib_files"),
      tugatilmagan(login),
      query<Oqish & { kitob_id: string }>(
        "SELECT kitob_id, sahifa, sahifalar, cardinality(oqilgan) AS oqilgan, xatchoplar, belgilar, soniya, tugatdi IS NOT NULL AS tugatdi FROM elib_oqish WHERE login = $1", [login]),
      nusxalar(),
      canManage && school === null ? query("SELECT id, nom FROM maktablar WHERE deleted_at IS NULL ORDER BY id") : [],
      query(`SELECT a.id, a.book_id, a.maktab_id, COALESCE(m.nom, '') AS maktab, ${isoUtc("a.yuborildi")} AS yuborildi, ${isoUtc(`(a.yuborildi + INTERVAL '${ARIZA_KUNI} days')`)} AS tugaydi
               FROM elib_arizalar a LEFT JOIN maktablar m ON m.id = a.maktab_id WHERE a.student_login = $1 AND ${KUTADI}`, [login]),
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
          // Elektron kitob olinmasdan, darhol o'qiladi
          ochiq: !!(b.pdf_url || b.audio_url || uploaded.has(`${b.id}:pdf`) || uploaded.has(`${b.id}:audio`)), fond: !!fonddan(b.id),
          nusxalar: bor.get(b.id) ?? [], meniki: canManage && !fonddan(b.id) && (school === null || b.maktab_id === school), oqish: joyi.get(b.id) ?? null,
          sahifa: b.sahifa ?? null, janr: b.janr ?? "", sinf: b.sinf ?? "", manba: b.manba ?? "", litsenziya: b.litsenziya ?? "",
        };
      }),
      tosiq, ariza: ariza ?? null, maktab: school, maktablar, borrow_days: BORROW_DAYS, quiz_total: QUIZ_TOTAL, can_manage: canManage,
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
    const elektron = !!(d.pdf_url || d.audio_url || d.pdf_data || d.audio_data);
    if (!elektron && !d.soni) throw new Refusal(400, "Maktabda nechta borligini yozing yoki PDF, audio qo'shing");
    const maktab = d.soni ? await kitobMaktabi(req) : school;
    // Fayl saqlanmasa, kitob ham qo'shilmaydi
    const { id, bor } = await inTransaction(async (db) => {
      const kitob = await kitobQosh(db, d, login, maktab, elektron);
      for (const [kind, upload] of [["pdf", d.pdf_data], ["audio", d.audio_data]] as const) {
        if (!upload) continue;
        await db("INSERT INTO elib_files (book_id, kind, mime, data, size) VALUES ($1, $2, $3, $4, $5)",
          [kitob.id, kind, upload.mime, upload.b64, upload.b64.length]);
      }
      if (d.soni) await nusxaYoz(db, kitob.id, maktab!, d.soni);
      return kitob;
    });
    res.status(201).json({ id, bor });
  } catch (err) { replyError(res, err); }
});

const Tahrir = NewBook.pick({ title: true, author: true, description: true, janr: true }).extend({ cover_url: muqova.optional(), questions: z.array(z.unknown()).optional() });

router.patch("/elib/books/:id", requireLibrarian, async (req, res): Promise<void> => {
  const parsed = Tahrir.safeParse(req.body);
  if (!parsed.success) { res.status(400).json({ error: FIELD_ERRORS[String(parsed.error.issues[0]?.path[0])] ?? "Noto'g'ri so'rov" }); return; }
  const d = parsed.data;
  try {
    const book = await ozKitobi(req);
    await query("UPDATE elib_books SET title = $2, author = $3, description = $4, janr = $5, cover_url = COALESCE($6, cover_url), questions = COALESCE($7::jsonb, questions) WHERE id = $1",
      [book.id, d.title, d.author, d.description, d.janr, d.cover_url ?? null, d.questions ? JSON.stringify(cleanQuestions(d.questions)) : null]);
    res.json({ ok: true });
  } catch (err) { replyError(res, err); }
});

// Tahrirlash oynasi uchun test to'g'ri javoblari bilan: faqat kitobni qo'shgan maktabga
router.get("/elib/books/:id/savollar", requireLibrarian, async (req, res): Promise<void> => {
  try { res.json(cleanQuestions((await ozKitobi(req)).questions)); } catch (err) { replyError(res, err); }
});

/** Kitob kartasini uni qo'shgan maktab yoki admin o'zgartiradi */
async function ozKitobi(req: Request): Promise<Book> {
  const { school } = currentReader(req);
  const book = await findBook(req.params["id"]);
  if (!book) throw new Refusal(404, "Kitob topilmadi");
  if (fonddan(book.id)) throw new Refusal(400, "Umumiy fonddagi kitob o'zgartirilmaydi");
  if (school !== null && book.maktab_id !== school) throw new Refusal(403, "Bu kitobni boshqa maktab qo'shgan. Siz faqat o'zingizdagi nusxalar sonini o'zgartirasiz");
  return book;
}

router.delete("/elib/books/:id", requireLibrarian, async (req, res): Promise<void> => {
  try {
    const book = await ozKitobi(req);
    const [band] = await query<{ qolda: boolean; boshqada: boolean }>(
      `SELECT EXISTS (SELECT 1 FROM elib_borrows WHERE book_id = $1 AND nusxa_maktab IS NOT NULL AND returned_at IS NULL) AS qolda,
              EXISTS (SELECT 1 FROM elib_nusxalar WHERE book_id = $1 AND soni > 0 AND maktab_id IS DISTINCT FROM $2) AS boshqada`, [book.id, book.maktab_id]);
    if (band!.qolda) throw new Refusal(400, "Kitob o'quvchi qo'lida. Avval qaytarib oling");
    if (band!.boshqada) throw new Refusal(400, "Bu kitob boshqa maktabda ham bor. O'zingizdagi nusxalar sonini 0 qiling");
    await inTransaction(async (db) => {
      await db("DELETE FROM elib_borrows WHERE book_id = $1", [book.id]);
      await db("DELETE FROM elib_oqish WHERE kitob_id = $1", [book.id]);
      await db("DELETE FROM elib_arizalar WHERE book_id = $1", [book.id]);
      await db("DELETE FROM elib_nusxalar WHERE book_id = $1", [book.id]);
      await db("DELETE FROM elib_files WHERE book_id = $1", [book.id]);
      await db("DELETE FROM elib_books WHERE id = $1", [book.id]);
    });
    res.sendStatus(204);
  } catch (err) { replyError(res, err); }
});

// Muqova maxfiy emas: <img> token yubora olmaydi. Rasm o'zgarsa, manzildagi v ham o'zgaradi
router.get("/elib/muqova/:id", async (req, res): Promise<void> => {
  try {
    const id = req.params["id"];
    const r = isUuid(id) ? await queryOne<{ cover_url: string }>("SELECT cover_url FROM elib_books WHERE id = $1", [id]) : null;
    const m = /^data:(image\/(?:jpeg|png|webp));base64,(.+)$/s.exec(r?.cover_url ?? "");
    if (!m) { res.sendStatus(404); return; }
    res.setHeader("Content-Type", m[1]!);
    res.setHeader("X-Content-Type-Options", "nosniff");
    res.setHeader("Cache-Control", "public, max-age=31536000, immutable");
    res.end(Buffer.from(m[2]!, "base64"));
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
    const book = await findBook(bookId);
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
