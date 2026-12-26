// Uy vazifasi: o'qituvchi beradi, o'quvchi "bajardim" deb belgilaydi, ota-ona o'z sahifasida ko'radi.
import { namunami } from "../admin/namuna.js";
import { Router, type IRouter } from "express";
import { z } from "zod";
import { query, queryOne } from "../../lib/db.js";
import { Refusal } from "../../lib/reply-error.js";
import { holidaysBetween } from "../../lib/tatil.js";
import { compareClass } from "../../lib/class-name.js";
import { uzDateStr } from "../../lib/tg-shared.js";
import { MANAGE, allow, chosenSchool, isManager, nameOf, type AuthUser } from "../faceid/access.js";
import { DATE_RE, addDays } from "../faceid/clock.js";
import { sinfVazifalari } from "./vazifalar.js";
import { tayyor } from "./schema.js";

const router: IRouter = Router();
const BERUVCHI = [...MANAGE, "teacher", "sinf_rahbari", "boshlangich_oqituvchi"];

const Muddat = z.string().regex(DATE_RE).refine((d) => !Number.isNaN(Date.parse(d)));
const Yangi = z.object({ class_name: z.string().trim().min(1).max(40), fan: z.string().trim().min(1).max(80), matn: z.string().trim().min(3).max(2000), muddat: Muddat });

function tekshir<T>(shakl: z.ZodType<T>, body: unknown): T {
  const r = shakl.safeParse(body);
  if (!r.success) throw new Refusal(400, "Sinf, fan, vazifa matni va muddatni to'ldiring");
  return r.data;
}
function muddatOk(muddat: string): void {
  if (muddat < uzDateStr()) throw new Refusal(400, "Muddat o'tib ketgan kun bo'lmasin");
  if (muddat > uzDateStr(120)) throw new Refusal(400, "Muddat 4 oydan uzoq bo'lmasin");
}

/** O'quvchining hozirgi sinfi bazadan: token eski sinfni saqlab qolgan bo'lishi mumkin */
async function oquvchi(u: AuthUser): Promise<{ login: string; maktab_id: number; class_name: string }> {
  if (namunami(u)) return { login: u.login, maktab_id: Number(u["maktab_id"]), class_name: String(u.class_name ?? "") };
  const o = await queryOne<{ login: string; maktab_id: number; class_name: string }>(
    "SELECT login, maktab_id, COALESCE(class_name, '') AS class_name FROM users WHERE login = $1", [u.login]);
  if (!o) throw new Refusal(404, "O'quvchi topilmadi");
  return o;
}

/** O'zi bergan vazifa; rahbariyatga o'z maktabidagi hammasi */
async function ozVazifasi(u: AuthUser, id: unknown): Promise<{ id: string; class_name: string; maktab_id: number }> {
  await tayyor;
  const v = await queryOne<{ id: string; class_name: string; maktab_id: number }>(
    `SELECT id, class_name, maktab_id FROM uy_vazifalar
      WHERE id::text = $1 AND maktab_id = $2 AND ochirildi IS NULL AND ($3 OR ustoz_login = $4)`,
    [String(id), chosenSchool(u), isManager(u), u.login]);
  if (!v) throw new Refusal(404, "Vazifa topilmadi yoki uni boshqa o'qituvchi bergan");
  return v;
}

// GET /uy-vazifa — o'quvchiga o'z sinfi, o'qituvchiga o'zi berganlari, rahbariyatga maktabniki
router.get("/uy-vazifa", allow([...BERUVCHI, "student"], async (u) => {
  if (u.role === "student") return { vazifalar: await sinfVazifalari(await oquvchi(u)) };
  await tayyor;
  const vazifalar = await query(
    `SELECT v.id, v.class_name, v.fan, v.matn, to_char(v.muddat, 'YYYY-MM-DD') AS muddat, v.ustoz_ism AS ustoz,
            (SELECT COUNT(*)::int FROM users o WHERE o.maktab_id = v.maktab_id AND o.class_name = v.class_name) AS jami,
            (SELECT COUNT(*)::int FROM uy_vazifa_bajarildi b JOIN users o ON o.login = b.login AND o.maktab_id = v.maktab_id AND o.class_name = v.class_name
              WHERE b.vazifa_id = v.id) AS bajardi
       FROM uy_vazifalar v
      WHERE v.maktab_id = $1 AND v.ochirildi IS NULL AND v.muddat >= $2::date AND ($3 OR v.ustoz_login = $4)
      ORDER BY v.muddat DESC, v.yaratildi DESC LIMIT 300`,
    [chosenSchool(u), uzDateStr(-60), isManager(u), u.login]);
  return { vazifalar };
}));

