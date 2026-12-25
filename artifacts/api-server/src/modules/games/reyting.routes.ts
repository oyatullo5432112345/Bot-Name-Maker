// Tanga reytinglari: o'quvchilar (tuman, maktab yoki sinf ichida), maktablar va maktab sinflari.
// Hisob coins.ts dagi balans bilan bir xil: qo'lidagi = ishlagan (baho + bonus) − sarflagan. Bu yer faqat o'qiydi.
import { Router, type IRouter } from "express";
import { query, queryOne } from "../../lib/db.js";
import { Refusal, replyError } from "../../lib/reply-error.js";
import { getAuthUser, requireAuth, schoolOf } from "../auth/session.js";
import { GRADE_COINS_PER_DAY, getUnvon } from "./coins.js";
import { BOOST_DAYS, getLooks } from "./shop.js";

const router: IRouter = Router();

/** Har o'quvchining tangasi. Tanga harakati bo'lmaganlarda uchala son 0, `bor` esa false */
const HAMYON = `
  g AS (SELECT login, SUM(coins) AS c FROM (${GRADE_COINS_PER_DAY}) d GROUP BY login),
  b AS (SELECT user_login AS login, SUM(amount) AS c FROM tanga_logs GROUP BY user_login),
  s AS (SELECT user_login AS login, SUM(cost) AS c FROM shop_purchases GROUP BY user_login),
  hamyon AS (
    SELECT u.login, u.full_name, u.class_name, u.maktab_id, (g.login IS NOT NULL OR b.login IS NOT NULL) AS bor,
           (COALESCE(g.c, 0) + COALESCE(b.c, 0))::int AS ishlagan, COALESCE(s.c, 0)::int AS sarflagan,
           (COALESCE(g.c, 0) + COALESCE(b.c, 0) - COALESCE(s.c, 0))::int AS qoldi
      FROM users u LEFT JOIN g ON g.login = u.login LEFT JOIN b ON b.login = u.login LEFT JOIN s ON s.login = u.login)`;
const SONLAR = `COUNT(h.login)::int AS oquvchi, COUNT(h.login) FILTER (WHERE h.bor)::int AS qatnashdi,
  COALESCE(SUM(h.qoldi), 0)::int AS qoldi, COALESCE(SUM(h.ishlagan), 0)::int AS ishlagan, COALESCE(SUM(h.sarflagan), 0)::int AS sarflagan`;

const raqam = (v: unknown): number | null => {
  if (v === undefined) return null;
  const n = Number(v);
  if (!Number.isInteger(n) || n < 1 || n > 2_147_483_647) throw new Refusal(400, "Maktab raqami noto'g'ri");
  return n;
};

// GET /api/tanga/leaderboard?maktab=&sinf= — o'quvchilar, top 50; so'rovchining o'zi doim ko'rinadi.
//   Parametrsiz butun tuman. Bitta maktab yoki sinfni faqat shu maktabdagilar va bosh admin ko'radi.
//   Kirish ID si (login) yuborilmaydi: ro'yxatni boshqa maktablar ham ko'radi, o'z qatori `men` bilan belgilanadi
//   "Reytingda yuqorida turish" olganlar ro'yxat boshida, lekin o'rni (rank) haqiqiy
router.get("/tanga/leaderboard", requireAuth, async (req, res): Promise<void> => {
  const user = getAuthUser(req.headers.authorization)!;
  const login = user["role"] === "student" ? user["login"] as string : null;
  try {
    const maktab = raqam(req.query["maktab"]);
    const sinf = maktab !== null && typeof req.query["sinf"] === "string" ? req.query["sinf"] : null;
    const oziniki = schoolOf(user);
    if (maktab !== null && oziniki !== null && maktab !== oziniki) throw new Refusal(403, "Boshqa maktab o'quvchilari ro'yxati yopiq");
    const rows = await query<{ rank: number; login: string; name: string; class_name: string; maktab: string; total: number }>(
      `WITH ${HAMYON},
            boost AS (SELECT DISTINCT user_login AS login FROM shop_purchases
                       WHERE item_id = 'reyting_boost' AND created_at > NOW() - make_interval(days => ${BOOST_DAYS})),
            ranked AS (
              SELECT h.login, h.full_name AS name, h.class_name, m.nom AS maktab, h.qoldi AS total,
                     (ROW_NUMBER() OVER (ORDER BY h.qoldi DESC, h.full_name, h.login))::int AS rank
                FROM hamyon h JOIN maktablar m ON m.id = h.maktab_id AND m.deleted_at IS NULL
               WHERE h.bor AND ($2::int IS NULL OR h.maktab_id = $2) AND ($3::text IS NULL OR h.class_name = $3))
       SELECT rank, login, name, class_name, maktab, total FROM ranked LEFT JOIN boost USING (login)
        WHERE rank <= 50 OR login = $1 OR boost.login IS NOT NULL ORDER BY boost.login IS NULL, rank`,
      [login, maktab, sinf]
    );
    const looks = await getLooks(rows.map((r) => r.login));
    res.json(rows.map(({ login: kim, ...r }) => ({ ...r, men: kim === login, unvon: getUnvon(r.total), look: looks.get(kim) })));
  } catch (err) { replyError(res, err); }
});

// GET /api/tanga/maktablar — hamma maktab: o'quvchilarining tangasi birga
router.get("/tanga/maktablar", requireAuth, async (_req, res): Promise<void> => {
  try {
    res.json(await query(
      `WITH ${HAMYON}
       SELECT m.id, m.nom, ${SONLAR} FROM maktablar m LEFT JOIN hamyon h ON h.maktab_id = m.id
        WHERE m.deleted_at IS NULL GROUP BY m.id, m.nom ORDER BY m.id`));
  } catch (err) { replyError(res, err); }
});

// GET /api/tanga/maktablar/:id — bitta maktab ichida sinflar
router.get("/tanga/maktablar/:id", requireAuth, async (req, res): Promise<void> => {
  try {
    const id = raqam(req.params["id"])!;
    const maktab = await queryOne<{ id: number; nom: string }>("SELECT id, nom FROM maktablar WHERE id = $1 AND deleted_at IS NULL", [id]);
    if (!maktab) throw new Refusal(404, "Maktab topilmadi");
    const sinflar = await query(
      `WITH ${HAMYON}
       SELECT h.class_name AS nom, ${SONLAR} FROM hamyon h
        WHERE h.maktab_id = $1 AND COALESCE(h.class_name, '') <> '' GROUP BY h.class_name ORDER BY h.class_name`, [id]);
    res.json({ ...maktab, sinflar });
  } catch (err) { replyError(res, err); }
});

export default router;
