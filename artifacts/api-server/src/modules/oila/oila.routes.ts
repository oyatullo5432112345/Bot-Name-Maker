// Qarindoshlar: takliflarni tasdiqlash, oilani tahrirlash va bitta telefonda farzandlar hisobiga o'tish.
// Bog'lashni faqat rahbariyat va sinf rahbari qiladi: bog'langan o'quvchilar bir-birining hisobiga parolsiz o'ta oladi.
import { Router, type IRouter, type Request, type RequestHandler } from "express";
import { LoginResponse } from "@workspace/api-zod";
import { inTransaction, query, queryOne } from "../../lib/db.js";
import { ismTozala } from "../../lib/ism.js";
import { isRateLimited } from "../../lib/rate-limit.js";
import { Refusal, replyError } from "../../lib/reply-error.js";
import { studentByLogin, studentPayload } from "../auth/account.js";
import { createSessionToken, requireAuth } from "../auth/session.js";
import { IS_HEAD } from "../staff/class-teacher.js";
import { egaTop, kim, rahbar, type Kim } from "../varaqa/ombor.js";
import { ALOQALAR, birlashtir, oilasi, takliflar, tayyor, type Shaxs, type ShaxsTuri } from "./ombor.js";

const router: IRouter = Router();
const amal = (fn: (req: Request, k: Kim) => Promise<unknown>): RequestHandler => async (req, res) => {
  try { await tayyor; res.setHeader("Cache-Control", "no-store"); res.json(await fn(req, kim(req))); } catch (err) { replyError(res, err); }
};

/** Kim bog'lay oladi: rahbariyat butun maktabda, sinf rahbari o'z sinfi qatnashgan oilada */
async function huquq(k: Kim): Promise<{ mid: number; sinf: string | null }> {
  if (rahbar(k)) {
    if (k.maktab === null) throw new Refusal(400, "Avval maktabni tanlang");
    return { mid: k.maktab, sinf: null };
  }
  const c = k.rol === "student" ? null : await queryOne<{ name: string; maktab_id: number }>(
    `SELECT c.name, c.maktab_id FROM staff s JOIN classes c ON ${IS_HEAD} WHERE s.id::text = $1 LIMIT 1`, [k.id]);
  if (!c) throw new Refusal(403, "Ruxsat yo'q");
  return { mid: c.maktab_id, sinf: c.name };
}

router.get("/oila/takliflar", requireAuth, amal(async (_req, k) => {
  const h = await huquq(k);
  return (await takliflar(h.mid)).filter((t) => !h.sinf || t.azolar.some((a) => a.tur === "oquvchi" && a.izoh === h.sinf));
}));

/** Taklif kaliti orqali olinadi: mijoz yuborgan ro'yxatga ishonilmaydi */
async function taklifTop(k: Kim, kalit: unknown) {
  const h = await huquq(k);
  const t = (await takliflar(h.mid)).find((x) => x.kalit === kalit && (!h.sinf || x.azolar.some((a) => a.tur === "oquvchi" && a.izoh === h.sinf)));
  if (!t) throw new Refusal(404, "Bu taklif endi yo'q");
  return t;
}
router.post("/oila/tasdiq", requireAuth, amal(async (req, k) => {
  const t = await taklifTop(k, req.body?.kalit);
  // Belgidan olingan odam qo'shilmaydi
  const tanlangan: unknown = req.body?.ids;
  const azolar = Array.isArray(tanlangan) ? t.azolar.filter((a) => tanlangan.includes(a.id)) : t.azolar;
  if (azolar.length < 2) throw new Refusal(400, "Kamida ikki kishini tanlang");
  await inTransaction((db) => birlashtir(db, azolar, k.login));
  return { ok: true };
}));
router.post("/oila/rad", requireAuth, amal(async (req, k) => {
  const t = await taklifTop(k, req.body?.kalit);
  await query("INSERT INTO oila_rad (kalit, kim) VALUES ($1, $2) ON CONFLICT DO NOTHING", [t.kalit, k.login]);
  return { ok: true };
}));

const tahrirlaydi = (k: Kim, e: { ozi: boolean }) => rahbar(k) || !e.ozi;

router.get("/oila", requireAuth, amal(async (req, k) => {
  const e = await egaTop(k, req.query).catch((err: unknown) => { if (err instanceof Refusal && !Object.keys(req.query).length) return null; throw err; });
  if (!e) return { azolar: [], tahrir: false, aloqalar: [] };
  const tahrir = tahrirlaydi(k, e);
  return {
    tahrir, aloqalar: tahrir ? ALOQALAR : [],
    azolar: (await oilasi(e.id)).filter((a) => a.shaxs !== e.id).map(({ shaxs: _s, login, ...a }) => ({ ...a, kirish: e.ozi && a.tur === "oquvchi" && !!login })),
  };
}));

