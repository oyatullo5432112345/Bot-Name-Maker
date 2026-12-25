// O'quv markazlari: ota-ona kurs qo'shadi, maktab va o'quvchi ko'radi, admin markaz va kalitni boshqaradi, markaz keldi-ketdi yuboradi.
import { randomInt } from "node:crypto";
import { Router, type IRouter, type Request, type RequestHandler, type Response } from "express";
import { z } from "zod";
import { query, queryOne } from "../../lib/db.js";
import { isoUtc } from "../../lib/iso-utc.js";
import { isRateLimited } from "../../lib/rate-limit.js";
import { Refusal, replyError } from "../../lib/reply-error.js";
import { isUuid } from "../../lib/uuid.js";
import { TIME_RE } from "../faceid/clock.js";
import { CLASS_AND_MANAGE, allow, chosenSchool, isManager } from "../faceid/access.js";
import { ichida } from "../joylashuv/nuqta.js";
import { bolaniTop } from "../ota-ona/kalit.js";
import { tokenHash, yangiToken } from "../turniket/token.js";
import { hodisaOqi, hodisaYoz, kurslar, kursTekshiruvi } from "./kurslar.js";
import { markazTayyor } from "./schema.js";

const router: IRouter = Router();
kursTekshiruvi();
const xatoli = (f: (req: Request, res: Response) => Promise<unknown>): RequestHandler => async (req, res) => {
  try { res.set("Cache-Control", "no-store").json(await f(req, res)); } catch (err) { replyError(res, err); }
};
function oqi<T>(s: z.ZodType<T, z.ZodTypeDef, unknown>, body: unknown): T {
  const r = s.safeParse(body ?? {});
  if (!r.success) throw new Refusal(400, r.error.issues[0]?.message ?? "Ma'lumot to'liq emas");
  return r.data;
}

// ── Ota-ona
const KOP = 6;
const KursBody = z.object({
  markaz_id: z.string().refine(isUuid, "O'quv markazini tanlang"),
  fan: z.string().trim().min(2, "Fanni yozing").max(60),
  kunlar: z.array(z.number().int().min(0).max(6)).min(1, "Dars kunlarini tanlang").max(7),
  boshlanish: z.string().regex(TIME_RE, "Dars vaqtini yozing"), tugash: z.string().regex(TIME_RE, "Dars vaqtini yozing"),
}).refine((b) => b.tugash > b.boshlanish, "Dars tugashi boshlanishidan keyin bo'lsin");

router.get("/ota-ona/kurslar", xatoli(async (req) => {
  const bola = await bolaniTop(req);
  const [k, markazlar] = await Promise.all([
    kurslar("y.login = $1", [bola.login]),
    markazTayyor.then(() => query("SELECT id, nom, manzil FROM oquv_markazlar WHERE faol ORDER BY nom")),
  ]);
  return { kurslar: k.map(({ login: _, ...x }) => x), markazlar };
}));
router.post("/ota-ona/kurslar", xatoli(async (req) => {
  const bola = await bolaniTop(req), b = oqi(KursBody, req.body);
  await markazTayyor;
  if (!(await queryOne("SELECT 1 FROM oquv_markazlar WHERE id = $1 AND faol", [b.markaz_id]))) throw new Refusal(404, "O'quv markazi topilmadi");
  const bor = await query("SELECT id FROM kurs_yozilish WHERE login = $1 AND bekor IS NULL", [bola.login]);
  if (bor.length >= KOP) throw new Refusal(409, `Ko'pi bilan ${KOP} ta kurs qo'shiladi`);
  if (isRateLimited(`kurs:${bola.login}`, 20, 60 * 60_000)) throw new Refusal(429, "Juda ko'p urinish. Birozdan keyin qayta urining");
  for (let i = 0; i < 8; i++) {
    const kod = String(randomInt(100_000, 1_000_000));
    const [r] = await query("INSERT INTO kurs_yozilish (markaz_id, login, kod, fan, kunlar, boshlanish, tugash) VALUES ($1, $2, $3, $4, $5, $6, $7) ON CONFLICT (markaz_id, kod) DO NOTHING RETURNING id",
      [b.markaz_id, bola.login, kod, b.fan, [...new Set(b.kunlar)], b.boshlanish, b.tugash]);
    if (r) return { ok: true, kod };
  }
  throw new Refusal(503, "Saqlanmadi, qayta urinib ko'ring");
}));
router.post("/ota-ona/kurslar/:id/bekor", xatoli(async (req) => {
  const bola = await bolaniTop(req), id = String(req.params["id"]);
  const r = isUuid(id) ? await query("UPDATE kurs_yozilish SET bekor = NOW() WHERE id = $1 AND login = $2 AND bekor IS NULL RETURNING id", [id, bola.login]) : [];
  if (!r.length) throw new Refusal(404, "Kurs topilmadi");
  return { ok: true };
}));

// ── Maktab: o'quvchi o'zinikini, sinf rahbari o'z sinfini, rahbariyat maktabni ko'radi
router.get("/oquv-markaz/bugun", allow([...CLASS_AND_MANAGE, "student"], async (u) => {
  if (u.role === "student") return (await kurslar("y.login = $1", [u.login])).map(({ login: _, ...k }) => k);
  const mid = chosenSchool(u), sinf = isManager(u) ? null : String(u.class_name ?? "");
  // Kod markaz uchun, maktab xodimiga kerak emas
  return (await kurslar("u.maktab_id = $1 AND ($2::text IS NULL OR u.class_name = $2)", [mid, sinf])).map(({ login: _, kod: __, ...k }) => k);
}));

