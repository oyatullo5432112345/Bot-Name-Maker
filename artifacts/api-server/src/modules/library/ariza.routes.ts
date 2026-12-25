// Qog'oz kitob yo'li: o'quvchi ariza beradi, kutubxonaga keladi, kutubxonachi kitobni qo'liga berganda tasdiqlaydi, qaytganda ham o'zi belgilaydi.
import { InlineKeyboard } from "grammy";
import { Router, type IRouter } from "express";
import { z } from "zod";
import { inTransaction, query, queryOne, type Db } from "../../lib/db.js";
import { isoUtc } from "../../lib/iso-utc.js";
import { logger } from "../../lib/logger.js";
import { Refusal, replyError } from "../../lib/reply-error.js";
import { siteUrl } from "../../lib/site-url.js";
import { esc, isRealTelegramId, sendToChat } from "../../lib/tg-shared.js";
import { oquvchiTili, tilda } from "../../lib/til.js";
import { isUuid } from "../../lib/uuid.js";
import { requireAuth } from "../auth/session.js";
import { mgmtRecipients, schoolName } from "../faceid/recipients.js";
import { withWallet } from "../games/coins.js";
import { nomla } from "./fond.js";
import { BORROW_DAYS, MUQOVA, TUGATING, currentReader, findBook, requireLibrarian, tugatilmagan } from "./library.js";
import { ARIZA_KUNI, KUTADI, boshNusxa, kitobQosh, nusxaYoz } from "./nusxa.js";

const router: IRouter = Router();

interface Ariza { id: string; book_id: string; maktab_id: number; student_login: string; student_name: string; class_name: string; oquvchi_maktabi: number | null; holat: string }

/** Muddati o'tgan ariza o'z o'rnini bo'shatadi */
const eskirgan = (db: Db, login: string) =>
  db(`UPDATE elib_arizalar a SET holat = 'eskirdi', qaror_vaqti = NOW() WHERE a.student_login = $1 AND a.holat = 'kutilmoqda' AND NOT (${KUTADI})`, [login]);

async function kutubxonachiga(maktab: number, matn: string): Promise<void> {
  const rows = await query<{ telegram_id: number }>("SELECT telegram_id FROM staff WHERE role = 'kutubxonachi' AND maktab_id = $1 AND telegram_id IS NOT NULL", [maktab]);
  const kimga = rows.map((r) => r.telegram_id).filter(isRealTelegramId);
  const sayt = siteUrl();
  const extra = sayt.startsWith("https://") ? { reply_markup: new InlineKeyboard().webApp("📚 Arizalarni ochish", `${sayt}/kutubxona?bolim=arizalar`) } : {};
  for (const k of new Set(kimga.length ? kimga : await mgmtRecipients(maktab))) await sendToChat(k, matn, extra);
}

async function oquvchiga(login: string, uz: string, ru: string): Promise<void> {
  const u = await queryOne<{ telegram_id: number | null }>("SELECT telegram_id FROM users WHERE login = $1 UNION ALL SELECT telegram_id FROM staff WHERE login = $1 LIMIT 1", [login]);
  if (u && isRealTelegramId(u.telegram_id)) await sendToChat(Number(u.telegram_id), tilda(await oquvchiTili(login))(uz, ru));
}
const fonda = (ish: Promise<unknown>) => void ish.catch((err) => logger.warn({ err }, "Kutubxona xabari ketmadi"));
const kuni = (iso: string) => iso.slice(0, 10).split("-").reverse().join(".");

router.post("/elib/ariza", requireAuth, async (req, res): Promise<void> => {
  const me = currentReader(req);
  const maktab = Number(req.body?.maktab_id);
  try {
    const book = await findBook(req.body?.book_id);
    if (!book || !Number.isInteger(maktab)) throw new Refusal(404, "Kitob topilmadi");
    await withWallet(me.login, async (db) => {
      await eskirgan(db, me.login);
      if ((await db("SELECT 1 FROM elib_arizalar WHERE student_login = $1 AND holat = 'kutilmoqda'", [me.login])).length) {
        throw new Refusal(400, "Bitta arizangiz bor. Avval o'sha kitobni oling yoki arizani bekor qiling");
      }
      const tosiq = await tugatilmagan(me.login, db);
      if (tosiq) throw new Refusal(400, TUGATING[tosiq]);
      if (await boshNusxa(db, book.id, maktab) < 1) throw new Refusal(400, "Bu kitobning hamma nusxasi band. Qaytishini kuting yoki boshqa kitob tanlang");
      await db("INSERT INTO elib_arizalar (book_id, maktab_id, student_login, student_name, class_name, oquvchi_maktabi) VALUES ($1, $2, $3, $4, $5, $6)",
        [book.id, maktab, me.login, me.name, me.className, me.school]);
    });
    fonda((async () => {
      const boshqa = me.school !== null && me.school !== maktab ? `, ${await schoolName(me.school)}` : "";
      await kutubxonachiga(maktab, `📚 <b>Kitobga ariza</b>\n\n👤 ${esc(me.name)}${me.className ? `, ${esc(me.className)}` : ""}${esc(boshqa)}\n📖 ${esc(book.title)}\n\nO'quvchi kelganda kitobni qo'liga berib, saytda "Berdim"ni bosing.`);
    })());
    res.status(201).json({ ok: true, kun: ARIZA_KUNI });
  } catch (err) { replyError(res, err); }
});

