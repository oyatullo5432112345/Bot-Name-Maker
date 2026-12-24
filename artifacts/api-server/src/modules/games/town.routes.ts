// Maktab olami: tanga bilan binolarni kuchaytirish va shaharcha daromadini yig'ish
import { Router, type IRouter } from "express";
import { z } from "zod";
import { query, type Db } from "../../lib/db.js";
import { requireAuth } from "../auth/session.js";
import { addCoins, getBalance, getUnvon, spendCoins, withWallet } from "./coins.js";
import { Refusal, replyError } from "../../lib/reply-error.js";
import { currentUser } from "./team-games.js";

const router: IRouter = Router();

void query(`
  CREATE TABLE IF NOT EXISTS game_buildings (
    user_login TEXT NOT NULL,
    bkey       TEXT NOT NULL,
    level      INT NOT NULL DEFAULT 0,
    maktab_id  INT,
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    PRIMARY KEY (user_login, bkey)
  );
  CREATE TABLE IF NOT EXISTS game_player (
    user_login TEXT PRIMARY KEY,
    avatar     TEXT NOT NULL DEFAULT 'bek',
    maktab_id  INT,
    last_claim TIMESTAMPTZ,
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
  );
  ALTER TABLE game_player ADD COLUMN IF NOT EXISTS last_claim TIMESTAMPTZ;
`).catch(() => { /* migratsiya keyin yaratadi */ });

const MAX_LEVEL = 10;
function upgradeCost(base: number, level: number): number {
  return Math.round(base * Math.pow(1.7, level)); // 0->base, keyin har daraja qimmatroq
}
// Idle (offline) daromad: har bino darajasi soatiga 1 tanga ishlab chiqaradi.
// Jamg'arish eng ko'pi IDLE_CAP_HOURS soatlik (shundan keyin to'xtaydi — har kuni qaytishni rag'batlantiradi).
const IDLE_CAP_HOURS = 8;
function perHourFrom(levelMap: Record<string, number>): number {
  return BUILDINGS.reduce((s, b) => s + (levelMap[b.key] ?? 0), 0);
}
function accruedFrom(perHour: number, lastClaim: string | null): number {
  if (perHour <= 0 || !lastClaim) return 0;
  const hours = (Date.now() - new Date(lastClaim).getTime()) / 3_600_000;
  return Math.floor(Math.min(hours, IDLE_CAP_HOURS) * perHour);
}
const BUILDINGS = [
  { key: "maktab",       name: "Maktab",               emoji: "🏫", base: 50 },
  { key: "kutubxona",    name: "Kutubxona",            emoji: "📚", base: 40 },
  { key: "ingliz",       name: "Ingliz tili markazi",  emoji: "🇬🇧", base: 45 },
  { key: "matematika",   name: "Matematika markazi",   emoji: "🔢", base: 45 },
  { key: "milliy_kiyim", name: "Milliy kiyim do'koni", emoji: "🧵", base: 60 },
  { key: "qahramon",     name: "Mening qahramonim",    emoji: "🦸", base: 70 },
];
const AVATARS = [
  { id: "bek",       name: "Bek",       emoji: "👦" },
  { id: "lola",      name: "Lola",      emoji: "👧" },
  { id: "olim",      name: "Olim",      emoji: "🧑‍🎓" },
  { id: "sportchi",  name: "Sportchi",  emoji: "🏃" },
  { id: "rassom",    name: "Rassom",    emoji: "🧑‍🎨" },
  { id: "dasturchi", name: "Dasturchi", emoji: "🧑‍💻" },
];

async function loadTown(login: string, db: Db = query) {
  const rows = await db<{ bkey: string; level: number }>("SELECT bkey, level FROM game_buildings WHERE user_login = $1", [login]);
  const levels: Record<string, number> = Object.fromEntries(rows.map(r => [r.bkey, r.level]));
  const [player] = await db<{ avatar: string; last_claim: string | null }>(
    "SELECT avatar, last_claim::text AS last_claim FROM game_player WHERE user_login = $1", [login]);
  const perHour = perHourFrom(levels);
  return { levels, avatar: player?.avatar ?? "bek", perHour, accrued: accruedFrom(perHour, player?.last_claim ?? null), started: !!player?.last_claim };
}

