// Kutubxonachi va rahbariyat uchun: kim nima o'qigan, sinflar kesimi va o'quvchilar xabarlari.
//   Maktab tanlanmagan admin barcha maktablarni ko'radi.
import { Router, type IRouter } from "express";
import { query } from "../../lib/db.js";
import { isoUtc } from "../../lib/iso-utc.js";
import { replyError } from "../../lib/reply-error.js";
import { nomla } from "./fond.js";
import { currentReader, requireLibrarian } from "./library.js";

const router: IRouter = Router();

router.get("/elib/history", requireLibrarian, async (req, res): Promise<void> => {
  try {
    res.json(nomla(await query<{ book_id: string; title: string | null; author: string | null; question_count: number | null }>(
      `SELECT * FROM (
       SELECT br.book_id, NULL::int AS oqilgan, NULL::int AS sahifalar, NULL::int AS soniya, br.student_login, br.student_name, br.class_name, ${isoUtc("br.borrowed_at")} AS borrowed_at,
              ${isoUtc("br.returned_at")} AS returned_at, br.quiz_passed, br.quiz_score,
              jsonb_array_length(b.questions) AS question_count, b.title, b.author
         FROM elib_borrows br LEFT JOIN elib_books b ON b.id = br.book_id
        WHERE $1::int IS NULL OR br.maktab_id = $1
       UNION ALL -- platformada o'qiyotgan, hali olmagan yoki test topshirmaganlar
       SELECT o.kitob_id, cardinality(o.oqilgan), o.sahifalar, o.soniya, o.login, COALESCE(u.full_name, ''), COALESCE(u.class_name, ''), ${isoUtc("o.yangilandi")},
              NULL, FALSE, -1, jsonb_array_length(b.questions), b.title, b.author
         FROM elib_oqish o JOIN users u ON u.login = o.login LEFT JOIN elib_books b ON b.id = o.kitob_id
        WHERE cardinality(o.oqilgan) > 0 AND ($1::int IS NULL OR u.maktab_id = $1)
          AND NOT EXISTS (SELECT 1 FROM elib_borrows x WHERE x.book_id = o.kitob_id AND x.student_login = o.login)
       ) h ORDER BY borrowed_at DESC LIMIT 300`, [currentReader(req).school])));
  } catch (err) { replyError(res, err); }
});

interface ClassStat { maktab_id: number; class_name: string; total: number; passed: number }
interface SchoolStat {
  maktab_id: number; maktab_nom: string; book_count: number; nusxa: number; borrow_count: number; passed_count: number;
  classes: Omit<ClassStat, "maktab_id">[];
}

router.get("/elib/overview", requireLibrarian, async (req, res): Promise<void> => {
  const { school } = currentReader(req);
  try {
    const [books, classes, names] = await Promise.all([
      query<{ maktab_id: number; cnt: number; nusxa: number }>(
        "SELECT maktab_id, COUNT(*)::int AS cnt, SUM(soni)::int AS nusxa FROM elib_nusxalar WHERE soni > 0 AND ($1::int IS NULL OR maktab_id = $1) GROUP BY maktab_id", [school]),
      query<ClassStat>(
        `SELECT maktab_id, COALESCE(NULLIF(class_name, ''), '—') AS class_name, COUNT(*)::int AS total,
                COUNT(*) FILTER (WHERE quiz_passed)::int AS passed
           FROM elib_borrows br WHERE $1::int IS NULL OR maktab_id = $1 GROUP BY maktab_id, br.class_name`, [school]),
      query<{ id: number; nom: string }>("SELECT id, nom FROM maktablar"),
    ]);
    const nameById = new Map(names.map((s) => [s.id, s.nom]));
    const schools = new Map<number, SchoolStat>();
    const statOf = (id: number): SchoolStat => {
      const found = schools.get(id)
        ?? { maktab_id: id, maktab_nom: nameById.get(id) ?? `${id}-maktab`, book_count: 0, nusxa: 0, borrow_count: 0, passed_count: 0, classes: [] };
      schools.set(id, found);
      return found;
    };
    for (const b of books) Object.assign(statOf(b.maktab_id), { book_count: b.cnt, nusxa: b.nusxa });
    for (const { maktab_id, ...c } of classes) {
      const s = statOf(maktab_id);
      s.borrow_count += c.total;
      s.passed_count += c.passed;
      s.classes.push(c);
    }
    const sorted = [...schools.values()].sort((a, b) => a.maktab_nom.localeCompare(b.maktab_nom, "uz"));
    for (const s of sorted) s.classes.sort((a, b) => b.passed - a.passed || a.class_name.localeCompare(b.class_name, "uz"));
    res.json({ schools: sorted, is_admin: school === null });
  } catch (err) { replyError(res, err); }
});

router.get("/elib/messages", requireLibrarian, async (req, res): Promise<void> => {
  try {
    res.json(await query(
      `SELECT id, from_name, class_name, body, ${isoUtc("created_at")} AS created_at
         FROM elib_messages m WHERE $1::int IS NULL OR maktab_id = $1 ORDER BY m.created_at DESC LIMIT 100`, [currentReader(req).school]));
  } catch (err) { replyError(res, err); }
});

export default router;
