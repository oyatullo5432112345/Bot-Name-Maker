// Sababli kelmaslik arizasi: ota-ona saytdan yoki botdan yuboradi, sinf rahbari yoki rahbariyat tasdiqlaydi.
// Tasdiqlangan kunlar Face ID'dagi "oldindan aytilgan kelmaslik"ka (absence_notices) yoziladi, davomat yozuvlariga tegilmaydi.
import { Router, type IRouter } from "express";
import { inTransaction, query } from "../../lib/db.js";
import { logger } from "../../lib/logger.js";
import { Refusal, replyError } from "../../lib/reply-error.js";
import { holidaysBetween } from "../../lib/tatil.js";
import { CLASS_AND_MANAGE, allow, chosenSchool, isManager, nameOf } from "../faceid/access.js";
import { addDays } from "../faceid/clock.js";
import { KUN, arizaQaytar, arizaYubor, matn, otaOnagaAyt } from "./ariza.js";
import { arizaTayyor } from "./ariza-schema.js";
import { bolaniTop } from "./kalit.js";

const router: IRouter = Router();

// POST /ota-ona/ariza { boshi, oxiri, sabab }
router.post("/ota-ona/ariza", async (req, res): Promise<void> => {
  try {
    await arizaYubor(await bolaniTop(req), req.body ?? {});
    res.json({ ok: true });
  } catch (err) { replyError(res, err); }
});

// POST /ota-ona/ariza/:id/bekor — hali ko'rilmagan arizani ota-ona qaytarib oladi
router.post("/ota-ona/ariza/:id/bekor", async (req, res): Promise<void> => {
  try {
    await arizaQaytar((await bolaniTop(req)).login, req.params["id"]!);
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
  const javob = tasdiq ? "" : matn(req.body?.javob, 300);
  const ariza = await inTransaction(async (tx) => {
    const [a] = await tx<{ login: string; boshi: string; oxiri: string; sabab: string }>(
      `UPDATE kelmaslik_arizalari a SET holat = $1, javob = $2, qaror_kim = $3, qaror_vaqti = NOW()
         FROM users o WHERE a.id::text = $4 AND a.maktab_id = $5 AND a.holat = 'kutilmoqda' AND o.login = a.login AND o.maktab_id = $5 AND ($6::text IS NULL OR o.class_name = $6)
        RETURNING a.login, ${KUN}, a.sabab`,
      [tasdiq ? "tasdiqlandi" : "rad", javob, nameOf(u), req.params["id"], mid, isManager(u) ? null : String(u.class_name ?? "")]);
    if (!a) throw new Refusal(404, "Ariza topilmadi yoki allaqachon ko'rib chiqilgan");
    if (!tasdiq) return a;
    const tatil = await holidaysBetween(mid, a.boshi, a.oxiri);
    for (let d = a.boshi; d <= a.oxiri; d = addDays(d, 1)) {
      if (tatil.has(d) || new Date(d).getUTCDay() === 0) continue;
      await tx(
        `INSERT INTO absence_notices (student_login, date, reason, created_by, maktab_id) VALUES ($1, $2::date, $3, $4, $5)
         ON CONFLICT (student_login, date) DO UPDATE SET reason = EXCLUDED.reason, created_by = EXCLUDED.created_by`, [a.login, d, a.sabab, nameOf(u), mid]);
    }
    return a;
  });
  void otaOnagaAyt(ariza, tasdiq, javob).catch((err) => logger.warn({ err }, "Ariza javobi ota-onaning Telegramiga ketmadi"));
  return { ok: true };
}));

export default router;
