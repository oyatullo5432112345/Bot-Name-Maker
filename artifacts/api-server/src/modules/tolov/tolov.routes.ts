// To'lov: o'quvchi va ota-ona o'zi uchun, sinf rahbari o'z sinfi uchun, rahbariyat maktabi uchun. Boshlash va narx faqat bosh adminda.
import { Router, type IRouter, type Request, type Response } from "express";
import { inTransaction, query, queryOne } from "../../lib/db.js";
import { isRateLimited } from "../../lib/rate-limit.js";
import { Refusal, replyError } from "../../lib/reply-error.js";
import { uzDateStr } from "../../lib/tg-shared.js";
import { adminOnly } from "../admin/schools.routes.js";
import { getAuthUser } from "../auth/session.js";
import { CLASS_AND_MANAGE, allow, chosenSchool, isManager, nameOf, type AuthUser } from "../faceid/access.js";
import { addDays } from "../faceid/clock.js";
import { bolaniTop } from "../ota-ona/kalit.js";
import { OXIRI, OYLAR, USTUN, buyurtmaOch, holati, keshniTozala, sozlama, tolandi, tolandiXabari, type Buyurtma, type Kim } from "./hisob.js";
import { tizimlar, tolovManzili } from "./tizimlar.js";
import { tayyor } from "./schema.js";

const router: IRouter = Router();
const CHEGARA = 2000;

/** Kim va kimlar uchun to'lay oladi. sinf === null: butun maktab */
interface Tolovchi { kim: Kim; maktab: number; sinf: string | null; ozi: string | null; admin: boolean }
async function tolovchi(req: Request): Promise<Tolovchi> {
  if (req.headers["x-ota-ona"]) {
    const b = await bolaniTop(req);
    return { kim: { login: `ota-ona:${b.login}`, ism: "Ota-ona", rol: "ota-ona" }, maktab: b.maktab_id, sinf: null, ozi: b.login, admin: false };
  }
  const u = getAuthUser(req.headers.authorization) as AuthUser | null;
  if (!u) throw new Refusal(401, "Avtorizatsiya talab etiladi");
  const kim = { login: String(u.login), ism: nameOf(u), rol: String(u.role) };
  if (u.role === "student") return { kim, maktab: chosenSchool(u), sinf: null, ozi: u.login, admin: false };
  if (!CLASS_AND_MANAGE.includes(u.role)) throw new Refusal(403, "To'lovni sinf rahbari yoki rahbariyat qiladi");
  return { kim, maktab: chosenSchool(u), sinf: isManager(u) ? null : String(u.class_name ?? ""), ozi: null, admin: u.role === "admin" };
}
/** Sinov paytida bo'limni faqat bosh admin ko'radi: hech kim adashib pul yig'masin */
async function ochiqmi(t: Tolovchi) {
  const s = await sozlama();
  if (!s.ishlayapti && !t.admin) throw new Refusal(409, "To'lov hali boshlanmagan");
  return s;
}
const yol = (fn: (req: Request, res: Response) => Promise<unknown>) => async (req: Request, res: Response): Promise<void> => {
  try { res.set("Cache-Control", "no-store").json(await fn(req, res)); } catch (err) { replyError(res, err); }
};

// GET /tolov — narxlar, holat va (o'quvchi yoki ota-ona bo'lsa) o'z muddati
router.get("/tolov", yol(async (req) => {
  const t = await tolovchi(req), s = await ochiqmi(t);
  return { sinov: !s.ishlayapti, narxlar: s.narxlar, bepul_gacha: s.bepul_gacha, tizimlar: tizimlar(), ozi: t.ozi ? await holati(t.ozi) : null, sinf: t.sinf, rahbariyat: !t.ozi && t.sinf === null };
}));

// GET /tolov/sinflar — rahbariyat: har sinfda nechtasi to'langan
router.get("/tolov/sinflar", yol(async (req) => {
  const t = await tolovchi(req), s = await ochiqmi(t);
  if (t.ozi) throw new Refusal(403, "Ruxsat yo'q");
  return query(
    `SELECT o.class_name AS sinf, COUNT(*)::int AS jami, COUNT(*) FILTER (WHERE o.oxiri >= $3)::int AS tolangan
       FROM (SELECT u.class_name, ${OXIRI("u.login", "$4")} AS oxiri FROM users u WHERE u.maktab_id = $1 AND u.class_name <> '' AND ($2::text IS NULL OR u.class_name = $2)) o
      GROUP BY o.class_name ORDER BY NULLIF(regexp_replace(o.class_name, '\\D.*$', ''), '')::int NULLS LAST, o.class_name`, [t.maktab, t.sinf, uzDateStr(), !s.ishlayapti]);
}));

