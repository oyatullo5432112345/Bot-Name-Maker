// O'quvchi yo'li: kitobni olish, topshirish, test, o'qiganlari, kitobxonlar reytingi va kutubxonachiga xabar.
import { Router, type IRouter } from "express";
import { query, queryOne, type Db } from "../../lib/db.js";
import { isoUtc } from "../../lib/iso-utc.js";
import { Refusal, replyError } from "../../lib/reply-error.js";
import { isUuid } from "../../lib/uuid.js";
import { requireAuth } from "../auth/session.js";
import { addCoins, withWallet } from "../games/coins.js";
import { nomla } from "./fond.js";
import { TUGADI } from "./oqish.routes.js";
import {
  BORROW_DAYS, READ_REWARD, cleanQuestions, currentReader, findBook, hasUnfinishedBook, passScore, type Book, type Reader,
} from "./library.js";

const router: IRouter = Router();

router.post("/elib/borrow", requireAuth, async (req, res): Promise<void> => {
  const me = currentReader(req);
  try {
    const book = await findBook(req.body?.book_id, me.school);
    if (!book) throw new Refusal(404, "Kitob topilmadi");
    if (book.maktab_id === null) throw new Refusal(400, "Bu kitob hammaga ochiq, uni olmasdan o'qiysiz");
    const borrow = await withWallet(me.login, async (db) => {
      const [passed] = await db("SELECT 1 FROM elib_borrows WHERE student_login = $1 AND book_id = $2 AND quiz_passed LIMIT 1", [me.login, book.id]);
      if (passed) throw new Refusal(400, "Bu kitobni o'qib, testdan o'tgansiz");
      if (await hasUnfinishedBook(me.login, db)) throw new Refusal(400, "Avval olingan kitobni tugating, keyin yangisini olasiz");
      const [row] = await db(
        `INSERT INTO elib_borrows (book_id, student_login, student_name, class_name, due_at, maktab_id)
         VALUES ($1, $2, $3, $4, NOW() + make_interval(days => $5), $6)
         RETURNING id, book_id, ${isoUtc("borrowed_at")} AS borrowed_at, ${isoUtc("due_at")} AS due_at`,
        [book.id, me.login, me.name, me.className, BORROW_DAYS, me.school ?? 3]
      );
      return row;
    });
    res.json({ ok: true, borrow });
  } catch (err) { replyError(res, err); }
});

router.post("/elib/return", requireAuth, async (req, res): Promise<void> => {
  const id = req.body?.borrow_id;
  try {
    const borrow = isUuid(id) && await queryOne(
      "UPDATE elib_borrows SET returned_at = COALESCE(returned_at, NOW()) WHERE id = $1 AND student_login = $2 RETURNING id",
      [id, currentReader(req).login]);
    if (!borrow) throw new Refusal(404, "Topilmadi");
    res.json({ ok: true });
  } catch (err) { replyError(res, err); }
});

// Savollar to'g'ri javobsiz yuboriladi
router.get("/elib/quiz/:book_id", requireAuth, async (req, res): Promise<void> => {
  try {
    const book = await findBook(req.params["book_id"], currentReader(req).school);
    if (!book) throw new Refusal(404, "Kitob topilmadi");
    const questions = cleanQuestions(book.questions);
    res.json({
      title: book.title,
      questions: questions.map((q, i) => ({ i, q: q.q, options: q.options })),
      pass: passScore(questions.length),
    });
  } catch (err) { replyError(res, err); }
});

/** Hammaga ochiq kitob olinmaydi: test uchun kitob o'qilgan bo'lishi kerak, natija yoziladigan qator shu yerda ochiladi */
async function ochiqKitobTesti(db: Db, me: Reader, book: Book): Promise<void> {
  const [o] = await db<{ foiz: number }>("SELECT cardinality(oqilgan)::float8 / sahifalar AS foiz FROM elib_oqish WHERE login = $1 AND kitob_id = $2", [me.login, book.id]);
  if ((o?.foiz ?? 0) < TUGADI) throw new Refusal(400, "Avval kitobni oxirigacha o'qing, keyin test ochiladi");
  await db(
    `INSERT INTO elib_borrows (book_id, student_login, student_name, class_name, due_at, returned_at, maktab_id)
     SELECT $1, $2, $3, $4, NOW(), NOW(), $5 WHERE NOT EXISTS (SELECT 1 FROM elib_borrows WHERE book_id = $1 AND student_login = $2)`,
    [book.id, me.login, me.name, me.className, me.school ?? 3]);
}

