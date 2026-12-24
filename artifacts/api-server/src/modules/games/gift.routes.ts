// Yangi yil sovg'asi: faqat 31-dekabr kuni har o'quvchi 3 ta qutidan bittasini ochadi. Natijasi 10-yanvargacha ko'rinib turadi.
//   Qutida 30, 50 yoki 100 tanga, hammaga "qor" ramkasi va yil yakuni.
import { randomInt } from "node:crypto";
import { Router, type IRouter } from "express";
import { query } from "../../lib/db.js";
import { Refusal, replyError } from "../../lib/reply-error.js";
import { requireRole } from "../auth/session.js";
import { addCoins, withWallet } from "./coins.js";
import { tashkentDate } from "./rewards.js";
import { NEW_YEAR_SOURCE } from "./shop.js";
import { currentUser } from "./team-games.js";

const router: IRouter = Router();
const requireStudent = requireRole("student");

/** past — o'tgan 31-dekabr: 10-yanvargacha ochilgan sovg'ani ko'rsatish uchun */
function season(past = false) {
  const today = tashkentDate();
  const newYear = Number(today.slice(0, 4)) + (past ? 0 : 1);
  return {
    year: newYear,
    open: today === `${newYear - 1}-12-31`,
    opens_at: `${newYear - 1}-12-31T00:00:00+05:00`,
    reason: `Yangi yil sovg'asi ${newYear}`,
  };
}

const drawCoins = () => { const n = randomInt(100); return n < 10 ? 100 : n < 40 ? 50 : 30; };

async function yearRecap(login: string, year: number) {
  const [recap] = await query<{ grades: number; average: number | null; books: number; days: number; coins: number }>(
    `SELECT (SELECT COUNT(*)::int FROM grades WHERE student_login = $1 AND EXTRACT(YEAR FROM created_at) = $2) AS grades,
            (SELECT ROUND(AVG(grade), 1)::float8 FROM grades WHERE student_login = $1 AND EXTRACT(YEAR FROM created_at) = $2) AS average,
            (SELECT COUNT(DISTINCT book_id)::int FROM elib_borrows WHERE student_login = $1 AND quiz_passed AND EXTRACT(YEAR FROM borrowed_at) = $2) AS books,
            (SELECT COUNT(DISTINCT date)::int FROM attendance WHERE student_login = $1 AND status IN ('present', 'late') AND EXTRACT(YEAR FROM date) = $2) AS days,
            (SELECT COALESCE(SUM(amount), 0)::int FROM tanga_logs WHERE user_login = $1 AND source <> '${NEW_YEAR_SOURCE}' AND EXTRACT(YEAR FROM created_at) = $2) AS coins`,
    [login, year]);
  return recap;
}

router.get("/tanga/gift", requireStudent, async (req, res): Promise<void> => {
  const { login } = currentUser(req);
  try {
    const opened = async (reason: string) => (await query<{ amount: number }>(
      "SELECT amount FROM tanga_logs WHERE user_login = $1 AND source = $2 AND reason = $3 LIMIT 1", [login, NEW_YEAR_SOURCE, reason]))[0];
    let s = season();
    let gift = await opened(s.reason);
    if (tashkentDate().slice(5) <= "01-10") {
      const last = await opened(season(true).reason);
      if (last) { s = season(true); gift = last; }
    }
    res.json({
      year: s.year, open: s.open, opens_at: s.opens_at, amount: gift?.amount ?? null,
      recap: s.open || gift ? await yearRecap(login, s.year - 1) : null,
    });
  } catch (err) { replyError(res, err); }
});

router.post("/tanga/gift/open", requireStudent, async (req, res): Promise<void> => {
  const { login, school } = currentUser(req);
  const s = season();
  try {
    if (!s.open) throw new Refusal(400, "Sovg'a 31-dekabrda ochiladi");
    const amount = await withWallet(login, async (db) => {
      const taken = await db("SELECT 1 FROM tanga_logs WHERE user_login = $1 AND source = $2 AND reason = $3", [login, NEW_YEAR_SOURCE, s.reason]);
      if (taken.length) throw new Refusal(409, "Sovg'angizni allaqachon ochgansiz");
      const coins = drawCoins();
      await addCoins(db, login, coins, s.reason, NEW_YEAR_SOURCE, school);
      return coins;
    });
    res.json({ ok: true, amount });
  } catch (err) { replyError(res, err); }
});

export default router;
