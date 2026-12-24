// O'rinbosar o'qituvchi: kelmagan o'qituvchining darslari va shu paytda bo'sh o'qituvchilar.
// Faqat bir kunga belgilanadi, doimiy dars jadvali (timetable) o'zgarmaydi.
import { Router, type IRouter } from "express";
import { inTransaction, query, queryOne } from "../../lib/db.js";
import { logger } from "../../lib/logger.js";
import { notifyUser } from "../../lib/notify.js";
import { SHIFT_SQL, shiftTimesFor } from "../../lib/period-times.js";
import { Refusal } from "../../lib/reply-error.js";
import { uzDateStr } from "../../lib/tg-shared.js";
import { CLASS_ROLES, MANAGE, allow, chosenSchool, nameOf } from "../faceid/access.js";
import { DATE_RE, addDays, dotDate } from "../faceid/clock.js";
import { teachersDay } from "../faceid/reports.routes.js";
import { tayyor } from "./schema.js";

const router: IRouter = Router();
const USTOZLAR = ["teacher", "sinf_rahbari", "boshlangich_oqituvchi"];

interface Dars { class_id: string; sinf: string; dars: number; fan: string; ustoz_id: string; smena: number; vaqt: string }
interface Tayin { id: string; class_id: string; dars: number; ustoz_id: string; orinbosar_id: string }
interface Ustoz { id: string; ism: string; login: string; fanlar: string[]; holat: "keldi" | "sababli" | "kelmagan" | "" }

function sanaOl(v: unknown): string {
  const bugun = uzDateStr(), sana = String(v ?? "") || bugun;
  if (!DATE_RE.test(sana) || Number.isNaN(Date.parse(sana))) throw new Refusal(400, "Sana noto'g'ri");
  if (sana < bugun || sana > addDays(bugun, 30)) throw new Refusal(400, "Bugundan boshlab bir oy ichidagi kunni tanlang");
  return sana;
}

/** O'sha kunning jadvali, o'qituvchilari va belgilangan o'rinbosarlari */
async function kun(mid: number, sana: string) {
  await tayyor;
  const [qatorlar, ustozlar, tayinlar, davomat] = await Promise.all([
    query<Omit<Dars, "vaqt">>(
      `SELECT t.class_id, c.name AS sinf, t.period AS dars, t.subject AS fan, t.teacher_id AS ustoz_id, ${SHIFT_SQL} AS smena
         FROM timetable t JOIN classes c ON c.id = t.class_id LEFT JOIN maktablar m ON m.id = c.maktab_id
        WHERE c.maktab_id = $1 AND t.day_of_week = $2 AND t.teacher_id IS NOT NULL ORDER BY smena, t.period, c.name`, [mid, new Date(sana).getUTCDay()]),
    query<{ id: string; ism: string; login: string; fanlar: string[] }>(
      `SELECT s.id, s.full_name AS ism, s.login,
              ARRAY(SELECT subject FROM teacher_subjects WHERE teacher_id = s.id UNION SELECT subject FROM timetable WHERE teacher_id = s.id) AS fanlar
         FROM staff s WHERE s.maktab_id = $1 AND (s.role = ANY($2) OR EXISTS (SELECT 1 FROM timetable t WHERE t.teacher_id = s.id)) ORDER BY s.full_name`, [mid, USTOZLAR]),
    query<Tayin>("SELECT id, class_id, dars, ustoz_id, orinbosar_id FROM orinbosar_darslar WHERE maktab_id = $1 AND sana = $2::date AND bekor IS NULL", [mid, sana]),
    sana === uzDateStr() ? teachersDay(mid, sana) : null,
  ]);
  const smenalar = [...new Set(qatorlar.map((q) => q.smena))];
  const vaqtlar = new Map(await Promise.all(smenalar.map(async (s) => [s, await shiftTimesFor(mid, s)] as const)));
  const holat = new Map(davomat?.staff.map((s) => [s.login, s.arrived_time ? "keldi" : s.excused ? "sababli" : s.absent ? "kelmagan" : ""] as const));
  return {
    tatil: davomat?.holiday ?? false, tayinlar,
    darslar: qatorlar.map((q): Dars => ({ ...q, vaqt: vaqtlar.get(q.smena)?.[q.dars] ?? "" })),
    ustozlar: ustozlar.map((u): Ustoz => ({ ...u, holat: holat.get(u.login) ?? "" })),
  };
}
type Kun = Awaited<ReturnType<typeof kun>>;

