// Tuman ko'rinishi: maktablar sonlari va davomati. Faqat o'qiydi, o'quvchi ismi, ID yoki paroli chiqmaydi.
import { Router, type IRouter, type RequestHandler } from "express";
import { query, queryOne } from "../../lib/db.js";
import { Refusal, replyError } from "../../lib/reply-error.js";
import { isHoliday, uzToday } from "../../lib/tatil.js";
import { botNomi } from "../../lib/telegram-api.js";
import { adminOnly, PLANSHET_BOR, schoolId } from "../admin/schools.routes.js";
import { qurilmaSoni, qurilmaTayyor } from "../kamera/qurilmalar.js";
import { requireRole } from "../auth/session.js";
import { attendance, FULL_DAY } from "../dashboard/overview.routes.js";
import { IS_HEAD } from "../staff/class-teacher.js";
import { joyTayyor } from "../joylashuv/schema.js";
import { rahbarBekor, rahbarlar, rahbarQosh, TUMAN_ROL } from "./rahbarlar.js";

const router: IRouter = Router();
const korish = requireRole(TUMAN_ROL, "admin");
const javob = (fn: (id: number) => Promise<unknown>, idBor = false): RequestHandler => async (req, res) => {
  try { res.set("Cache-Control", "no-store").json(await fn(idBor ? schoolId(req) : 0)); } catch (err) { replyError(res, err); }
};

interface Maktab {
  id: number; nom: string; direktor: string; ikki_smena: boolean;
  oquvchi: number; xodim: number; sinf: number; guruh: number; oquvchi_faol: number; xodim_faol: number;
  lat: number | null; lng: number | null; faceid_soni: number; kamera_soni: number;
}
const FAOL = "EXISTS (SELECT 1 FROM user_activity a WHERE a.login = x.login AND a.last_seen > NOW() - INTERVAL '7 days')";
const maktablar = async (id: number | null) => { await Promise.all([joyTayyor, qurilmaTayyor]); return query<Maktab>(
  `SELECT m.id, m.nom, m.direktor, m.lat, m.lng, COALESCE(m.ikki_smena, false) AS ikki_smena,
          o.jami AS oquvchi, o.faol AS oquvchi_faol, s.jami AS xodim, s.faol AS xodim_faol,
          (SELECT COUNT(*)::int FROM classes c WHERE c.maktab_id = m.id) AS sinf,
          (SELECT COUNT(DISTINCT t.class_id)::int FROM tg_chats t JOIN classes c ON c.id::text = t.class_id::text
            WHERE t.purpose = 'class' AND c.maktab_id = m.id) AS guruh, ${qurilmaSoni(PLANSHET_BOR)}
     FROM maktablar m,
          LATERAL (SELECT COUNT(*)::int AS jami, COUNT(*) FILTER (WHERE ${FAOL})::int AS faol FROM users x WHERE x.maktab_id = m.id) o,
          LATERAL (SELECT COUNT(*)::int AS jami, COUNT(*) FILTER (WHERE ${FAOL})::int AS faol FROM staff x WHERE x.maktab_id = m.id AND x.role <> 'admin') s
    WHERE m.deleted_at IS NULL AND ($1::int IS NULL OR m.id = $1) ORDER BY m.id`, [id]); };

// GET /tuman/umumiy — hamma maktab: sonlar va oxirgi to'liq o'quv kuni davomati
router.get("/tuman/umumiy", korish, javob(async () => {
  const bugun = uzToday();
  const [list, kunlar] = await Promise.all([
    maktablar(null),
    query<{ maktab_id: number; date: string; keldi: number; kechikdi: number }>(
      `SELECT u.maktab_id, to_char(a.date, 'YYYY-MM-DD') AS date, COUNT(a.checked_at)::int AS keldi,
              COUNT(a.checked_at) FILTER (WHERE a.status = 'late')::int AS kechikdi
         FROM face_checkins_arxiv a JOIN users u ON u.login = a.student_login
        WHERE a.date > $1::date - 120 AND a.date <= $1::date
        GROUP BY u.maktab_id, a.date ORDER BY a.date DESC`, [bugun]),
  ]);
  return {
    bugun,
    maktablar: await Promise.all(list.map(async (m) => {
      const tatil = await isHoliday(m.id);
      const kun = kunlar.find((k) => k.maktab_id === m.id && !(tatil && k.date === bugun) && k.keldi >= Math.max(1, Math.ceil(m.oquvchi * FULL_DAY)));
      return { ...m, tatil, davomat: kun ? { sana: kun.date, keldi: kun.keldi, kechikdi: kun.kechikdi } : null };
    })),
  };
}));

// GET /tuman/maktab/:id — bitta maktab: davomat va sinflar
router.get("/tuman/maktab/:id", korish, javob(async (id) => {
  const [m] = await maktablar(id);
  if (!m) throw new Refusal(404, "Maktab topilmadi");
  const [davomat, sinflar, royxat, qurilma] = await Promise.all([
    attendance(id, m.oquvchi),
    query(
      `SELECT c.name AS nom, COALESCE(o.soni, 0)::int AS oquvchi, b.ortacha::float AS ortacha,
              (SELECT s.full_name FROM staff s WHERE ${IS_HEAD} LIMIT 1) AS rahbar,
              EXISTS (SELECT 1 FROM tg_chats t WHERE t.purpose = 'class' AND t.class_id::text = c.id::text) AS guruh
         FROM classes c
         LEFT JOIN (SELECT class_name, COUNT(*) AS soni FROM users WHERE maktab_id = $1 GROUP BY class_name) o ON o.class_name = c.name
         LEFT JOIN (SELECT class_name, ROUND(AVG(grade), 1) AS ortacha FROM grades
                     WHERE maktab_id = $1 AND created_at > NOW() - INTERVAL '30 days' GROUP BY class_name) b ON b.class_name = c.name
        WHERE c.maktab_id = $1`, [id]),
    queryOne<{ jami: number; otgan: number }>(
      "SELECT COUNT(*)::int AS jami, COUNT(*) FILTER (WHERE COALESCE(password, '') <> '')::int AS otgan FROM staff WHERE maktab_id = $1 AND role <> 'admin'", [id]),
    queryOne<{ turniket_bor: boolean; planshet_bor: boolean }>(`SELECT m.turniket_bor, ${PLANSHET_BOR} AS planshet_bor FROM maktablar m WHERE m.id = $1`, [id]),
  ]);
  return { ...m, ...qurilma, davomat, sinflar, xodim_otgan: royxat?.otgan ?? 0 };
}, true));

// ─── Rolni berish va olish: faqat admin ──────────────────────────────────────
router.get("/admin/tuman-rahbarlari", adminOnly(async () => {
  const bot = botNomi();
  return { havola: bot ? `https://t.me/${bot}?start=tuman` : null, rahbarlar: (await rahbarlar(true)).map(({ telegram_id: _t, ...r }) => r) };
}));
router.post("/admin/tuman-rahbarlari", adminOnly(async (req) => {
  const b = (req.body ?? {}) as { full_name?: unknown; telefon?: unknown };
  await rahbarQosh(String(b.full_name ?? ""), String(b.telefon ?? ""));
  return { ok: true };
}));
router.post("/admin/tuman-rahbarlari/:id/bekor", adminOnly(async (req) => {
  await rahbarBekor(String(req.params["id"]));
  return { ok: true };
}));

export default router;
