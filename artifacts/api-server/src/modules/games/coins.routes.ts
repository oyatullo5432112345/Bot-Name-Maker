// Tanga: balans, reyting, kunlik bonus va do'kon
import { Router, type IRouter } from "express";
import { z } from "zod";
import { query } from "../../lib/db.js";
import { getAuthUser, requireAuth, requireRole, schoolOf } from "../auth/session.js";
import { GRADE_COINS_PER_DAY, UNVONLAR, addCoins, getBalance, getUnvon, spendCoins, withWallet } from "./coins.js";
import { Refusal, replyError } from "../../lib/reply-error.js";
import { currentUser } from "./team-games.js";

const router: IRouter = Router();
const requireStudent = requireRole("student");

const SHOP_ITEMS = [
  { id: "profile_frame",    name: "Maxsus profil ramkasi",          cost: 100, emoji: "🖼️" },
  { id: "profile_bg",       name: "Profil fon rangi",               cost: 80,  emoji: "🎨" },
  { id: "emoji_badge",      name: "Maxsus emoji badge",             cost: 50,  emoji: "😎" },
  { id: "reyting_boost",    name: "1 hafta reytingda yuqorida turish", cost: 200, emoji: "📈" },
];

// GET /api/tanga/my — o'quvchining balansi, unvoni va oxirgi harakatlari
router.get("/tanga/my", requireStudent, async (req, res): Promise<void> => {
  const user = getAuthUser(req.headers.authorization)!;
  const login = user["login"] as string;
  try {
    const balance = await getBalance(login);
    const olimp = await query("SELECT 1 FROM olimpiada_ishtirokchilar WHERE ism = $1 LIMIT 1", [user["full_name"] as string]);
    const hasOlimp = olimp.length > 0;
    const history = await query<{ reason: string; amount: number; source: string; created_at: string }>(
      "SELECT reason, amount, source, created_at FROM tanga_logs WHERE user_login = $1 ORDER BY created_at DESC LIMIT 10",
      [login]
    );
    res.json({
      grade_tanga: balance.grade,
      bonus_tanga: balance.bonus,
      spent: balance.spent,
      total: balance.total,
      unvon: getUnvon(balance.total, hasOlimp),
      next_unvon: UNVONLAR.find(u => u.min_tanga > balance.total && (!u.special || (u.special === "olimpiada" && hasOlimp))) ?? null,
      history,
    });
  } catch (err) { replyError(res, err); }
});

// GET /api/tanga/leaderboard — maktabning top 50 o'quvchisi; so'rovchi 50 likdan tashqarida bo'lsa, o'z qatori oxirida
router.get("/tanga/leaderboard", requireAuth, async (req, res): Promise<void> => {
  const user = getAuthUser(req.headers.authorization)!;
  try {
    const rows = await query<{ rank: number; login: string; name: string; class_name: string; total: number }>(
      `WITH g AS (SELECT login, SUM(coins) AS c FROM (${GRADE_COINS_PER_DAY}) d GROUP BY login),
            b AS (SELECT user_login AS login, SUM(amount) AS c FROM tanga_logs GROUP BY user_login),
            s AS (SELECT user_login AS login, SUM(cost) AS c FROM shop_purchases GROUP BY user_login),
            ranked AS (
              SELECT t.*, (ROW_NUMBER() OVER (ORDER BY t.total DESC, t.name, t.login))::int AS rank FROM (
                SELECT u.login, u.full_name AS name, u.class_name,
                       (COALESCE(g.c, 0) + COALESCE(b.c, 0) - COALESCE(s.c, 0))::int AS total
                  FROM users u
                  LEFT JOIN g ON g.login = u.login
                  LEFT JOIN b ON b.login = u.login
                  LEFT JOIN s ON s.login = u.login
                 WHERE ($1::int IS NULL OR u.maktab_id = $1)
                   AND (g.login IS NOT NULL OR b.login IS NOT NULL)) t)
       SELECT rank, login, name, class_name, total FROM ranked WHERE rank <= 50 OR login = $2 ORDER BY rank`,
      [schoolOf(user), user["role"] === "student" ? user["login"] as string : null]
    );
    res.json(rows.map(r => ({ ...r, unvon: getUnvon(r.total) })));
  } catch (err) { replyError(res, err); }
});

// POST /api/tanga/daily-login — kunlik kirish bonusi (2 tanga), kun Toshkent vaqti bilan almashadi
router.post("/tanga/daily-login", requireStudent, async (req, res): Promise<void> => {
  const { login, school } = currentUser(req);
  try {
    const given = await withWallet(login, async (db) => {
      const today = await db(
        `SELECT 1 FROM tanga_logs WHERE user_login = $1 AND source = 'daily_login'
            AND (created_at AT TIME ZONE 'Asia/Tashkent')::date = (NOW() AT TIME ZONE 'Asia/Tashkent')::date LIMIT 1`,
        [login]
      );
      if (today.length > 0) return false;
      await addCoins(db, login, 2, "Saytga kunlik kirish", "daily_login", school);
      return true;
    });
    res.json(given
      ? { ok: true, amount: 2, message: "+2 tanga! Har kuni keling!" }
      : { ok: false, message: "Bugun allaqachon tanga oldingiz" });
  } catch (err) { replyError(res, err); }
});

// GET /api/tanga/shop — do'kon mahsulotlari
router.get("/tanga/shop", requireAuth, async (req, res): Promise<void> => {
  const { login } = currentUser(req);
  try {
    const bought = await query<{ item_id: string }>("SELECT item_id FROM shop_purchases WHERE user_login = $1", [login]);
    const ids = new Set(bought.map(p => p.item_id));
    res.json(SHOP_ITEMS.map(item => ({ ...item, purchased: ids.has(item.id) })));
  } catch (err) { replyError(res, err); }
});

// POST /api/tanga/shop/buy { item_id }
const BuyBody = z.object({ item_id: z.string() });
router.post("/tanga/shop/buy", requireStudent, async (req, res): Promise<void> => {
  const { login, school } = currentUser(req);
  const parsed = BuyBody.safeParse(req.body);
  if (!parsed.success) { res.status(400).json({ error: parsed.error.message }); return; }
  const item = SHOP_ITEMS.find(i => i.id === parsed.data.item_id);
  if (!item) { res.status(404).json({ error: "Mahsulot topilmadi" }); return; }
  try {
    await withWallet(login, async (db) => {
      const already = await db("SELECT 1 FROM shop_purchases WHERE user_login = $1 AND item_id = $2 LIMIT 1", [login, item.id]);
      if (already.length > 0) throw new Refusal(400, "Bu mahsulotni allaqachon sotib olgansiz");
      const { total } = await getBalance(login, db);
      if (total < item.cost) throw new Refusal(400, `Yetarli tanga yo'q. Kerak: ${item.cost}, Sizda: ${total}`);
      await spendCoins(db, login, item.id, item.name, item.cost, school);
    });
    res.json({ ok: true, message: `${item.emoji} ${item.name} muvaffaqiyatli sotib olindi!` });
  } catch (err) { replyError(res, err); }
});

export default router;
