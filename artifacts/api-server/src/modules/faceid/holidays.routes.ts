// Maktabning bayram va tatil kunlari. Manzil tarixiy sabab bilan /kurs/tatillar.
import { Router, type IRouter } from "express";
import { query } from "../../lib/db.js";
import { Refusal } from "../../lib/reply-error.js";
import { clearHolidayCache } from "../../lib/tatil.js";
import { isUuid } from "../../lib/uuid.js";
import { MANAGE, allow, chosenSchool } from "./access.js";
import { DATE_RE } from "./clock.js";

const router: IRouter = Router();
const MAX_DAYS = 62;

// GET /kurs/tatillar — hamma kirgan foydalanuvchilar uchun
router.get("/kurs/tatillar", allow([], (u) => query(
  "SELECT id, sana::text AS sana, izoh FROM maktab_tatillar WHERE maktab_id = $1 ORDER BY sana DESC LIMIT 300",
  [chosenSchool(u)],
)));

// POST /kurs/tatillar { dan, gacha?, izoh? } — sanalar oralig'i
router.post("/kurs/tatillar", allow(MANAGE, async (u, req) => {
  const b = (req.body ?? {}) as { dan?: string; gacha?: string; izoh?: string };
  const from = String(b.dan ?? "");
  const to = b.gacha ? String(b.gacha) : from;
  const days = (Date.parse(to) - Date.parse(from)) / 86_400_000 + 1;
  if (!DATE_RE.test(from) || !DATE_RE.test(to) || Number.isNaN(days)) throw new Refusal(400, "Sanalar noto'g'ri");
  if (days < 1 || days > MAX_DAYS) throw new Refusal(400, `Oraliq 1 dan ${MAX_DAYS} kungacha bo'lishi kerak`);
  await query(
    `INSERT INTO maktab_tatillar (maktab_id, sana, izoh)
     SELECT $1, d::date, $4 FROM generate_series($2::date, $3::date, interval '1 day') AS d
     ON CONFLICT (maktab_id, sana) DO UPDATE SET izoh = EXCLUDED.izoh`,
    [chosenSchool(u), from, to, typeof b.izoh === "string" ? b.izoh.slice(0, 200) : ""],
  );
  clearHolidayCache();
  return { ok: true, kunlar: days };
}));

// DELETE /kurs/tatillar/:id
router.delete("/kurs/tatillar/:id", allow(MANAGE, async (u, req) => {
  const id = String(req.params["id"]);
  const gone = isUuid(id) || /^\d{1,18}$/.test(id)
    ? await query("DELETE FROM maktab_tatillar WHERE id::text = $1 AND maktab_id = $2 RETURNING id", [id, chosenSchool(u)])
    : [];
  if (!gone.length) throw new Refusal(404, "Tatil kuni topilmadi");
  clearHolidayCache();
  return { ok: true };
}));

export default router;