router.post("/elib/ariza/bekor", requireAuth, async (req, res): Promise<void> => {
  try {
    const r = await query("UPDATE elib_arizalar SET holat = 'bekor', qaror_vaqti = NOW() WHERE student_login = $1 AND holat = 'kutilmoqda' RETURNING id", [currentReader(req).login]);
    if (!r.length) throw new Refusal(404, "Ariza topilmadi");
    res.json({ ok: true });
  } catch (err) { replyError(res, err); }
});

// Kutubxonachi ish stoli: kutayotgan arizalar va o'quvchilar qo'lidagi kitoblar
router.get("/elib/arizalar", requireLibrarian, async (req, res): Promise<void> => {
  const { school } = currentReader(req);
  const KITOB = `b.title, b.author, ${MUQOVA}, NULL::int AS question_count`;
  type Q = { book_id: string; title: string | null; author: string | null; question_count: number | null; cover_url: string | null };
  try {
    const [arizalar, qolda] = await Promise.all([
      query<Q>(
        `SELECT a.id, a.book_id, a.student_name, a.class_name, ${isoUtc("a.yuborildi")} AS vaqt, m.nom AS maktab, CASE WHEN a.oquvchi_maktabi <> a.maktab_id THEN o.nom END AS oquvchi_maktabi, ${KITOB}
           FROM elib_arizalar a LEFT JOIN elib_books b ON b.id = a.book_id LEFT JOIN maktablar m ON m.id = a.maktab_id LEFT JOIN maktablar o ON o.id = a.oquvchi_maktabi
          WHERE ${KUTADI} AND ($1::int IS NULL OR a.maktab_id = $1) ORDER BY a.yuborildi LIMIT 300`, [school]),
      query<Q>(
        `SELECT br.id, br.book_id, br.student_name, br.class_name, ${isoUtc("br.due_at")} AS vaqt, m.nom AS maktab, CASE WHEN br.maktab_id <> br.nusxa_maktab THEN o.nom END AS oquvchi_maktabi, ${KITOB}
           FROM elib_borrows br LEFT JOIN elib_books b ON b.id = br.book_id LEFT JOIN maktablar m ON m.id = br.nusxa_maktab LEFT JOIN maktablar o ON o.id = br.maktab_id
          WHERE br.nusxa_maktab IS NOT NULL AND br.returned_at IS NULL AND ($1::int IS NULL OR br.nusxa_maktab = $1) ORDER BY br.due_at LIMIT 500`, [school]),
    ]);
    res.setHeader("Cache-Control", "no-store");
    res.json({ arizalar: nomla(arizalar), qolda: nomla(qolda) });
  } catch (err) { replyError(res, err); }
});

/** Kitob o'quvchi qo'liga o'tdi: shu paytdan muddat hisoblanadi */
async function berish(db: Db, a: Omit<Ariza, "id" | "holat">, arizaId: string): Promise<string> {
  const tosiq = await tugatilmagan(a.student_login, db);
  if (tosiq) throw new Refusal(400, tosiq === "qolida" ? "O'quvchida qaytarilmagan kitob bor. Avval uni qabul qiling" : "O'quvchi oldingi kitob testidan hali o'tmagan");
  if (await boshNusxa(db, a.book_id, a.maktab_id, arizaId) < 1) throw new Refusal(400, "Bu kitobning bo'sh nusxasi yo'q");
  const [r] = await db<{ due_at: string }>(
    `INSERT INTO elib_borrows (book_id, student_login, student_name, class_name, due_at, maktab_id, nusxa_maktab)
     VALUES ($1, $2, $3, $4, NOW() + make_interval(days => $5), $6, $7) RETURNING ${isoUtc("due_at")} AS due_at`,
    [a.book_id, a.student_login, a.student_name, a.class_name, BORROW_DAYS, a.oquvchi_maktabi ?? a.maktab_id, a.maktab_id]);
  return r!.due_at;
}
const berildiXabari = (login: string, nom: string, muddat: string) => oquvchiga(login,
  `📖 <b>${esc(nom)}</b> sizga berildi.\nQaytarish kuni: <b>${kuni(muddat)}</b>. Yaxshi o'qishlar!`,
  `📖 Вам выдана книга <b>${esc(nom)}</b>.\nВернуть до: <b>${kuni(muddat)}</b>. Приятного чтения!`);