router.post("/elib/quiz", requireAuth, async (req, res): Promise<void> => {
  const me = currentReader(req);
  const answers = Array.isArray(req.body?.answers) ? (req.body.answers as unknown[]).map(Number) : [];
  try {
    const book = await findBook(req.body?.book_id, me.school);
    if (!book) throw new Refusal(404, "Kitob topilmadi");
    const questions = cleanQuestions(book.questions);
    if (questions.length === 0) throw new Refusal(400, "Bu kitobda test yo'q");
    const score = questions.filter((q, i) => answers[i] === q.correct).length;
    const passed = score >= passScore(questions.length);

    const reward = await withWallet(me.login, async (db) => {
      if (book.maktab_id === null) await ochiqKitobTesti(db, me, book);
      const [borrow] = await db<{ id: string; quiz_passed: boolean }>(
        `SELECT id, quiz_passed FROM elib_borrows WHERE student_login = $1 AND book_id = $2
          ORDER BY quiz_passed DESC, borrowed_at DESC LIMIT 1`, [me.login, book.id]);
      if (!borrow) throw new Refusal(400, "Avval kitobni oling");
      if (borrow.quiz_passed) return 0; // natija va mukofot bir marta yoziladi
      await db("UPDATE elib_borrows SET quiz_score = $1, quiz_passed = $2 WHERE id = $3", [score, passed, borrow.id]);
      if (!passed) return 0;
      await addCoins(db, me.login, READ_REWARD, `Kutubxona: "${book.title}" kitobini o'qib testdan o'tdi`, "elib", me.school);
      return READ_REWARD;
    });
    res.json({ ok: true, score, total: questions.length, pass: passScore(questions.length), passed, reward });
  } catch (err) { replyError(res, err); }
});

router.get("/elib/leaderboard", requireAuth, async (req, res): Promise<void> => {
  const me = currentReader(req);
  try {
    const rows = await query<{ login: string; name: string; class_name: string; books: number }>(
      `SELECT student_login AS login, MAX(student_name) AS name, MAX(class_name) AS class_name, COUNT(DISTINCT book_id)::int AS books
         FROM elib_borrows WHERE quiz_passed AND ($1::int IS NULL OR maktab_id = $1)
        GROUP BY student_login ORDER BY books DESC, name LIMIT 50`, [me.school]);
    res.json(rows.map((r, i) => ({ rank: i + 1, ...r, me: r.login === me.login })));
  } catch (err) { replyError(res, err); }
});

router.get("/elib/my-history", requireAuth, async (req, res): Promise<void> => {
  try {
    res.json(nomla(await query<{ book_id: string; title: string | null; author: string | null; question_count: number | null }>(
      `SELECT br.id, br.book_id, ${isoUtc("br.borrowed_at")} AS borrowed_at, ${isoUtc("br.due_at")} AS due_at, ${isoUtc("br.returned_at")} AS returned_at,
              br.quiz_passed, br.quiz_score, jsonb_array_length(b.questions) AS question_count, b.title, b.author, b.cover_url
         FROM elib_borrows br LEFT JOIN elib_books b ON b.id = br.book_id
        WHERE br.student_login = $1 ORDER BY br.borrowed_at DESC`, [currentReader(req).login])));
  } catch (err) { replyError(res, err); }
});

router.post("/elib/message", requireAuth, async (req, res): Promise<void> => {
  const me = currentReader(req);
  const body = String(req.body?.body ?? "").trim().slice(0, 1000);
  if (body.length < 2) { res.status(400).json({ error: "Xabar juda qisqa" }); return; }
  try {
    await query("INSERT INTO elib_messages (from_login, from_name, class_name, body, maktab_id) VALUES ($1, $2, $3, $4, $5)",
      [me.login, me.name, me.className, body, me.school ?? 3]);
    res.json({ ok: true });
  } catch (err) { replyError(res, err); }
});

export default router;
