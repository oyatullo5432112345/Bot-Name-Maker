// Milliy hunar — o'zbek hunarmandchiligini birlashtirib tiklash.
//   Asosiy buyum tangaga sotib olinadi, birlashtirish bepul, zanjirni oxiriga
//   yetkazish bir martalik mukofot beradi. Tanga faqat serverda hisoblanadi.
import { Router, type IRouter } from "express";
import { z } from "zod";
import { query, type Db } from "../../lib/db.js";
import { requireAuth } from "../auth/session.js";
import { addCoins, getBalance, getUnvon, spendCoins, withWallet } from "./coins.js";
import { Refusal, replyError } from "../../lib/reply-error.js";
import { currentUser } from "./team-games.js";

const router: IRouter = Router();

void query(`
  CREATE TABLE IF NOT EXISTS merge_state (
    user_login TEXT PRIMARY KEY,
    board      JSONB NOT NULL DEFAULT '[]'::jsonb,
    claimed    JSONB NOT NULL DEFAULT '{}'::jsonb,
    maktab_id  INT,
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
  );
`).catch(() => { /* migratsiya keyin yaratadi */ });

const MERGE_BOARD_SIZE = 36; // 6 x 6
const MERGE_CHAINS: Record<string, { name: string; base_cost: number; reward: number; tiers: string[] }> = {
  atlas: { name: "Atlas yo'li", base_cost: 12, reward: 60, tiers: ["Pilla", "Ip", "Atlas", "Ko'ylak", "Chapan", "Usta"] },
  doppi: { name: "Do'ppi", base_cost: 15, reward: 40, tiers: ["Mato", "Tikilgan do'ppi", "Zardo'zi do'ppi", "Usta do'ppisi"] },
  dasturxan: { name: "Dasturxan", base_cost: 14, reward: 45, tiers: ["Non", "Patir", "Osh", "To'y dasturxani"] },
  cholgu: { name: "Cholg'u", base_cost: 16, reward: 50, tiers: ["Nay", "Dutor", "Rubob", "Ansambl"] },
};
type MergeCell = { chain: string; tier: number } | null;

function validBoard(raw: unknown): MergeCell[] | null {
  if (!Array.isArray(raw) || raw.length > MERGE_BOARD_SIZE) return null;
  const out: MergeCell[] = [];
  for (const c of raw) {
    if (c == null) { out.push(null); continue; }
    if (typeof c !== "object") return null;
    const chain = (c as Record<string, unknown>)["chain"];
    const tier = (c as Record<string, unknown>)["tier"];
    if (typeof chain !== "string" || !MERGE_CHAINS[chain]) return null;
    if (typeof tier !== "number" || tier < 0 || tier >= MERGE_CHAINS[chain]!.tiers.length) return null;
    out.push({ chain, tier: Math.floor(tier) });
  }
  while (out.length < MERGE_BOARD_SIZE) out.push(null);
  return out;
}

async function loadMerge(login: string, db: Db = query): Promise<{ board: MergeCell[]; claimed: Record<string, boolean> }> {
  const rows = await db<{ board: unknown; claimed: unknown }>("SELECT board, claimed FROM merge_state WHERE user_login = $1", [login]);
  const board = validBoard(rows[0]?.board) ?? Array.from({ length: MERGE_BOARD_SIZE }, () => null);
  const claimed = (rows[0]?.claimed && typeof rows[0].claimed === "object") ? rows[0].claimed as Record<string, boolean> : {};
  return { board, claimed };
}

async function saveMerge(db: Db, login: string, mid: number | null, board: MergeCell[], claimed: Record<string, boolean>): Promise<void> {
  await db(
    `INSERT INTO merge_state (user_login, board, claimed, maktab_id) VALUES ($1, $2::jsonb, $3::jsonb, $4)
     ON CONFLICT (user_login) DO UPDATE SET board = $2::jsonb, claimed = $3::jsonb, updated_at = NOW()`,
    [login, JSON.stringify(board), JSON.stringify(claimed), mid ?? 3]
  );
}

/** Taxtadagi buyumlar nechta asosiy buyumga teng: birlashtirish bu sonni o'zgartirmaydi */
function baseItems(board: MergeCell[], chain: string): number {
  return board.reduce((sum, c) => sum + (c?.chain === chain ? 2 ** c.tier : 0), 0);
}