// GET /tolov/sinf?nom=7-A — o'quvchilar va muddati
router.get("/tolov/sinf", yol(async (req) => {
  const t = await tolovchi(req), s = await ochiqmi(t), nom = t.sinf ?? String(req.query["nom"] ?? "");
  if (t.ozi) throw new Refusal(403, "Ruxsat yo'q");
  return query(`SELECT u.login, u.full_name AS ism, ${OXIRI("u.login", "$3")} AS oxiri FROM users u WHERE u.maktab_id = $1 AND u.class_name = $2 AND u.class_name <> '' ORDER BY u.full_name`, [t.maktab, nom, !s.ishlayapti]);
}));

// POST /tolov/buyurtma { oy, loginlar? | sinflar? , tizim }
router.post("/tolov/buyurtma", yol(async (req) => {
  const t = await tolovchi(req), s = await ochiqmi(t);
  if (isRateLimited(`tolov:${t.kim.login}`, 40, 60 * 60_000)) throw new Refusal(429, "Juda ko'p urinish. Bir soatdan keyin qayta urinib ko'ring.");
  const { oy, loginlar, sinflar, tizim } = (req.body ?? {}) as { oy?: unknown; loginlar?: unknown; sinflar?: unknown; tizim?: unknown };
  let kimlar: string[];
  if (t.ozi) kimlar = [t.ozi];
  else {
    const matnlar = (v: unknown): string[] => (Array.isArray(v) ? [...new Set(v.filter((x): x is string => typeof x === "string"))].slice(0, CHEGARA + 1) : []);
    const l = matnlar(loginlar), k = matnlar(sinflar);
    if (!l.length && !k.length) throw new Refusal(400, "O'quvchini tanlang");
    // Sinf tanlansa, faqat hali to'lanmaganlari olinadi: to'laganlardan ikkinchi marta pul olinmaydi
    const r = await query<{ login: string; aniq: boolean }>(
      `SELECT login, aniq FROM (SELECT u.login, u.login = ANY($3) AS aniq, ${OXIRI("u.login", "$6")} AS oxiri FROM users u
         WHERE u.maktab_id = $1 AND u.class_name <> '' AND ($2::text IS NULL OR u.class_name = $2) AND (u.login = ANY($3) OR u.class_name = ANY($4))) x
        WHERE aniq OR oxiri IS NULL OR oxiri < $5`, [t.maktab, t.sinf, l, k, uzDateStr(), !s.ishlayapti]);
    if (r.filter((x) => x.aniq).length !== l.length) throw new Refusal(403, "Tanlangan o'quvchilardan biri sizning sinfingizda emas. Sahifani yangilang.");
    if (!r.length) throw new Refusal(409, "Tanlangan sinflarda hamma o'quvchi to'langan");
    kimlar = r.map((x) => x.login);
  }
  if (kimlar.length > CHEGARA) throw new Refusal(400, `Bir marta ${CHEGARA} tagacha o'quvchi uchun to'lanadi`);
  const tz = s.ishlayapti ? tizimlar().find((x) => x.id === tizim) : undefined;
  if (s.ishlayapti && !tz) throw new Refusal(400, "To'lov turini tanlang");
  const b = await buyurtmaOch(t.kim, t.maktab, kimlar, oy, !s.ishlayapti);
  return { id: b.id, soni: b.soni, summa: b.summa, sinov: b.sinov, url: tz ? tolovManzili(tz.id, b, t.kim.rol === "ota-ona" ? "/ota-ona" : "/tolov") : null };
}));

const meniki = async (t: Tolovchi, id: unknown): Promise<Buyurtma> => {
  const b = /^\d{1,15}$/.test(String(id)) ? await queryOne<Buyurtma>(`SELECT ${USTUN} FROM tolov_buyurtmalar WHERE id = $1 AND kim = $2`, [id, t.kim.login]) : null;
  if (!b) throw new Refusal(404, "Buyurtma topilmadi");
  return b;
};
// GET /tolov/buyurtma/:id — to'lov saytidan qaytganda natijasi
router.get("/tolov/buyurtma/:id", yol(async (req) => {
  await tayyor;
  const b = await meniki(await tolovchi(req), req.params["id"]);
  return { id: b.id, holat: b.holat, soni: b.soni, summa: b.summa, oy: b.oy };
}));
// POST /tolov/buyurtma/:id/sinov — sinov rejimida pulsiz "to'landi" qilish, faqat bosh admin
router.post("/tolov/buyurtma/:id/sinov", yol(async (req) => {
  const t = await tolovchi(req), b = await meniki(t, req.params["id"]);
  if (!t.admin || !b.sinov || (await sozlama()).ishlayapti) throw new Refusal(403, "Bu faqat sinov uchun");
  await inTransaction((tx) => tolandi(tx, b.id, "sinov"));
  await tolandiXabari(b.id);
  return { ok: true };
}));