router.get("/oila/izla", requireAuth, amal(async (req, k) => {
  const { mid } = await huquq(k);
  const q = String(req.query["q"] ?? "").trim().toLowerCase().replace(/[%_\\]/g, "");
  if (q.length < 3) return [];
  return query(
    `SELECT * FROM (SELECT 'oquvchi' AS tur, id::text AS id, full_name AS ism, class_name AS izoh FROM users WHERE maktab_id = $1
       UNION ALL SELECT 'xodim', id::text, full_name, 'Xodim' FROM staff WHERE maktab_id = $1 AND role <> 'admin') x
      WHERE lower(ism) LIKE '%' || $2 || '%' ORDER BY ism LIMIT 12`, [mid, q]);
}));

router.post("/oila/azo", requireAuth, amal(async (req, k) => {
  const e = await egaTop(k, req.query);
  if (!tahrirlaydi(k, e)) throw new Refusal(403, "Qarindoshni sinf rahbari yoki rahbariyat qo'shadi");
  const { mid } = await huquq(k);
  const b = (req.body ?? {}) as Record<string, unknown>;
  const aloqa = String(b["aloqa"] ?? "");
  if (!ALOQALAR.includes(aloqa)) throw new Refusal(400, "Kim bo'lishini tanlang");
  const men: Shaxs = { tur: e.egasi, id: e.id, aloqa: e.egasi === "oquvchi" ? "Farzand" : "" };
  if (b["shaxs"]) {
    const id = String(b["shaxs"]), tur: ShaxsTuri = b["tur"] === "xodim" ? "xodim" : "oquvchi";
    if (id === e.id) throw new Refusal(400, "Boshqa odamni tanlang");
    if (!(await queryOne(`SELECT 1 FROM ${tur === "xodim" ? "staff" : "users"} WHERE id::text = $1 AND maktab_id = $2`, [id, mid]))) throw new Refusal(404, "Bu odam topilmadi");
    await inTransaction((db) => birlashtir(db, [men, { tur, id, aloqa }], k.login));
  } else {
    const ism = ismTozala(b["ism"]).slice(0, 120), telefon = String(b["telefon"] ?? "").replace(/[^\d+]/g, "").slice(0, 16);
    if (ism.length < 3) throw new Refusal(400, "Ismini yozing");
    if (telefon && telefon.replace(/\D/g, "").length < 9) throw new Refusal(400, "Telefon raqami to'liq emas");
    await inTransaction(async (db) => {
      const oila = await birlashtir(db, [men], k.login);
      await db("INSERT INTO oila_azolari (oila, tur, ism, telefon, aloqa, kim) VALUES ($1, 'tashqi', $2, $3, $4, $5)", [oila, ism, telefon, aloqa, k.login]);
    });
  }
  return { ok: true };
}));

router.delete("/oila/azo/:id", requireAuth, amal(async (req, k) => {
  const e = await egaTop(k, req.query);
  if (!tahrirlaydi(k, e)) throw new Refusal(403, "Ruxsat yo'q");
  const r = await queryOne(
    `UPDATE oila_azolari SET ochirildi = NOW() WHERE id::text = $1 AND ochirildi IS NULL
        AND oila = (SELECT oila FROM oila_azolari WHERE shaxs::text = $2 AND ochirildi IS NULL) RETURNING id`, [req.params["id"], e.id]);
  if (!r) throw new Refusal(404, "Topilmadi");
  return { ok: true };
}));

// Bitta telefonda farzandlar hisobiga o'tish. Faqat o'quvchi hisobiga: xodimnikiga doim o'z paroli bilan kiriladi.
router.post("/oila/almash", requireAuth, amal(async (req, k) => {
  if (isRateLimited(`oila:${k.login}`, 30, 10 * 60_000)) throw new Refusal(429, "Juda ko'p urinish. Birozdan keyin qayta urinib ko'ring");
  const e = await egaTop(k, {});
  const a = (await oilasi(e.id)).find((x) => x.id === req.body?.id && x.shaxs !== e.id && x.tur === "oquvchi" && x.login);
  const u = a && await studentByLogin(a.login!);
  if (!u) throw new Refusal(404, "Bu hisobga o'tib bo'lmaydi");
  const payload = await studentPayload(u);
  return LoginResponse.parse({ ...payload, token: createSessionToken(payload) });
}));

export default router;
