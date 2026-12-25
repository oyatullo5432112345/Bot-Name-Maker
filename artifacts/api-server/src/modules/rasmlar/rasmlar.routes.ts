// Suratlar: har kim o'z profiliga, sinf rahbari o'z sinfiga, rahbariyat maktabidagi har bir sinfga surat qo'yadi.
// Nomaqbul suratni rahbariyat va (o'z sinfida) sinf rahbari olib tashlay oladi.
import { Router, type IRouter, type Request, type RequestHandler } from "express";
import { query, queryOne } from "../../lib/db.js";
import { isRateLimited } from "../../lib/rate-limit.js";
import { Refusal, replyError } from "../../lib/reply-error.js";
import { getAuthUser, MANAGE_ROLES, requireAuth, schoolOf } from "../auth/session.js";
import { IS_HEAD } from "../staff/class-teacher.js";
import { olibTashla, saqla, tayyor, type Tur } from "./ombor.js";

const router: IRouter = Router();
const PROFIL_ENG = 80_000, SINF_ENG = 250_000; // brauzer 320x320 va 960x540 ga kichraytirib yuboradi

interface Kim { tur: "oquvchi" | "xodim"; ega: string; rol: string; id: string; maktab: number | null }

function kim(req: Request): Kim {
  const u = getAuthUser(req.headers.authorization) ?? {};
  const rol = String(u["role"] ?? ""), login = String(u["login"] ?? ""), id = String(u["id"] ?? "");
  const oquvchi = rol === "student";
  // Bosh admin staff jadvalida yo'q, uning surati logini bilan turadi
  const ega = oquvchi || rol === "admin" ? login : id;
  if (!ega) throw new Refusal(403, "Ruxsat yo'q");
  return { tur: oquvchi ? "oquvchi" : "xodim", ega, rol, id, maktab: schoolOf(u) };
}

const amal = (fn: (req: Request, k: Kim) => Promise<unknown>): RequestHandler => async (req, res) => {
  try { res.json(await fn(req, kim(req))); } catch (err) { replyError(res, err); }
};

function tezlik(k: Kim): void {
  if (isRateLimited(`rasm:${k.tur}:${k.ega}`, 20, 60 * 60_000)) throw new Refusal(429, "Juda ko'p urinish. Birozdan keyin qayta urinib ko'ring");
}

/** Sinf shu odamga tegishlimi: rahbariyatga o'z maktabi, sinf rahbariga o'z sinfi */
async function sinfHuquqi(k: Kim, shart: string, qiymat: string): Promise<{ id: string; maktab_id: number }> {
  if (k.rol === "student") throw new Refusal(403, "Ruxsat yo'q");
  const c = await queryOne<{ id: string; maktab_id: number; rahbar: boolean }>(
    `SELECT c.id::text AS id, c.maktab_id, EXISTS (SELECT 1 FROM staff s WHERE s.id::text = $2 AND ${IS_HEAD}) AS rahbar
       FROM classes c WHERE ${shart} LIMIT 1`, [qiymat, k.id]);
  if (!c || (k.maktab !== null && c.maktab_id !== k.maktab)) throw new Refusal(404, "Sinf topilmadi");
  if (!MANAGE_ROLES.includes(k.rol) && !c.rahbar) throw new Refusal(403, "Faqat o'z sinfingizga surat qo'ya olasiz");
  return c;
}

