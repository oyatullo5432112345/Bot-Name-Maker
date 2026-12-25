// O'quv yili sahifasi: nima o'zgarishini ko'rish, qo'lda o'tkazish, ortga qaytarish va kollejga chiqadiganlarni belgilash.
import { Router, type IRouter, type Request } from "express";
import { query, queryOne } from "../../lib/db.js";
import { Refusal, replyError } from "../../lib/reply-error.js";
import { uzToday } from "../../lib/tatil.js";
import { getAuthUser, requireAuth, requireManager, schoolOf } from "../auth/session.js";
import { kim, rahbar } from "../varaqa/ombor.js";
import { IS_HEAD } from "../staff/class-teacher.js";
import { avtoSana, korib, otgan, otkaz, qaytar, tayyor, yangiYil } from "./otish.js";

const router: IRouter = Router();

function maktab(req: Request): number {
  const mid = schoolOf(getAuthUser(req.headers.authorization));
  if (mid === null) throw new Refusal(400, "Avval maktabni tanlang");
  return mid;
}

router.get("/oquv-yili", requireManager, async (req, res): Promise<void> => {
  try {
    await tayyor;
    const mid = maktab(req), yil = yangiYil(), otdi = await otgan(mid, yil);
    res.json({ yil, avto: avtoSana(yil), otdi, ochiq: !otdi && uzToday() >= `${yil}-06-01`, reja: otdi ? null : await korib(mid, yil) });
  } catch (err) { replyError(res, err); }
});

router.post("/oquv-yili/otkaz", requireManager, async (req, res): Promise<void> => {
  try {
    const mid = maktab(req), yil = yangiYil();
    if (uzToday() < `${yil}-06-01`) throw new Refusal(400, `Yangi o'quv yiliga ${yil}-yil iyundan boshlab o'tiladi`);
    res.json(await otkaz(mid, yil, kim(req).ism));
  } catch (err) { replyError(res, err); }
});

router.post("/oquv-yili/qaytar", requireManager, async (req, res): Promise<void> => {
  try { await qaytar(maktab(req), yangiYil()); res.json({ ok: true }); } catch (err) { replyError(res, err); }
});

// 9-sinfdan kollej yoki litseyga chiqadiganlar: sinf rahbari o'z sinfida, rahbariyat maktabida belgilaydi
router.get("/oquv-yili/kollej", requireAuth, async (req, res): Promise<void> => {
  try {
    await tayyor;
    const k = kim(req);
    if (k.rol === "student") throw new Refusal(403, "Ruxsat yo'q");
    res.json((await query<{ login: string }>("SELECT u.login FROM kollej_belgi b JOIN users u ON u.id = b.user_id WHERE b.oquv_yili = $1 AND ($2::int IS NULL OR u.maktab_id = $2)", [yangiYil(), k.maktab])).map((r) => r.login));
  } catch (err) { replyError(res, err); }
});

router.put("/oquv-yili/kollej", requireAuth, async (req, res): Promise<void> => {
  try {
    await tayyor;
    const k = kim(req), b = (req.body ?? {}) as { login?: unknown; chiqadi?: unknown };
    const o = k.rol === "student" ? null : await queryOne<{ id: string; maktab_id: number; class_name: string }>(
      "SELECT id, maktab_id, class_name FROM users WHERE login = $1 AND ($2::int IS NULL OR maktab_id = $2)", [String(b.login ?? ""), k.maktab]);
    const mumkin = o && (rahbar(k) || await queryOne(`SELECT 1 FROM staff s JOIN classes c ON ${IS_HEAD} WHERE s.id::text = $1 AND c.maktab_id = $2 AND c.name = $3`, [k.id, o.maktab_id, o.class_name]));
    if (!mumkin) throw new Refusal(404, "O'quvchi topilmadi");
    if (!/^\s*9(?!\d)/.test(o.class_name)) throw new Refusal(400, "Faqat 9-sinf o'quvchisi belgilanadi");
    if (b.chiqadi) await query("INSERT INTO kollej_belgi (user_id, oquv_yili, kim) VALUES ($1, $2, $3) ON CONFLICT (user_id) DO UPDATE SET oquv_yili = EXCLUDED.oquv_yili, kim = EXCLUDED.kim, vaqt = NOW()", [o.id, yangiYil(), k.login]);
    else await query("UPDATE kollej_belgi SET oquv_yili = 0, kim = $2, vaqt = NOW() WHERE user_id = $1", [o.id, k.login]);
    res.json({ ok: true });
  } catch (err) { replyError(res, err); }
});

export default router;