// GET /api/tanga/merge — balans, taxta, kolleksiya, zanjirlar
router.get("/tanga/merge", requireAuth, async (req, res): Promise<void> => {
  const { login } = currentUser(req);
  try {
    const [{ total }, { board, claimed }] = await Promise.all([getBalance(login), loadMerge(login)]);
    res.json({ total, board, claimed, chains: MERGE_CHAINS, size: MERGE_BOARD_SIZE, unvon: getUnvon(total) });
  } catch (err) { replyError(res, err); }
});

const ChainBody = z.object({ chain: z.string() });
function readChain(body: unknown): string | null {
  const parsed = ChainBody.safeParse(body);
  return parsed.success && Object.hasOwn(MERGE_CHAINS, parsed.data.chain) ? parsed.data.chain : null;
}

// POST /api/tanga/merge/buy { chain } — asosiy buyumni bo'sh katakka sotib olish
router.post("/tanga/merge/buy", requireAuth, async (req, res): Promise<void> => {
  const { login, school } = currentUser(req);
  const chain = readChain(req.body);
  if (!chain) { res.status(400).json({ error: "Noto'g'ri zanjir" }); return; }
  const { base_cost: cost, tiers } = MERGE_CHAINS[chain]!;
  try {
    res.json(await withWallet(login, async (db) => {
      const { total } = await getBalance(login, db);
      if (total < cost) throw new Refusal(400, `Yetarli tanga yo'q. Kerak: ${cost} 🪙, sizda: ${total} 🪙`);
      const { board, claimed } = await loadMerge(login, db);
      const empty = board.findIndex((c) => c == null);
      if (empty === -1) throw new Refusal(400, "Taxta to'la — avval buyumlarni birlashtiring");
      board[empty] = { chain, tier: 0 };
      await spendCoins(db, login, `merge_${chain}`, `Milliy hunar: ${tiers[0]}`, cost, school);
      await saveMerge(db, login, school, board, claimed);
      return { ok: true, board, total: total - cost };
    }));
  } catch (err) { replyError(res, err); }
});

// POST /api/tanga/merge/save { board } — birlashtirish natijasini saqlash (tangaga ta'sir qilmaydi)
const SaveBody = z.object({ board: z.array(z.any()) });
router.post("/tanga/merge/save", requireAuth, async (req, res): Promise<void> => {
  const { login, school } = currentUser(req);
  const parsed = SaveBody.safeParse(req.body);
  const board = parsed.success ? validBoard(parsed.data.board) : null;
  if (!board) { res.status(400).json({ error: "Noto'g'ri taxta" }); return; }
  try {
    await withWallet(login, async (db) => {
      const saved = await loadMerge(login, db);
      const changed = Object.keys(MERGE_CHAINS).some((c) => baseItems(board, c) !== baseItems(saved.board, c));
      if (changed) throw new Refusal(409, "Taxta eskirgan, sahifani yangilang");
      await saveMerge(db, login, school, board, saved.claimed);
    });
    res.json({ ok: true });
  } catch (err) { replyError(res, err); }
});

// POST /api/tanga/merge/claim { chain } — zanjirni oxiriga yetkazish mukofoti (bir martalik)
router.post("/tanga/merge/claim", requireAuth, async (req, res): Promise<void> => {
  const { login, school } = currentUser(req);
  const chain = readChain(req.body);
  if (!chain) { res.status(400).json({ error: "Noto'g'ri zanjir" }); return; }
  const { name, reward, tiers } = MERGE_CHAINS[chain]!;
  try {
    res.json(await withWallet(login, async (db) => {
      const { board, claimed } = await loadMerge(login, db);
      if (claimed[chain]) throw new Refusal(400, "Bu zanjir mukofoti allaqachon olingan");
      if (!board.some((c) => c?.chain === chain && c.tier >= tiers.length - 1)) throw new Refusal(400, "Zanjir hali oxiriga yetmagan");
      await addCoins(db, login, reward, `Milliy hunar: ${name} to'liq yig'ildi`, "merge", school);
      claimed[chain] = true;
      await saveMerge(db, login, school, board, claimed);
      const { total } = await getBalance(login, db);
      return { ok: true, reward, total, claimed };
    }));
  } catch (err) { replyError(res, err); }
});

export default router;