// GET /rasmlar — shu odam ko'ra oladigan suratlar kalitlari. O'quvchi faqat o'z sinfini ko'radi.
router.get("/rasmlar", requireAuth, amal(async (_req, k) => {
  await tayyor;
  const men = await queryOne<{ kalit: string }>("SELECT kalit FROM rasmlar WHERE tur = $1 AND ega = $2", [k.tur, k.ega]);
  const rows = k.maktab === null ? [] : await query<{ tur: Tur; ega: string; kalit: string }>(
    k.rol === "student"
      ? `WITH men AS (SELECT class_name FROM users WHERE login = $2 AND maktab_id = $1)
         SELECT r.tur, r.ega, r.kalit FROM rasmlar r JOIN users u ON u.login = r.ega
          WHERE r.tur = 'oquvchi' AND u.maktab_id = $1 AND u.class_name = (SELECT class_name FROM men)
         UNION ALL
         SELECT r.tur, r.ega, r.kalit FROM rasmlar r JOIN classes c ON c.id::text = r.ega
          WHERE r.tur = 'sinf' AND c.maktab_id = $1 AND c.name = (SELECT class_name FROM men)`
      : "SELECT tur, ega, kalit FROM rasmlar WHERE maktab_id = $1",
    k.rol === "student" ? [k.maktab, k.ega] : [k.maktab]);
  const ol = (tur: Tur) => Object.fromEntries(rows.filter((r) => r.tur === tur).map((r) => [r.ega, r.kalit]));
  return { men: men?.kalit ?? null, oquvchi: ol("oquvchi"), xodim: ol("xodim"), sinf: ol("sinf") };
}));

// GET /rasm/:kalit — <img> sarlavha yubora olmaydi, himoya taxmin qilib bo'lmaydigan kalitda
router.get("/rasm/:kalit", async (req, res): Promise<void> => {
  try {
    await tayyor;
    const r = await queryOne<{ mime: string; data: Buffer }>("SELECT mime, data FROM rasmlar WHERE kalit = $1", [String(req.params["kalit"])]);
    if (!r) { res.status(404).json({ error: "Surat yo'q" }); return; }
    res.setHeader("Content-Type", r.mime);
    res.setHeader("X-Content-Type-Options", "nosniff");
    res.setHeader("Cache-Control", "private, max-age=2592000, immutable");
    res.setHeader("X-Robots-Tag", "noindex");
    res.end(r.data);
  } catch (err) { replyError(res, err); }
});

router.put("/rasmlar/men", requireAuth, amal(async (req, k) => {
  tezlik(k);
  // Hisob hali bormi: eski token bilan o'chirilgan odam surat qoldirmasin
  let maktab = k.maktab;
  if (k.rol === "admin") maktab = null;
  else {
    const bor = await queryOne<{ maktab_id: number }>(k.tur === "oquvchi" ? "SELECT maktab_id FROM users WHERE login = $1" : "SELECT maktab_id FROM staff WHERE id::text = $1", [k.ega]);
    if (!bor) throw new Refusal(404, "Hisob topilmadi");
    maktab = bor.maktab_id;
  }
  return { ok: true, kalit: await saqla(k.tur, k.ega, maktab, req.body, PROFIL_ENG) };
}));
router.delete("/rasmlar/men", requireAuth, amal(async (_req, k) => { await olibTashla(k.tur, k.ega); return { ok: true }; }));

router.put("/rasmlar/sinf/:id", requireAuth, amal(async (req, k) => {
  const c = await sinfHuquqi(k, "c.id::text = $1", String(req.params["id"]));
  tezlik(k);
  return { ok: true, kalit: await saqla("sinf", c.id, c.maktab_id, req.body, SINF_ENG) };
}));
router.delete("/rasmlar/sinf/:id", requireAuth, amal(async (req, k) => {
  await olibTashla("sinf", (await sinfHuquqi(k, "c.id::text = $1", String(req.params["id"]))).id);
  return { ok: true };
}));

router.delete("/rasmlar/oquvchi/:login", requireAuth, amal(async (req, k) => {
  const login = String(req.params["login"]);
  await sinfHuquqi(k, "EXISTS (SELECT 1 FROM users u WHERE u.login = $1 AND u.class_name = c.name AND u.maktab_id = c.maktab_id)", login);
  await olibTashla("oquvchi", login);
  return { ok: true };
}));
router.delete("/rasmlar/xodim/:id", requireAuth, amal(async (req, k) => {
  const id = String(req.params["id"]);
  if (!MANAGE_ROLES.includes(k.rol)) throw new Refusal(403, "Ruxsat yo'q");
  const s = await queryOne<{ maktab_id: number }>("SELECT maktab_id FROM staff WHERE id::text = $1", [id]);
  if (!s || (k.maktab !== null && s.maktab_id !== k.maktab)) throw new Refusal(404, "Xodim topilmadi");
  await olibTashla("xodim", id);
  return { ok: true };
}));

export default router;