/** Daromad soatini yurgizadi; restart=false bo'lsa, yurib turgan soatga tegmaydi */
async function startClock(db: Db, login: string, school: number | null, restart: boolean): Promise<void> {
  await db(`INSERT INTO game_player (user_login, last_claim, maktab_id) VALUES ($1, NOW(), $2)
            ON CONFLICT (user_login) DO UPDATE SET last_claim = ${restart ? "NOW()" : "COALESCE(game_player.last_claim, NOW())"}`,
    [login, school ?? 3]);
}

// GET /api/tanga/game — balans, binolar, avatar, yig'ilgan daromad
router.get("/tanga/game", requireAuth, async (req, res): Promise<void> => {
  const { login, school } = currentUser(req);
  try {
    const { total } = await getBalance(login);
    const town = await loadTown(login);
    if (town.perHour > 0 && !town.started) await startClock(query, login, school, false).catch(() => {});
    const buildings = BUILDINGS.map(b => {
      const level = town.levels[b.key] ?? 0;
      return { key: b.key, name: b.name, emoji: b.emoji, level, max: MAX_LEVEL, income: level, next_cost: level >= MAX_LEVEL ? null : upgradeCost(b.base, level) };
    });
    res.json({
      total, buildings, avatar: town.avatar, avatars: AVATARS, unvon: getUnvon(total),
      income_per_hour: town.perHour, accrued: town.accrued, cap_hours: IDLE_CAP_HOURS,
    });
  } catch (err) { replyError(res, err); }
});

// POST /api/tanga/game/upgrade { key } — binoni 1 daraja kuchaytirish
const UpgradeBody = z.object({ key: z.string() });
router.post("/tanga/game/upgrade", requireAuth, async (req, res): Promise<void> => {
  const { login, school } = currentUser(req);
  const parsed = UpgradeBody.safeParse(req.body);
  if (!parsed.success) { res.status(400).json({ error: "Noto'g'ri so'rov" }); return; }
  const b = BUILDINGS.find(x => x.key === parsed.data.key);
  if (!b) { res.status(404).json({ error: "Bino topilmadi" }); return; }
  try {
    res.json(await withWallet(login, async (db) => {
      const [row] = await db<{ level: number }>("SELECT level FROM game_buildings WHERE user_login = $1 AND bkey = $2", [login, b.key]);
      const level = (row?.level ?? 0) + 1;
      if (level > MAX_LEVEL) throw new Refusal(400, "Eng yuqori daraja");
      const cost = upgradeCost(b.base, level - 1);
      const { total } = await getBalance(login, db);
      if (total < cost) throw new Refusal(400, `Yetarli tanga yo'q. Kerak: ${cost} 🪙, sizda: ${total} 🪙`);
      await spendCoins(db, login, `game_${b.key}_${level}`, `O'yin: ${b.name} ${level}-daraja`, cost, school);
      await db(`INSERT INTO game_buildings (user_login, bkey, level, maktab_id) VALUES ($1, $2, $3, $4)
                ON CONFLICT (user_login, bkey) DO UPDATE SET level = $3, updated_at = NOW()`,
        [login, b.key, level, school ?? 3]);
      await startClock(db, login, school, false); // birinchi binodan boshlab daromad yig'iladi
      return { ok: true, key: b.key, level, total: total - cost, next_cost: level >= MAX_LEVEL ? null : upgradeCost(b.base, level) };
    }));
  } catch (err) { replyError(res, err); }
});

// POST /api/tanga/game/claim — yig'ilgan daromadni olish
router.post("/tanga/game/claim", requireAuth, async (req, res): Promise<void> => {
  const { login, school } = currentUser(req);
  try {
    res.json(await withWallet(login, async (db) => {
      const { perHour, accrued } = await loadTown(login, db);
      await startClock(db, login, school, true);
      if (accrued > 0) await addCoins(db, login, accrued, "Maktab olami — shaharcha daromadi", "game_idle", school);
      const { total } = await getBalance(login, db);
      return { ok: true, claimed: accrued, total, income_per_hour: perHour, accrued: 0 };
    }));
  } catch (err) { replyError(res, err); }
});

export default router;
