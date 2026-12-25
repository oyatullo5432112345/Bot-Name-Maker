// Tanga: balans, reyting, kunlik bonus va do'kon
import { Router, type IRouter } from "express";
import { z } from "zod";
import { query } from "../../lib/db.js";
import { isoUtc } from "../../lib/iso-utc.js";
import { getAuthUser, requireAuth, requireRole } from "../auth/session.js";
import { GRADE_COINS_PER_DAY, UNVONLAR, getBalance, getUnvon, spendCoins, withWallet } from "./coins.js";
import { Refusal, replyError } from "../../lib/reply-error.js";
import { collectRewards } from "./rewards.js";
import { BOOST_DAYS, SHOP_ITEMS, getLook, getLooks } from "./shop.js";
import { currentUser } from "./team-games.js";

const router: IRouter = Router();
const requireStudent = requireRole("student");

// GET /api/tanga/my — o'quvchining balansi, unvoni va oxirgi harakatlari
router.get("/tanga/my", requireStudent, async (req, res): Promise<void> => {
  const user = getAuthUser(req.headers.authorization)!;
  const login = user["login"] as string;
  try {
    const balance = await getBalance(login);
    const olimp = await query(
      `SELECT 1 FROM olimpiada_ishtirokchilar WHERE ism = $1
       UNION ALL SELECT 1 FROM olimpiad_results WHERE student_id = ANY($2) LIMIT 1`,
      [user["full_name"] as string, [String(user["id"]), login]]);
    const hasOlimp = olimp.length > 0;
    const history = await query<{ reason: string; amount: number; source: string; created_at: string }>(
      `SELECT reason, amount, source, ${isoUtc("created_at")} AS created_at FROM tanga_logs t WHERE user_login = $1 ORDER BY t.created_at DESC LIMIT 10`,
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
      look: await getLook(login),
    });
  } catch (err) { replyError(res, err); }
});

// GET /api/tanga/leaderboard — tumandagi hamma maktab uchun yagona reyting, top 50; so'rovchining o'zi doim ko'rinadi.
//   Kirish ID si (login) yuborilmaydi: ro'yxatni boshqa maktablar ham ko'radi, o'z qatori `men` bilan belgilanadi
//   "Reytingda yuqorida turish" olganlar ro'yxat boshida, lekin o'rni (rank) haqiqiy
router.get("/tanga/leaderboard", requireAuth, async (req, res): Promise<void> => {
  const user = getAuthUser(req.headers.authorization)!;
  const login = user["role"] === "student" ? user["login"] as string : null;
  try {
    const rows = await query<{ rank: number; login: string; name: string; class_name: string; maktab: string; total: number }>(
      `WITH g AS (SELECT login, SUM(coins) AS c FROM (${GRADE_COINS_PER_DAY}) d GROUP BY login),
            b AS (SELECT user_login AS login, SUM(amount) AS c FROM tanga_logs GROUP BY user_login),
            s AS (SELECT user_login AS login, SUM(cost) AS c FROM shop_purchases GROUP BY user_login),
            boost AS (SELECT DISTINCT user_login AS login FROM shop_purchases
                       WHERE item_id = 'reyting_boost' AND created_at > NOW() - make_interval(days => ${BOOST_DAYS})),
            ranked AS (
              SELECT t.*, (ROW_NUMBER() OVER (ORDER BY t.total DESC, t.name, t.login))::int AS rank FROM (
                SELECT u.login, u.full_name AS name, u.class_name, m.nom AS maktab,
                       (COALESCE(g.c, 0) + COALESCE(b.c, 0) - COALESCE(s.c, 0))::int AS total
                  FROM users u
                  JOIN maktablar m ON m.id = u.maktab_id AND m.deleted_at IS NULL
                  LEFT JOIN g ON g.login = u.login
                  LEFT JOIN b ON b.login = u.login
                  LEFT JOIN s ON s.login = u.login
                 WHERE g.login IS NOT NULL OR b.login IS NOT NULL) t)
       SELECT rank, login, name, class_name, maktab, total FROM ranked LEFT JOIN boost USING (login)
        WHERE rank <= 50 OR login = $1 OR boost.login IS NOT NULL ORDER BY boost.login IS NULL, rank`,
      [login]
    );
    const looks = await getLooks(rows.map(r => r.login));
    res.json(rows.map(({ login: kim, ...r }) => ({ ...r, men: kim === login, unvon: getUnvon(r.total), look: looks.get(kim) })));
  } catch (err) { replyError(res, err); }
});

// POST /api/tanga/daily-login — kirganda yig'ilgan mukofotlarni beradi: kunlik bonus, davomat, tug'ilgan kun, olimpiada
router.post("/tanga/daily-login", requireStudent, async (req, res): Promise<void> => {
  const { login, school } = currentUser(req);
  try {
    const rewards = await collectRewards(login, getAuthUser(req.headers.authorization)?.["id"], school);
    const amount = rewards.reduce((sum, r) => sum + r.amount, 0);
    res.json(rewards.length
      ? { ok: true, amount, rewards, message: `+${amount} tanga!` }
      : { ok: false, amount: 0, rewards, message: "Bugun allaqachon tanga oldingiz" });
  } catch (err) { replyError(res, err); }
});

// GET /api/tanga/shop — mahsulotlar va o'quvchining hozirgi tanlovi
router.get("/tanga/shop", requireAuth, async (req, res): Promise<void> => {
  try {
    const look = await getLook(currentUser(req).login);
    const current: Record<string, string | null> = {
      profile_frame: look.frame, profile_bg: look.bg, emoji_badge: look.emoji, reyting_boost: look.boost_until,
    };
    res.json(SHOP_ITEMS.map((item) => ({ ...item, current: current[item.id] ?? null })));
  } catch (err) { replyError(res, err); }
});

// POST /api/tanga/shop/buy { item_id, option? }
const BuyBody = z.object({ item_id: z.string(), option: z.string().optional() });
router.post("/tanga/shop/buy", requireStudent, async (req, res): Promise<void> => {
  const { login, school } = currentUser(req);
  const parsed = BuyBody.safeParse(req.body);
  if (!parsed.success) { res.status(400).json({ error: "Noto'g'ri so'rov" }); return; }
  const item = SHOP_ITEMS.find((i) => i.id === parsed.data.item_id);
  if (!item) { res.status(404).json({ error: "Mahsulot topilmadi" }); return; }
  const option = item.options.length ? parsed.data.option ?? item.options[0]! : "";
  if (option && !item.options.includes(option)) { res.status(400).json({ error: "Bunday tur yo'q" }); return; }
  try {
    await withWallet(login, async (db) => {
      const look = await getLook(login, db);
      if (item.id === "reyting_boost" && look.boost_until) throw new Refusal(400, "Siz hozir ham reyting boshidasiz");
      if (option && [look.frame, look.bg, look.emoji].includes(option)) throw new Refusal(400, "Bu sizda allaqachon bor");
      const { total } = await getBalance(login, db);
      if (total < item.cost) throw new Refusal(400, `Yetarli tanga yo'q. Kerak: ${item.cost}, sizda: ${total}`);
      await spendCoins(db, login, option ? `${item.id}:${option}` : item.id, item.name, item.cost, school);
    });
    res.json({ ok: true, message: `${item.name} olindi!` });
  } catch (err) { replyError(res, err); }
});

export default router;
