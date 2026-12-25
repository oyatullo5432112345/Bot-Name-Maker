// Bazadagi har xil yozilgan familya va ismlarni bitta tartibga keltirish (KATTA harf, kirill, turli tutuq belgisi).
import { Router, type IRouter, type Request } from "express";
import { query } from "../../lib/db.js";
import { ismTozala } from "../../lib/ism.js";
import { replyError } from "../../lib/reply-error.js";
import { getAuthUser, requireManager, schoolOf } from "../auth/session.js";
import { royxatTayyor } from "./royxat.js";

const router: IRouter = Router();
interface Tuzatish { tur: "oquvchi" | "xodim"; login: string; eski: string; yangi: string }

/** Yozuvi tartibga kelmagan ismlar: o'z maktabi, maktab tanlamagan bosh adminga hammasi */
async function kerakli(req: Request): Promise<Tuzatish[]> {
  await royxatTayyor;
  const rows = await query<{ tur: Tuzatish["tur"]; login: string; eski: string }>(
    `SELECT 'oquvchi' AS tur, login, full_name AS eski FROM users WHERE ($1::int IS NULL OR maktab_id = $1)
     UNION ALL SELECT 'xodim', login, full_name FROM staff WHERE ($1::int IS NULL OR maktab_id = $1) AND role <> 'admin'`,
    [schoolOf(getAuthUser(req.headers.authorization))]);
  // Qavs yoki raqam bo'lsa ism yonida izoh bor: odam o'zi ko'rib tuzatadi
  return rows.filter((r) => !/[()\\/\d]/.test(r.eski)).map((r) => ({ ...r, yangi: ismTozala(r.eski) })).filter((r) => r.yangi && r.yangi !== r.eski);
}

router.get("/ismlar/tartib", requireManager, async (req, res): Promise<void> => {
  try {
    const r = await kerakli(req);
    // Namunada eng ko'p o'zgaradiganlari (kirill va boshqa harflar) oldin turadi
    const farq = (x: Tuzatish) => (x.eski.toLowerCase() === x.yangi.toLowerCase() ? 1 : 0);
    res.json({ soni: r.length, namuna: [...r].sort((a, b) => farq(a) - farq(b)).slice(0, 12).map(({ eski, yangi }) => ({ eski, yangi })) });
  } catch (err) { replyError(res, err); }
});

router.post("/ismlar/tartib", requireManager, async (req, res): Promise<void> => {
  try {
    const r = await kerakli(req);
    const kim = String(getAuthUser(req.headers.authorization)!["login"] ?? "");
    // Bitta so'rov: eski yozuv saqlanadi va shu orada boshqa birov o'zgartirgan ism tegilmay qoladi
    if (r.length) await query(
      `WITH t AS (SELECT * FROM unnest($1::text[], $2::text[], $3::text[], $4::text[]) AS t(tur, login, eski, yangi)),
            o AS (UPDATE users u SET full_name = t.yangi FROM t WHERE t.tur = 'oquvchi' AND u.login = t.login AND u.full_name = t.eski RETURNING t.*),
            x AS (UPDATE staff s SET full_name = t.yangi FROM t WHERE t.tur = 'xodim' AND s.login = t.login AND s.full_name = t.eski RETURNING t.*)
       INSERT INTO ism_tuzatishlar (tur, login, eski, yangi, kim) SELECT tur, login, eski, yangi, $5 FROM (SELECT * FROM o UNION ALL SELECT * FROM x) h`,
      [r.map((x) => x.tur), r.map((x) => x.login), r.map((x) => x.eski), r.map((x) => x.yangi), kim]);
    res.json({ soni: r.length });
  } catch (err) { replyError(res, err); }
});

export default router;
