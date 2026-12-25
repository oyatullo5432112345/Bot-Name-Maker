// Tanga: balans, kunlik bonus va do'kon
import { Router, type IRouter } from "express";
import { z } from "zod";
import { query } from "../../lib/db.js";
import { isoUtc } from "../../lib/iso-utc.js";
import { getAuthUser, requireAuth, requireRole } from "../auth/session.js";
import { UNVONLAR, getBalance, getUnvon, spendCoins, withWallet } from "./coins.js";
import { Refusal, replyError } from "../../lib/reply-error.js";
import { collectRewards } from "./rewards.js";
import { SHOP_ITEMS, getLook } from "./shop.js";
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
