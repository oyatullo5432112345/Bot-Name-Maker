// Tanga: balans, kunlik bonus, do'kon va Pro ga almashtirish
import { Router, type IRouter } from "express";
import { z } from "zod";
import { query } from "../../lib/db.js";
import { isoUtc } from "../../lib/iso-utc.js";
import { getAuthUser, requireRole } from "../auth/session.js";
import { UNVONLAR, getBalance, getUnvon, spendCoins, withWallet } from "./coins.js";
import { Refusal, replyError } from "../../lib/reply-error.js";
import { collectRewards } from "./rewards.js";
import { KEYS, SHOP_ITEMS, YOQ, getLook, narxi, olinganlar } from "./shop.js";
import { isRateLimited } from "../../lib/rate-limit.js";
import { keshniTozala, sozlama } from "../tolov/hisob.js";
import { PRO_OYLIK, PRO_REJALAR, proHolati } from "../tolov/pro.js";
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
      next_unvon: UNVONLAR.find(u => u.min_tanga > balance.total && (u.special !== "olimpiada" || hasOlimp)) ?? null,
      olimpiada: hasOlimp,
      history,
      look: await getLook(login),
      pro_rejalar: PRO_REJALAR,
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

// GET /api/tanga/shop — mahsulotlar, narxi, olinganlari va hozir taqilgani; Pro ga almashtirish holati
router.get("/tanga/shop", requireStudent, async (req, res): Promise<void> => {
  const { login } = currentUser(req);
  try {
    const [look, bor, balans, pro, tolov] = await Promise.all([getLook(login), olinganlar(login), getBalance(login), proHolati(login), sozlama()]);
    const current: Record<string, string | null> = {
      profile_frame: look.frame, profile_bg: look.bg, emoji_badge: look.emoji, reyting_boost: look.boost_until,
    };
    res.json({
      balans: balans.total,
      items: SHOP_ITEMS.map((item) => ({
        id: item.id, name: item.name, cost: item.cost, hint: item.hint, current: current[item.id] ?? null,
        options: [...(item.id === "profile_frame" && bor.has("profile_frame:qor") ? ["qor"] : []), ...item.options].map((o) => ({ id: o, narx: narxi(item, o), bor: bor.has(`${item.id}:${o}`) })),
      })),
      pro: { ...pro, rejalar: PRO_REJALAR, oylik: PRO_OYLIK, pullik: tolov.ishlayapti },
    });
  } catch (err) { replyError(res, err); }
});

const BuyBody = z.object({ item_id: z.string(), option: z.string().optional() });

// POST /api/tanga/shop/buy { item_id, option? }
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
      if (item.id === "reyting_boost" && (await getLook(login, db)).boost_until) throw new Refusal(400, "Siz hozir ham reyting boshidasiz");
      if (option && (await olinganlar(login, db)).has(`${item.id}:${option}`)) throw new Refusal(400, "Bu sizda allaqachon bor");
      const { total } = await getBalance(login, db), narx = narxi(item, option);
      if (total < narx) throw new Refusal(400, `Yetarli tanga yo'q. Kerak: ${narx}, sizda: ${total}`);
      await spendCoins(db, login, option ? `${item.id}:${option}` : item.id, item.name, narx, school);
    });
    res.json({ ok: true, message: `${item.name} olindi!` });
  } catch (err) { replyError(res, err); }
});

// POST /api/tanga/shop/taq { item_id, option } — olingan bezakni taqish; option "yoq" bo'lsa yechish. Tanga yechilmaydi
router.post("/tanga/shop/taq", requireStudent, async (req, res): Promise<void> => {
  const { login, school } = currentUser(req);
  const { item_id = "", option = "" } = BuyBody.safeParse(req.body).data ?? {};
  if (!(item_id in KEYS) || !option) { res.status(400).json({ error: "Noto'g'ri so'rov" }); return; }
  if (isRateLimited(`taq:${login}`, 60, 60 * 60_000)) { res.status(429).json({ error: "Juda ko'p almashtirdingiz. Birozdan keyin urinib ko'ring." }); return; }
  try {
    await withWallet(login, async (db) => {
      if (option !== YOQ && !(await olinganlar(login, db)).has(`${item_id}:${option}`)) throw new Refusal(403, "Bu bezak hali sizda yo'q");
      if ((await getLook(login, db))[KEYS[item_id as keyof typeof KEYS]] === (option === YOQ ? null : option)) return;
      await spendCoins(db, login, `${item_id}:${option}`, "Bezak almashtirildi", 0, school);
    });
    res.json({ ok: true, message: option === YOQ ? "Yechildi" : "Taqildi" });
  } catch (err) { replyError(res, err); }
});

// POST /api/tanga/pro { kun } — tangani Pro kunlarga almashtirish
router.post("/tanga/pro", requireStudent, async (req, res): Promise<void> => {
  const { login, school } = currentUser(req);
  const reja = PRO_REJALAR.find((r) => r.kun === (req.body as { kun?: unknown } | undefined)?.kun);
  if (!reja) { res.status(400).json({ error: "Muddatni tanlang" }); return; }
  try {
    const pro = await withWallet(login, async (db) => {
      const { qoldi } = await proHolati(login, db);
      if (qoldi < reja.kun) throw new Refusal(400, qoldi ? `Bu oy yana ${qoldi} kun olish mumkin` : "Bu oygi Pro kunlaringizni olib bo'ldingiz. Keyingi oy yana olasiz.");
      const { total } = await getBalance(login, db);
      if (total < reja.tanga) throw new Refusal(400, `Yetarli tanga yo'q. Kerak: ${reja.tanga}, sizda: ${total}`);
      await spendCoins(db, login, `pro:${reja.kun}`, `Pro, ${reja.kun} kun`, reja.tanga, school);
      await db("INSERT INTO pro_kunlar (login, kun, tanga) VALUES ($1, $2, $3)", [login, reja.kun, reja.tanga]);
      return proHolati(login, db);
    });
    keshniTozala(); // kabineti yopiq bo'lsa darrov ochilsin
    res.json({ ok: true, message: `Pro olindi: ${reja.kun} kun`, pro });
  } catch (err) { replyError(res, err); }
});

export default router;