// GET /tolov/tarix — o'z to'lovlari; rahbariyat butun maktabnikini ko'radi (naqd yig'ilgan pul qayerga ketgani ko'rinib turadi)
router.get("/tolov/tarix", allow(CLASS_AND_MANAGE, async (_u, req) => {
  const t = await tolovchi(req), s = await ochiqmi(t);
  return query(
    `SELECT b.id, b.kim_ism AS kim, b.oy, b.soni, b.summa, to_char(b.tolandi AT TIME ZONE 'Asia/Tashkent', 'YYYY-MM-DD') AS sana,
            (SELECT string_agg(DISTINCT u.class_name, ', ') FROM tolov_oquvchilar q JOIN users u ON u.login = q.login WHERE q.buyurtma = b.id) AS sinflar
       FROM tolov_buyurtmalar b WHERE b.maktab_id = $1 AND b.holat = 'tolandi' AND b.sinov = $3 AND ($2::text IS NULL OR b.kim = $2)
      ORDER BY b.tolandi DESC LIMIT 50`, [t.maktab, t.sinf === null ? null : t.kim.login, !s.ishlayapti]);
}));

// ── Bosh admin ───────────────────────────────────────────────────────────────
// GET /tolov/boshqaruv — holat, narx va maktablar bo'yicha tushum
router.get("/tolov/boshqaruv", adminOnly(async () => {
  const s = await sozlama();
  const maktablar = await query<{ id: number; nom: string; jami: number; tolangan: number; tushum: number }>(
    `SELECT m.id, m.nom, COUNT(u.login)::int AS jami, COUNT(u.login) FILTER (WHERE u.oxiri >= $1)::int AS tolangan,
            COALESCE((SELECT SUM(b.summa) FROM tolov_buyurtmalar b WHERE b.maktab_id = m.id AND b.holat = 'tolandi' AND b.sinov = $2), 0)::bigint AS tushum
       FROM maktablar m LEFT JOIN (SELECT x.login, x.maktab_id, ${OXIRI("x.login", "$2")} AS oxiri FROM users x WHERE x.class_name <> '') u ON u.maktab_id = m.id
      WHERE m.deleted_at IS NULL GROUP BY m.id, m.nom ORDER BY m.id`, [uzDateStr(), !s.ishlayapti]);
  return { ...s, tizimlar: tizimlar(), maktablar };
}));

router.put("/tolov/narx", adminOnly(async (req) => {
  await tayyor;
  const n = (req.body ?? {}) as Record<string, unknown>;
  const [a, b, c] = OYLAR.map((oy) => n[String(oy)]);
  if (![a, b, c].every((x) => typeof x === "number" && Number.isInteger(x) && x >= 1000 && x <= 1_000_000)) throw new Refusal(400, "Narx 1 000 dan 1 000 000 so'mgacha bo'lsin");
  await query("UPDATE tolov_sozlama SET narx_3 = $1, narx_6 = $2, narx_12 = $3, ozgardi = NOW() WHERE id = 1", [a, b, c]);
  keshniTozala();
  return { ok: true };
}));

// POST /tolov/boshla { kun } — sinovdan haqiqiyga. `kun`: hamma uchun bepul muddat, shundan keyin to'lamaganlar yopiladi
router.post("/tolov/boshla", adminOnly(async (req) => {
  await tayyor;
  const kun = (req.body as { kun?: unknown } | undefined)?.kun;
  if (typeof kun !== "number" || !Number.isInteger(kun) || kun < 0 || kun > 90) throw new Refusal(400, "Bepul muddat 0 dan 90 kungacha bo'lsin");
  if (!tizimlar().length) throw new Refusal(409, "Avval to'lov tizimini ulang: hozir pul qabul qiladigan joy yo'q, o'quvchilar to'lay olmay yopilib qoladi");
  await query("UPDATE tolov_sozlama SET ishlayapti = TRUE, bepul_gacha = $1::date, ozgardi = NOW() WHERE id = 1 AND NOT ishlayapti", [kun ? addDays(uzDateStr(), kun - 1) : null]);
  keshniTozala();
  return { ok: true };
}));

// POST /tolov/toxtat — hamma yana ochiladi, to'langan muddatlar saqlanadi
router.post("/tolov/toxtat", adminOnly(async () => {
  await tayyor;
  await query("UPDATE tolov_sozlama SET ishlayapti = FALSE, ozgardi = NOW() WHERE id = 1");
  keshniTozala();
  return { ok: true };
}));

export default router;
