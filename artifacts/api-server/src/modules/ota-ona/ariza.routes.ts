// Sababli kelmaslik arizasi: ota-ona yuboradi, sinf rahbari yoki rahbariyat tasdiqlaydi.
// Tasdiqlangan kunlar Face ID'dagi "oldindan aytilgan kelmaslik"ka (absence_notices) yoziladi, davomat yozuvlariga tegilmaydi.
import { Router, type IRouter } from "express";
import { inTransaction, query, queryOne } from "../../lib/db.js";
import { logger } from "../../lib/logger.js";
import { notifyUser } from "../../lib/notify.js";
import { Refusal, replyError } from "../../lib/reply-error.js";
import { holidaysBetween } from "../../lib/tatil.js";
import { uzDateStr } from "../../lib/tg-shared.js";
import { CLASS_AND_MANAGE, allow, chosenSchool, isManager, nameOf } from "../faceid/access.js";
import { DATE_RE, addDays, dotDate } from "../faceid/clock.js";
import { IS_HEAD } from "../staff/class-teacher.js";
import { arizaTayyor } from "./ariza-schema.js";
import { bolaniTop, type Bola } from "./kalit.js";

const router: IRouter = Router();
const KUN = "to_char(a.boshi, 'YYYY-MM-DD') AS boshi, to_char(a.oxiri, 'YYYY-MM-DD') AS oxiri";
const MAX_KUN = 14;
const matn = (v: unknown, uzunlik: number) => String(v ?? "").trim().slice(0, uzunlik);

/** Bolaning oxirgi arizalari (ota-ona sahifasi uchun) */
export async function bolaArizalari(login: string) {
  await arizaTayyor;
  return query(
    `SELECT a.id, ${KUN}, a.sabab, a.holat, a.javob FROM kelmaslik_arizalari a
      WHERE a.login = $1 AND a.holat <> 'bekor' AND a.yuborildi > NOW() - INTERVAL '30 days' ORDER BY a.yuborildi DESC LIMIT 10`, [login]);
}

/** Sinf rahbariga Telegram xabari. Yetib bormasa ham ariza saytda turadi */
async function rahbargaAyt(b: Bola, boshi: string, oxiri: string): Promise<void> {
  const r = await queryOne<{ telegram_id: number | null }>(
    `SELECT s.telegram_id FROM classes c JOIN staff s ON ${IS_HEAD} WHERE c.maktab_id = $1 AND c.name = $2 AND s.telegram_id IS NOT NULL LIMIT 1`, [b.maktab_id, b.class_name]);
  const kun = boshi === oxiri ? dotDate(boshi) : `${dotDate(boshi)} – ${dotDate(oxiri)}`;
  await notifyUser(r?.telegram_id, `📝 Ota-onadan ariza: ${b.full_name.replace(/[_*`[\]]/g, "")}, ${b.class_name}, ${kun}.\nSaytda Face ID → So'rovlar bo'limida tasdiqlang.`);
}

// POST /ota-ona/ariza { boshi, oxiri, sabab }
router.post("/ota-ona/ariza", async (req, res): Promise<void> => {
  try {
    const b = await bolaniTop(req);
    const { boshi, oxiri } = (req.body ?? {}) as { boshi?: string; oxiri?: string };
    const sabab = matn(req.body?.sabab, 300), bugun = uzDateStr();
    const sana = (d: unknown): d is string => typeof d === "string" && DATE_RE.test(d) && !Number.isNaN(Date.parse(d));
    if (!sana(boshi) || !sana(oxiri) || oxiri < boshi) throw new Refusal(400, "Kunlarni to'g'ri tanlang");
    if (sabab.length < 3) throw new Refusal(400, "Sababini yozing");
    if (boshi < addDays(bugun, -3)) throw new Refusal(400, "Ariza faqat oxirgi 3 kun va undan keyingi kunlar uchun");
    if (oxiri > addDays(bugun, 30)) throw new Refusal(400, "Ariza bir oydan uzoq kunga bo'lmasin");
    if (oxiri > addDays(boshi, MAX_KUN - 1)) throw new Refusal(400, `Bitta ariza ${MAX_KUN} kundan oshmasin. Uzoqroq bo'lsa, sinf rahbari bilan gaplashing.`);
    await arizaTayyor;
    await inTransaction(async (tx) => {
      await tx("SELECT pg_advisory_xact_lock(hashtext('ariza:' || $1))", [b.login]);
      const [n] = await tx<{ kesishgan: number; kunlik: number }>(
        `SELECT COUNT(*) FILTER (WHERE holat IN ('kutilmoqda', 'tasdiqlandi') AND boshi <= $3::date AND oxiri >= $2::date)::int AS kesishgan,
                COUNT(*) FILTER (WHERE yuborildi > NOW() - INTERVAL '1 day')::int AS kunlik FROM kelmaslik_arizalari WHERE login = $1`, [b.login, boshi, oxiri]);
      if (n!.kesishgan) throw new Refusal(409, "Bu kunlar uchun ariza allaqachon yuborilgan");
      if (n!.kunlik >= 5) throw new Refusal(429, "Bugun juda ko'p ariza yuborildi. Sinf rahbari bilan gaplashing.");
      await tx("INSERT INTO kelmaslik_arizalari (login, maktab_id, boshi, oxiri, sabab) VALUES ($1, $2, $3::date, $4::date, $5)", [b.login, b.maktab_id, boshi, oxiri, sabab]);
    });
    res.json({ ok: true });
    void rahbargaAyt(b, boshi, oxiri).catch((err) => logger.warn({ err }, "Ariza haqida sinf rahbariga xabar ketmadi"));
  } catch (err) { replyError(res, err); }
});

