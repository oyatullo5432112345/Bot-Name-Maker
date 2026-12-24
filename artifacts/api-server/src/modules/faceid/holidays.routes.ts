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

/** Sanalar oralig'i va izohni tekshirib olish */
function range(raw: unknown) {
  const b = (raw ?? {}) as { dan?: string; gacha?: string; izoh?: string };
  const from = String(b.dan ?? "");
  const to = b.gacha ? String(b.gacha) : from;
  const days = (Date.parse(to) - Date.parse(from)) / 86_400_000 + 1;
  if (!DATE_RE.test(from) || !DATE_RE.test(to) || Number.isNaN(days)) throw new Refusal(400, "Sanalar noto'g'ri");
  if (days < 1 || days > MAX_DAYS) throw new Refusal(400, `Oraliq 1 dan ${MAX_DAYS} kungacha bo'lishi kerak`);
  return { from, to, days, note: typeof b.izoh === "string" ? b.izoh.slice(0, 200) : "" };
}

// ── Hamma maktab uchun birdaniga (faqat bosh admin). "/:id" yo'lidan oldin turishi shart. ──

// GET /kurs/tatillar/hamma — kun va izoh bo'yicha: nechta maktabda bor
router.get("/kurs/tatillar/hamma", allow(["admin"], () => query(
  `SELECT t.sana::text || '|' || t.izoh AS id, t.sana::text AS sana, t.izoh, COUNT(*)::int AS maktablar,
          CASE WHEN COUNT(*) = 1 THEN MIN(m.nom) END AS maktab
     FROM maktab_tatillar t JOIN maktablar m ON m.id = t.maktab_id AND m.deleted_at IS NULL
    WHERE t.sana > CURRENT_DATE - 180
    GROUP BY t.sana, t.izoh ORDER BY t.sana, t.izoh`,
)));

// POST /kurs/tatillar/hamma { dan, gacha?, izoh? } — maktab o'zi kiritgan kun va izoh o'zgarmaydi
router.post("/kurs/tatillar/hamma", allow(["admin"], async (_u, req) => {
  const { from, to, days, note } = range(req.body);
  const [r] = await query<{ jami: number; yozildi: number }>(
    `WITH yangi AS (
       INSERT INTO maktab_tatillar (maktab_id, sana, izoh)
       SELECT m.id, d::date, $3 FROM maktablar m, generate_series($1::date, $2::date, interval '1 day') AS d
        WHERE m.deleted_at IS NULL
       ON CONFLICT (maktab_id, sana) DO NOTHING RETURNING maktab_id)
     SELECT (SELECT COUNT(*)::int FROM maktablar WHERE deleted_at IS NULL) AS jami,
            (SELECT COUNT(DISTINCT maktab_id)::int FROM yangi) AS yozildi`,
    [from, to, note],
  );
  clearHolidayCache();
  return { ok: true, kunlar: days, ...r };
}));

// DELETE /kurs/tatillar/hamma?dan=&gacha=&izoh= — faqat shu izohli kunlar hamma maktabdan o'chadi
router.delete("/kurs/tatillar/hamma", allow(["admin"], async (_u, req) => {
  const { from, to, note } = range(req.query);
  const gone = await query(
    `DELETE FROM maktab_tatillar WHERE sana BETWEEN $1::date AND $2::date AND izoh = $3
        AND maktab_id IN (SELECT id FROM maktablar WHERE deleted_at IS NULL) RETURNING id`, [from, to, note]);
  if (!gone.length) throw new Refusal(404, "Tatil kuni topilmadi");
  clearHolidayCache();
  return { ok: true };
}));

// GET /kurs/tatillar — hamma kirgan foydalanuvchilar uchun
router.get("/kurs/tatillar", allow([], (u) => query(
  "SELECT id, sana::text AS sana, izoh FROM maktab_tatillar WHERE maktab_id = $1 ORDER BY sana DESC LIMIT 300",
  [chosenSchool(u)],
)));

// POST /kurs/tatillar { dan, gacha?, izoh? } — sanalar oralig'i
router.post("/kurs/tatillar", allow(MANAGE, async (u, req) => {
  const { from, to, days, note } = range(req.body);
  await query(
    `INSERT INTO maktab_tatillar (maktab_id, sana, izoh)
     SELECT $1, d::date, $4 FROM generate_series($2::date, $3::date, interval '1 day') AS d
     ON CONFLICT (maktab_id, sana) DO UPDATE SET izoh = EXCLUDED.izoh`,
    [chosenSchool(u), from, to, note],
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