const Javob = z.object({ holat: z.enum(["berildi", "rad"]), izoh: z.string().trim().max(300).default("") });
router.post("/elib/ariza/:id/javob", requireLibrarian, async (req, res): Promise<void> => {
  const parsed = Javob.safeParse(req.body), id = req.params["id"], me = currentReader(req);
  if (!parsed.success || !isUuid(id)) { res.status(400).json({ error: "Noto'g'ri so'rov" }); return; }
  const { holat, izoh } = parsed.data;
  try {
    const kim = await queryOne<{ student_login: string }>("SELECT student_login FROM elib_arizalar WHERE id = $1 AND ($2::int IS NULL OR maktab_id = $2)", [id, me.school]);
    if (!kim) throw new Refusal(404, "Ariza topilmadi");
    const { a, muddat } = await withWallet(kim.student_login, async (db) => {
      const [a] = await db<Ariza>("SELECT * FROM elib_arizalar WHERE id = $1 FOR UPDATE", [id]);
      if (a!.holat !== "kutilmoqda") throw new Refusal(409, "Bu ariza yopilgan. Ro'yxatni yangilang");
      const muddat = holat === "berildi" ? await berish(db, a!, id) : "";
      await db("UPDATE elib_arizalar SET holat = $2, izoh = $3, qaror_kim = $4, qaror_vaqti = NOW() WHERE id = $1", [id, holat, izoh, me.name || me.login]);
      return { a: a!, muddat };
    });
    fonda((async () => {
      const nom = (await findBook(a.book_id))?.title ?? "";
      if (muddat) await berildiXabari(a.student_login, nom, muddat);
      else await oquvchiga(a.student_login, `📚 <b>${esc(nom)}</b> kitobiga arizangiz rad etildi.${izoh ? `\nSababi: ${esc(izoh)}` : ""}`, `📚 Ваша заявка на книгу <b>${esc(nom)}</b> отклонена.${izoh ? `\nПричина: ${esc(izoh)}` : ""}`);
    })());
    res.json({ ok: true });
  } catch (err) { replyError(res, err); }
});

// Arizasiz kelgan o'quvchi: kutubxonachi ismini topib, kitobni o'zi beradi
router.get("/elib/oquvchilar", requireLibrarian, async (req, res): Promise<void> => {
  const q = String(req.query["q"] ?? "").trim().slice(0, 60);
  if (q.length < 2) { res.json([]); return; }
  try {
    res.json(await query(
      `SELECT login, full_name AS name, COALESCE(class_name, '') AS class_name FROM users
        WHERE ($1::int IS NULL OR maktab_id = $1) AND full_name ILIKE '%' || $2 || '%' ORDER BY full_name LIMIT 12`,
      [currentReader(req).school, q.replace(/[\\%_]/g, "\\$&")]));
  } catch (err) { replyError(res, err); }
});

router.post("/elib/berish", requireLibrarian, async (req, res): Promise<void> => {
  const { school } = currentReader(req);
  try {
    const book = await findBook(req.body?.book_id);
    if (!book) throw new Refusal(404, "Kitob topilmadi");
    if (school === null) throw new Refusal(400, "Avval maktabni tanlang");
    const u = await queryOne<{ login: string; full_name: string; class_name: string | null }>(
      "SELECT login, full_name, class_name FROM users WHERE login = $1 AND maktab_id = $2", [String(req.body?.login ?? ""), school]);
    if (!u) throw new Refusal(404, "O'quvchi topilmadi");
    const muddat = await withWallet(u.login, async (db) => {
      // Shu kitobga arizasi bo'lsa, u ham yopiladi
      const [a] = await db<{ id: string }>("UPDATE elib_arizalar SET holat = 'berildi', qaror_vaqti = NOW(), qaror_kim = $4 WHERE student_login = $1 AND book_id = $2 AND maktab_id = $3 AND holat = 'kutilmoqda' RETURNING id",
        [u.login, book.id, school, currentReader(req).name]);
      return berish(db, { book_id: book.id, maktab_id: school, student_login: u.login, student_name: u.full_name, class_name: u.class_name ?? "", oquvchi_maktabi: school }, a?.id ?? "");
    });
    fonda(berildiXabari(u.login, book.title, muddat));
    res.json({ ok: true, due_at: muddat });
  } catch (err) { replyError(res, err); }
});