// ── Admin
const MarkazBody = z.object({
  nom: z.string().trim().min(2, "Markaz nomini yozing").max(80), manzil: z.string().trim().max(200).default(""), telefon: z.string().trim().max(40).default(""),
  platforma: z.string().trim().max(60).default(""), lat: z.number().nullable().default(null), lng: z.number().nullable().default(null), faol: z.boolean().default(true),
}).refine((b) => (b.lat === null && b.lng === null) || (b.lat !== null && b.lng !== null && ichida({ lat: b.lat, lng: b.lng })), "Joy O'zbekiston xaritasida belgilanmagan");
const admin = ["admin"];
const markazId = (req: Request) => { const id = String(req.params["id"]); if (!isUuid(id)) throw new Refusal(404, "Markaz topilmadi"); return id; };
router.get("/admin/oquv-markazlar", allow(admin, async () => {
  await markazTayyor;
  return query(`SELECT m.id, m.nom, m.manzil, m.telefon, m.platforma, m.lat, m.lng, m.faol, m.token_hash IS NOT NULL AS kalit, ${isoUtc("m.signal")} AS signal,
      (SELECT COUNT(*)::int FROM kurs_yozilish y WHERE y.markaz_id = m.id AND y.bekor IS NULL) AS oquvchi FROM oquv_markazlar m ORDER BY m.faol DESC, m.nom`);
}));
router.post("/admin/oquv-markazlar", allow(admin, async (_u, req) => {
  const b = oqi(MarkazBody, req.body);
  await markazTayyor;
  const [r] = await query("INSERT INTO oquv_markazlar (nom, manzil, telefon, platforma, lat, lng, faol) VALUES ($1, $2, $3, $4, $5, $6, $7) RETURNING id", [b.nom, b.manzil, b.telefon, b.platforma, b.lat, b.lng, b.faol]);
  return r;
}));
router.put("/admin/oquv-markazlar/:id", allow(admin, async (_u, req) => {
  const id = markazId(req), b = oqi(MarkazBody, req.body);
  const r = await query("UPDATE oquv_markazlar SET nom = $2, manzil = $3, telefon = $4, platforma = $5, lat = $6, lng = $7, faol = $8 WHERE id = $1 RETURNING id", [id, b.nom, b.manzil, b.telefon, b.platforma, b.lat, b.lng, b.faol]);
  if (!r.length) throw new Refusal(404, "Markaz topilmadi");
  return { ok: true };
}));
// Kalit faqat shu javobda ko'rinadi. Yangisi berilsa, eskisi ishlamay qoladi
router.post("/admin/oquv-markazlar/:id/kalit", allow(admin, async (_u, req) => {
  const kalit = yangiToken(), r = await query("UPDATE oquv_markazlar SET token_hash = $2 WHERE id = $1 RETURNING id", [markazId(req), tokenHash(kalit)]);
  if (!r.length) throw new Refusal(404, "Markaz topilmadi");
  return { kalit };
}));

// ── Markaz (tashqi platforma yoki markaz xodimi): Authorization: Bearer <kalit>
async function markazniTop(req: Request) {
  const k = /^Bearer (\S{20,100})$/i.exec(req.headers.authorization ?? "")?.[1];
  await markazTayyor;
  const m = k ? await queryOne<{ id: string; nom: string }>("UPDATE oquv_markazlar SET signal = NOW() WHERE token_hash = $1 AND faol RETURNING id, nom", [tokenHash(k)]) : null;
  if (!m) throw new Refusal(401, "Markaz kaliti noto'g'ri");
  return m;
}
router.get("/markaz/oquvchilar", xatoli(async (req) => {
  const m = await markazniTop(req);
  return { markaz: m.nom, oquvchilar: (await kurslar("y.markaz_id = $1", [m.id])).map((k) => ({ kod: k.kod, ism: k.ism, sinf: k.sinf, fan: k.fan, kunlar: k.kunlar, boshlanish: k.boshlanish, tugash: k.tugash, keldi: k.keldi, ketdi: k.ketdi, holat: k.holat })) };
}));
router.post("/markaz/hodisa", xatoli(async (req) => {
  const m = await markazniTop(req), b = (req.body ?? {}) as { hodisalar?: unknown };
  if (!Array.isArray(b.hodisalar)) return { ok: true, natija: await hodisaYoz(m, hodisaOqi(b)) };
  if (b.hodisalar.length > 500) throw new Refusal(400, "Bir so'rovda ko'pi bilan 500 ta hodisa");
  const natijalar: { ok: boolean; natija?: string; xato?: string }[] = [];
  for (const x of b.hodisalar) {
    try { natijalar.push({ ok: true, natija: await hodisaYoz(m, hodisaOqi(x)) }); }
    catch (err) { if (!(err instanceof Refusal)) throw err; natijalar.push({ ok: false, xato: err.message }); }
  }
  return { ok: natijalar.every((n) => n.ok), natijalar };
}));

export default router;