/** Ikki dars bir paytda o'tadimi. Smenalar har xil bo'lsa, soatiga qaraladi */
function birPaytda(a: Dars, b: Dars): boolean {
  if (a.smena === b.smena) return a.dars === b.dars;
  const [a1, a2] = a.vaqt.split("–"), [b1, b2] = b.vaqt.split("–");
  return !!a1 && !!a2 && !!b1 && !!b2 && a1 < b2 && b1 < a2;
}

/** Shu darsga bo'sh o'qituvchilar: avval shu fan ustozlari, keyin o'sha kuni maktabda darsi borlar */
function boshlar(k: Kun, d: Dars) {
  const almashgan = new Set(k.tayinlar.map((t) => t.ustoz_id));
  return k.ustozlar.filter((u) => {
    if (u.id === d.ustoz_id || almashgan.has(u.id) || u.holat === "sababli") return false;
    if (k.darslar.some((x) => x.ustoz_id === u.id && birPaytda(x, d))) return false;
    return !k.tayinlar.some((t) => {
      if (t.orinbosar_id !== u.id || (t.class_id === d.class_id && t.dars === d.dars && t.ustoz_id === d.ustoz_id)) return false;
      const x = k.darslar.find((y) => y.class_id === t.class_id && y.dars === t.dars && y.ustoz_id === t.ustoz_id);
      return !!x && birPaytda(x, d);
    });
  }).map((u) => ({
    id: u.id, ism: u.ism, holat: u.holat, shu_fan: u.fanlar.includes(d.fan),
    shu_sinf: k.darslar.some((x) => x.ustoz_id === u.id && x.class_id === d.class_id), darslari: k.darslar.filter((x) => x.ustoz_id === u.id).length,
  })).sort((a, b) => {
    const ball = (x: typeof a) => (x.holat === "kelmagan" ? -8 : 0) + (x.shu_fan ? 4 : 0) + (x.holat === "keldi" || x.darslari ? 2 : 0) + (x.shu_sinf ? 1 : 0);
    return ball(b) - ball(a) || a.darslari - b.darslari || a.ism.localeCompare(b.ism, "uz");
  });
}

// GET /orinbosar?sana= — shu kuni darsi bor o'qituvchilar
router.get("/orinbosar", allow(MANAGE, async (u, req) => {
  const sana = sanaOl(req.query["sana"]), k = await kun(chosenSchool(u), sana);
  return {
    sana, tatil: k.tatil,
    ustozlar: k.ustozlar.map((x) => {
      const darslar = k.darslar.filter((d) => d.ustoz_id === x.id);
      return { id: x.id, ism: x.ism, holat: x.holat, darslar: darslar.length, belgilangan: k.tayinlar.filter((t) => t.ustoz_id === x.id).length };
    }).filter((x) => x.darslar),
  };
}));

// GET /orinbosar/mening — o'qituvchiga: o'zi o'rinbosar bo'lgan darslar, bugundan boshlab
router.get("/orinbosar/mening", allow([...CLASS_ROLES, "teacher"], async (u) => {
  await tayyor;
  const mid = chosenSchool(u);
  const rows = await query<{ sana: string; sinf: string; dars: number; fan: string; ustoz: string; smena: number }>(
    `SELECT to_char(o.sana, 'YYYY-MM-DD') AS sana, c.name AS sinf, o.dars, o.fan, COALESCE(s.full_name, '') AS ustoz, ${SHIFT_SQL} AS smena
       FROM orinbosar_darslar o JOIN classes c ON c.id = o.class_id LEFT JOIN maktablar m ON m.id = c.maktab_id LEFT JOIN staff s ON s.id = o.ustoz_id
      WHERE o.orinbosar_id::text = $1 AND o.maktab_id = $2 AND o.bekor IS NULL AND o.sana >= $3::date ORDER BY o.sana, smena, o.dars`, [String(u["id"] ?? ""), mid, uzDateStr()]);
  return { darslar: await Promise.all(rows.map(async ({ smena, ...r }) => ({ ...r, vaqt: (await shiftTimesFor(mid, smena))[r.dars] ?? "" }))) };
}));

