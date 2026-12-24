// Har maktabning o'z dars vaqtlari (1–8 dars: boshlanish — tugash).
// O'qish: barcha kirgan foydalanuvchi. Tahrirlash: admin, direktor, zavuch, MMTB (faqat o'z maktabi).

import { Router, type IRouter } from "express";
import { inTransaction, query } from "../../lib/db.js";
import { getAuthUser, schoolOf } from "../auth/session.js";
import { invalidatePeriodTimes } from "../../lib/period-times.js";
import { schoolShifts } from "./shifts.js";

const router: IRouter = Router();

const EDIT_ROLES = ["admin", "director", "zam_direktor", "zavuch"];
const HM = /^([01]\d|2[0-3]):[0-5]\d$/;

void query(`
  CREATE TABLE IF NOT EXISTS maktab_periods (
    maktab_id  INT NOT NULL,
    period     SMALLINT NOT NULL,
    start_time TEXT NOT NULL,
    end_time   TEXT NOT NULL,
    PRIMARY KEY (maktab_id, period)
  );
`).catch(() => { /* migratsiya */ });

// GET /api/maktab-periods — shu maktabning saqlangan dars vaqtlari (bo'lmasa ro'yxat bo'sh)
router.get("/maktab-periods", async (req, res): Promise<void> => {
  const u = getAuthUser(req.headers.authorization);
  if (!u) { res.status(401).json({ error: "Avtorizatsiya talab etiladi" }); return; }
  const mid = schoolOf(u) ?? 3;
  try {
    const rows = await query<{ period: number; start_time: string; end_time: string }>(
      "SELECT period, start_time, end_time FROM maktab_periods WHERE maktab_id = $1 ORDER BY period",
      [mid],
    );
    const { two } = await schoolShifts(mid);
    const second = two ? await query(
      "SELECT period, start_time, end_time FROM smena_darslari WHERE maktab_id = $1 ORDER BY period", [mid]) : [];
    res.json({ periods: rows, second });
  } catch (err) {
    res.status(500).json({ error: (err as Error).message });
  }
});

// GET /api/maktab-smena — smenalar soni va vaqtlari
router.get("/maktab-smena", async (req, res): Promise<void> => {
  const u = getAuthUser(req.headers.authorization);
  if (!u) { res.status(401).json({ error: "Avtorizatsiya talab etiladi" }); return; }
  res.json(await schoolShifts(schoolOf(u)));
});

// PUT /api/maktab-smena { first: { start, end }, second: { start, end } } — faqat admin va direktor.
// Tugash vaqti bo'sh bo'lishi mumkin: 2-smenada u dars jadvaliga qarab keyinroq belgilanadi.
router.put("/maktab-smena", async (req, res): Promise<void> => {
  const u = getAuthUser(req.headers.authorization);
  if (!u || !["admin", "director"].includes(String(u["role"]))) { res.status(403).json({ error: "Smena vaqtini faqat direktor yoki admin o'zgartiradi" }); return; }
  const mid = schoolOf(u);
  if (mid === null) { res.status(400).json({ error: "Avval maktabni tanlang" }); return; }
  if (!(await schoolShifts(mid)).two) { res.status(400).json({ error: "Maktab bir smenali" }); return; }

  const body = (req.body ?? {}) as Record<string, { start?: unknown; end?: unknown } | undefined>;
  const [a, b] = ["first", "second"].map((k) => ({ start: String(body[k]?.start ?? ""), end: String(body[k]?.end ?? "") })) as [Record<"start" | "end", string>, Record<"start" | "end", string>];
  const wrong = [a, b].findIndex((s) => !HM.test(s.start) || (s.end && (!HM.test(s.end) || s.end <= s.start)));
  if (wrong >= 0) { res.status(400).json({ error: `${wrong + 1}-smena: boshlanish vaqtini kiriting, tugashi undan keyin bo'lsin` }); return; }
  if (b.start <= a.start) { res.status(400).json({ error: "2-smena 1-smenadan keyin boshlanishi kerak" }); return; }

  await query(
    "UPDATE maktablar SET smena1_boshi = $2, smena1_oxiri = $3, smena2_boshi = $4, smena2_oxiri = $5, updated_at = NOW() WHERE id = $1",
    [mid, a.start, a.end || null, b.start, b.end || null]);
  res.json(await schoolShifts(mid));
});