// Kitob qaytdi yoki muddati uzaytirildi: faqat kitobni bergan maktab belgilaydi
router.post("/elib/qolda/:id", requireLibrarian, async (req, res): Promise<void> => {
  const id = req.params["id"], amal = req.body?.amal, { school } = currentReader(req);
  if (!isUuid(id) || (amal !== "qaytdi" && amal !== "uzaytir")) { res.status(400).json({ error: "Noto'g'ri so'rov" }); return; }
  try {
    const r = await queryOne<{ book_id: string; student_login: string; due_at: string }>(
      `UPDATE elib_borrows SET ${amal === "qaytdi" ? "returned_at = NOW()" : "due_at = GREATEST(due_at, NOW()) + make_interval(days => $3)"}
        WHERE id = $1 AND nusxa_maktab IS NOT NULL AND ($2::int IS NULL OR nusxa_maktab = $2) AND returned_at IS NULL
        RETURNING book_id, student_login, ${isoUtc("due_at")} AS due_at`, amal === "qaytdi" ? [id, school] : [id, school, BORROW_DAYS]);
    if (!r) throw new Refusal(404, "Bu kitob allaqachon qaytarilgan");
    fonda((async () => {
      const nom = esc((await findBook(r.book_id))?.title ?? "");
      await (amal === "qaytdi" ? oquvchiga(r.student_login, `✅ <b>${nom}</b> kutubxonaga qaytarildi. Rahmat!`, `✅ Книга <b>${nom}</b> возвращена в библиотеку. Спасибо!`)
        : oquvchiga(r.student_login, `🗓 <b>${nom}</b> muddati uzaytirildi: <b>${kuni(r.due_at)}</b>gacha.`, `🗓 Срок книги <b>${nom}</b> продлён до <b>${kuni(r.due_at)}</b>.`));
    })());
    res.json({ ok: true, due_at: r.due_at });
  } catch (err) { replyError(res, err); }
});

const son = z.number().int().min(0).max(5000);
// "Bizda ham bor": katalogdagi kitobga o'z maktabidagi nusxalar sonini yozish (0 — bizda yo'q)
router.put("/elib/nusxa/:id", requireLibrarian, async (req, res): Promise<void> => {
  const soni = son.safeParse(req.body?.soni), { school } = currentReader(req);
  if (!soni.success) { res.status(400).json({ error: "Nusxalar soni 0 dan 5000 gacha bo'lsin" }); return; }
  try {
    const book = await findBook(req.params["id"]);
    if (!book) throw new Refusal(404, "Kitob topilmadi");
    if (school === null) throw new Refusal(400, "Avval maktabni tanlang");
    await inTransaction(async (db) => {
      const [n] = await db<{ soni: number }>("SELECT soni FROM elib_nusxalar WHERE book_id = $1 AND maktab_id = $2", [book.id, school]);
      const band = (n?.soni ?? 0) - await boshNusxa(db, book.id, school);
      if (n && soni.data < band) throw new Refusal(400, `${band} ta nusxa o'quvchilarda yoki arizada. Son bundan kam bo'lmaydi`);
      await nusxaYoz(db, book.id, school, soni.data);
    });
    res.json({ ok: true });
  } catch (err) { replyError(res, err); }
});

const Royxat = z.object({ kitoblar: z.array(z.object({ title: z.string().trim().min(1).max(300), author: z.string().trim().max(300).default(""), soni: son.min(1).default(1) })).min(1).max(500) });
// Ko'p kitobni birdaniga: Exceldan ko'chirilgan ro'yxat. Qayta yuborilsa, takror kitob paydo bo'lmaydi
router.post("/elib/royxat", requireLibrarian, async (req, res): Promise<void> => {
  const parsed = Royxat.safeParse(req.body), me = currentReader(req);
  if (!parsed.success) { res.status(400).json({ error: "Ro'yxat noto'g'ri. Har qatorda kitob nomi bo'lsin, bir martada 500 tagacha" }); return; }
  try {
    if (me.school === null) throw new Refusal(400, "Avval maktabni tanlang");
    const natija = await inTransaction(async (db) => {
      const jami = new Map<string, number>();
      let yangi = 0;
      for (const k of parsed.data.kitoblar) {
        const { id, bor } = await kitobQosh(db, k, me.login, me.school);
        if (!bor) yangi++;
        jami.set(id, (jami.get(id) ?? 0) + k.soni);
      }
      for (const [id, soni] of jami) await nusxaYoz(db, id, me.school!, soni);
      return { jami: jami.size, yangi };
    });
    res.status(201).json(natija);
  } catch (err) { replyError(res, err); }
});

export default router;