// GET /orinbosar/:ustoz?sana= — bitta o'qituvchining darslari va har biriga bo'sh o'qituvchilar
router.get("/orinbosar/:ustoz", allow(MANAGE, async (u, req) => {
  const k = await kun(chosenSchool(u), sanaOl(req.query["sana"]));
  return {
    darslar: k.darslar.filter((d) => d.ustoz_id === req.params["ustoz"]).map((d) => {
      const t = k.tayinlar.find((x) => x.class_id === d.class_id && x.dars === d.dars && x.ustoz_id === d.ustoz_id);
      return { ...d, tayin: t ? { id: t.id, ism: k.ustozlar.find((x) => x.id === t.orinbosar_id)?.ism ?? "" } : null, boshlar: t ? [] : boshlar(k, d) };
    }),
  };
}));

// POST /orinbosar { sana, class_id, dars, ustoz_id, orinbosar_id }
router.post("/orinbosar", allow(MANAGE, async (u, req) => {
  const b = (req.body ?? {}) as Record<string, unknown>;
  const mid = chosenSchool(u), sana = sanaOl(b["sana"]);
  await tayyor;
  const d = await inTransaction(async (tx) => {
    await tx("SELECT pg_advisory_xact_lock(hashtext('orinbosar:' || $1))", [`${mid}:${sana}`]); // bir vaqtda ikki kishi belgilasa
    const k = await kun(mid, sana);
    const dars = k.darslar.find((x) => x.class_id === b["class_id"] && x.dars === Number(b["dars"]) && x.ustoz_id === b["ustoz_id"]);
    if (!dars) throw new Refusal(404, "Bunday dars jadvalda yo'q");
    if (k.tayinlar.some((t) => t.class_id === dars.class_id && t.dars === dars.dars && t.ustoz_id === dars.ustoz_id)) throw new Refusal(409, "Bu darsga o'rinbosar belgilangan");
    if (!boshlar(k, dars).some((x) => x.id === b["orinbosar_id"])) throw new Refusal(409, "Bu o'qituvchi shu paytda band. Sahifani yangilang.");
    await tx(
      `INSERT INTO orinbosar_darslar (maktab_id, sana, class_id, dars, fan, ustoz_id, orinbosar_id, belgiladi) VALUES ($1, $2::date, $3, $4, $5, $6, $7, $8)`,
      [mid, sana, dars.class_id, dars.dars, dars.fan, dars.ustoz_id, b["orinbosar_id"], nameOf(u)]);
    return dars;
  });
  void queryOne<{ telegram_id: number | null }>("SELECT telegram_id FROM staff WHERE id::text = $1", [String(b["orinbosar_id"])])
    .then((s) => notifyUser(s?.telegram_id, `👋 ${dotDate(sana)} kuni ${d.sinf} sinfda ${d.dars}-dars (${d.fan.replace(/[_*`[\]]/g, "")})${d.vaqt && `, ${d.vaqt}`} sizga berildi: o'qituvchisi kelmaydi.`))
    .catch((err) => logger.warn({ err }, "O'rinbosarga xabar ketmadi"));
  return { ok: true };
}));

router.delete("/orinbosar/:id", allow(MANAGE, async (u, req) => {
  await tayyor;
  const r = await queryOne("UPDATE orinbosar_darslar SET bekor = NOW() WHERE id::text = $1 AND maktab_id = $2 AND bekor IS NULL RETURNING id", [req.params["id"], chosenSchool(u)]);
  if (!r) throw new Refusal(404, "Topilmadi yoki allaqachon bekor qilingan");
  return { ok: true };
}));

export default router;