// GET /uy-vazifa/tanlov — o'qituvchining sinf va fanlari hamda shu fanning keyingi dars kuni (jadvaldan)
router.get("/uy-vazifa/tanlov", allow(BERUVCHI, async (u) => {
  const mid = chosenSchool(u), bugun = uzDateStr();
  const rows = await query<{ sinf: string; fan: string; kunlar: number[] }>(
    `SELECT c.name AS sinf, t.subject AS fan, COALESCE(array_agg(DISTINCT t.kun) FILTER (WHERE t.kun IS NOT NULL), '{}') AS kunlar
       FROM (SELECT class_id, subject, day_of_week AS kun FROM timetable WHERE teacher_id::text = $1
             UNION ALL SELECT class_id, subject, NULL FROM teacher_subjects WHERE teacher_id::text = $1) t
       JOIN classes c ON c.id = t.class_id AND c.maktab_id = $2
      GROUP BY c.name, t.subject ORDER BY t.subject`, [String(u["id"] ?? ""), mid]);
  rows.sort((a, b) => compareClass(a.sinf, b.sinf));
  const tatil = rows.length ? await holidaysBetween(mid, bugun, addDays(bugun, 45)) : new Set<string>();
  const keyingi = (kunlar: number[]): string | null => {
    for (let n = 1; kunlar.length && n <= 45; n++) {
      const d = addDays(bugun, n);
      if (kunlar.includes(new Date(d).getUTCDay()) && !tatil.has(d)) return d;
    }
    return null;
  };
  return { bugun, darslar: rows.map((r) => ({ sinf: r.sinf, fan: r.fan, keyingi: keyingi(r.kunlar) })) };
}));

router.post("/uy-vazifa", allow(BERUVCHI, async (u, req) => {
  const v = tekshir(Yangi, req.body);
  muddatOk(v.muddat);
  const mid = chosenSchool(u);
  await tayyor;
  if (!await queryOne("SELECT 1 FROM classes WHERE maktab_id = $1 AND name = $2", [mid, v.class_name])) throw new Refusal(404, "Bunday sinf yo'q");
  return queryOne(
    `INSERT INTO uy_vazifalar (maktab_id, class_name, fan, matn, muddat, ustoz_login, ustoz_ism) VALUES ($1, $2, $3, $4, $5::date, $6, $7) RETURNING id`,
    [mid, v.class_name, v.fan, v.matn, v.muddat, u.login, nameOf(u)]);
}));

router.put("/uy-vazifa/:id", allow(BERUVCHI, async (u, req) => {
  const v = tekshir(Yangi.pick({ fan: true, matn: true, muddat: true }), req.body);
  muddatOk(v.muddat);
  const { id } = await ozVazifasi(u, req.params["id"]);
  await query("UPDATE uy_vazifalar SET fan = $2, matn = $3, muddat = $4::date WHERE id = $1", [id, v.fan, v.matn, v.muddat]);
  return { ok: true };
}));

// Yozuv bazada qoladi, faqat ko'rinmay qoladi
router.delete("/uy-vazifa/:id", allow(BERUVCHI, async (u, req) => {
  const { id } = await ozVazifasi(u, req.params["id"]);
  await query("UPDATE uy_vazifalar SET ochirildi = NOW() WHERE id = $1", [id]);
  return { ok: true };
}));

// GET /uy-vazifa/:id/bajarganlar — kim belgilagani; login qaytmaydi
router.get("/uy-vazifa/:id/bajarganlar", allow(BERUVCHI, async (u, req) => {
  const v = await ozVazifasi(u, req.params["id"]);
  return { oquvchilar: await query(
    `SELECT o.full_name AS ism, b.login IS NOT NULL AS bajardi
       FROM users o LEFT JOIN uy_vazifa_bajarildi b ON b.login = o.login AND b.vazifa_id = $1
      WHERE o.maktab_id = $2 AND o.class_name = $3 ORDER BY (b.login IS NOT NULL), o.full_name`, [v.id, v.maktab_id, v.class_name]) };
}));

// POST /uy-vazifa/:id/bajardim { bajardi } — faqat o'z sinfining vazifasi
router.post("/uy-vazifa/:id/bajardim", allow(["student"], async (u, req) => {
  const o = await oquvchi(u), id = String(req.params["id"]);
  await tayyor;
  if (!await queryOne("SELECT 1 FROM uy_vazifalar WHERE id::text = $1 AND maktab_id = $2 AND class_name = $3 AND ochirildi IS NULL", [id, o.maktab_id, o.class_name])) {
    throw new Refusal(404, "Vazifa topilmadi");
  }
  if (req.body?.bajardi === false) await query("DELETE FROM uy_vazifa_bajarildi WHERE vazifa_id = $1 AND login = $2", [id, o.login]);
  else await query("INSERT INTO uy_vazifa_bajarildi (vazifa_id, login) VALUES ($1, $2) ON CONFLICT DO NOTHING", [id, o.login]);
  return { ok: true };
}));

export default router;