// POST /ota-ona/ariza/:id/bekor — hali ko'rilmagan arizani ota-ona qaytarib oladi
router.post("/ota-ona/ariza/:id/bekor", async (req, res): Promise<void> => {
  try {
    const b = await bolaniTop(req);
    await arizaTayyor;
    const r = await queryOne("UPDATE kelmaslik_arizalari SET holat = 'bekor' WHERE id::text = $1 AND login = $2 AND holat = 'kutilmoqda' RETURNING id", [req.params["id"], b.login]);
    if (!r) throw new Refusal(404, "Ariza topilmadi yoki allaqachon ko'rib chiqilgan");
    res.json({ ok: true });
  } catch (err) { replyError(res, err); }
});

// GET /arizalar — kutayotganlari va oxirgi 14 kunda ko'rilganlari. Sinf rahbari faqat o'z sinfinikini ko'radi
router.get("/arizalar", allow(CLASS_AND_MANAGE, async (u) => {
  await arizaTayyor;
  return { arizalar: await query(
    `SELECT a.id, o.full_name AS ism, o.class_name AS sinf, ${KUN}, a.sabab, a.holat, a.javob, a.qaror_kim
       FROM kelmaslik_arizalari a JOIN users o ON o.login = a.login
      WHERE a.maktab_id = $1 AND o.maktab_id = $1 AND ($2::text IS NULL OR o.class_name = $2)
        AND (a.holat = 'kutilmoqda' OR (a.holat <> 'bekor' AND a.qaror_vaqti > NOW() - INTERVAL '14 days'))
      ORDER BY (a.holat = 'kutilmoqda') DESC, a.yuborildi DESC LIMIT 200`,
    [chosenSchool(u), isManager(u) ? null : String(u.class_name ?? "")]) };
}));

// POST /arizalar/:id/qaror { tasdiq: boolean, javob? }
router.post("/arizalar/:id/qaror", allow(CLASS_AND_MANAGE, async (u, req) => {
  const tasdiq = req.body?.tasdiq === true, mid = chosenSchool(u);
  await arizaTayyor;
  await inTransaction(async (tx) => {
    const [a] = await tx<{ login: string; boshi: string; oxiri: string; sabab: string }>(
      `UPDATE kelmaslik_arizalari a SET holat = $1, javob = $2, qaror_kim = $3, qaror_vaqti = NOW()
         FROM users o WHERE a.id::text = $4 AND a.maktab_id = $5 AND a.holat = 'kutilmoqda' AND o.login = a.login AND o.maktab_id = $5 AND ($6::text IS NULL OR o.class_name = $6)
        RETURNING a.login, ${KUN}, a.sabab`,
      [tasdiq ? "tasdiqlandi" : "rad", tasdiq ? "" : matn(req.body?.javob, 300), nameOf(u), req.params["id"], mid, isManager(u) ? null : String(u.class_name ?? "")]);
    if (!a) throw new Refusal(404, "Ariza topilmadi yoki allaqachon ko'rib chiqilgan");
    if (!tasdiq) return;
    const tatil = await holidaysBetween(mid, a.boshi, a.oxiri);
    for (let d = a.boshi; d <= a.oxiri; d = addDays(d, 1)) {
      if (tatil.has(d) || new Date(d).getUTCDay() === 0) continue;
      await tx(
        `INSERT INTO absence_notices (student_login, date, reason, created_by, maktab_id) VALUES ($1, $2::date, $3, $4, $5)
         ON CONFLICT (student_login, date) DO UPDATE SET reason = EXCLUDED.reason, created_by = EXCLUDED.created_by`, [a.login, d, a.sabab, nameOf(u), mid]);
    }
  });
  return { ok: true };
}));

export default router;