// PUT /api/maktab-periods { periods: [{ period, start, end }], shift?: 2 }
router.put("/maktab-periods", async (req, res): Promise<void> => {
  const u = getAuthUser(req.headers.authorization);
  if (!u || !EDIT_ROLES.includes(String(u["role"]))) { res.status(403).json({ error: "Ruxsat yo'q" }); return; }
  const mid = schoolOf(u);
  if (mid === null) { res.status(400).json({ error: "Maktab tanlanmagan. Admin: avval maktabni 'ko'rish' rejimiga o'tkazing" }); return; }

  const list = (req.body as { periods?: unknown })?.periods;
  if (!Array.isArray(list) || list.length === 0 || list.length > 8) {
    res.status(400).json({ error: "periods massivi 1–8 ta bo'lsin" }); return;
  }
  const items: { period: number; start: string; end: string }[] = [];
  for (const it of list as { period?: unknown; start?: unknown; end?: unknown }[]) {
    const period = Number(it.period);
    const start = String(it.start ?? "");
    const end = String(it.end ?? "");
    if (!Number.isInteger(period) || period < 1 || period > 8) { res.status(400).json({ error: "Dars raqami 1–8 bo'lsin" }); return; }
    if (!HM.test(start) || !HM.test(end)) { res.status(400).json({ error: `Vaqt HH:MM formatida bo'lsin (${period}-dars)` }); return; }
    if (start >= end) { res.status(400).json({ error: `${period}-darsda boshlanish tugashdan oldin bo'lishi kerak` }); return; }
    items.push({ period, start, end });
  }

  const second = (req.body as { shift?: unknown }).shift === 2;
  if (second) {
    items.sort((a, b) => a.period - b.period);
    const clash = items.find((it, i) => i > 0 && it.start < items[i - 1]!.end);
    if (clash) { res.status(400).json({ error: `${clash.period}-dars oldingi dars tugamasdan boshlanyapti` }); return; }
    if (!(await schoolShifts(mid)).two) { res.status(400).json({ error: "Maktab bir smenali" }); return; }
  }

  try {
    // 2-smenada darslar soni har xil: ro'yxatda yo'q dars vaqti olib tashlanadi
    if (second) await inTransaction(async (tx) => {
      await tx("DELETE FROM smena_darslari WHERE maktab_id = $1 AND period <> ALL($2::int[])", [mid, items.map((it) => it.period)]);
      for (const it of items) await tx(
        `INSERT INTO smena_darslari (maktab_id, period, start_time, end_time) VALUES ($1, $2, $3, $4)
         ON CONFLICT (maktab_id, period) DO UPDATE SET start_time = EXCLUDED.start_time, end_time = EXCLUDED.end_time`,
        [mid, it.period, it.start, it.end]);
    });
    else for (const it of items) {
      await query(
        `INSERT INTO maktab_periods (maktab_id, period, start_time, end_time) VALUES ($1, $2, $3, $4)
         ON CONFLICT (maktab_id, period) DO UPDATE SET start_time = EXCLUDED.start_time, end_time = EXCLUDED.end_time`,
        [mid, it.period, it.start, it.end],
      );
    }
    invalidatePeriodTimes(mid); // Face ID va boshqa joylar yangi vaqtni darhol ko'rsin
    res.json({ ok: true, saved: items.length });
  } catch (err) {
    res.status(500).json({ error: (err as Error).message });
  }
});

export default router;
