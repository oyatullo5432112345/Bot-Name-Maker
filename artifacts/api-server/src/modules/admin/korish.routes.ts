// Foydalanuvchilarni hamma maktabdan qidirish va sahifasini ochish (faqat bosh admin). Login, ID va parol qaytarilmaydi.
import { Router, type IRouter, type Request } from "express";
import { query } from "../../lib/db.js";
import { logger } from "../../lib/logger.js";
import { Refusal, replyError } from "../../lib/reply-error.js";
import { staffById, staffPayload, studentById, studentByLogin, studentPayload } from "../auth/account.js";
import { createToken, getAuthUser } from "../auth/session.js";
import { rahbarlar, rahbarPayload, TUMAN_ROL } from "../tuman/rahbarlar.js";
import { KORISH_MS, korishda } from "./korish.js";

const router: IRouter = Router();
const SONI = 40;

function adminmi(req: Request): Record<string, unknown> {
  const u = getAuthUser(req.headers.authorization);
  if (!u) throw new Refusal(401, "Avtorizatsiya talab etiladi");
  if (u["role"] !== "admin" || korishda(u)) throw new Refusal(403, "Faqat bosh administrator");
  return u;
}

interface Topilgan { id: string; ism: string; rol: string; sinf: string | null; maktab: string | null }
const tekis = (s: string) => s.toLowerCase().replace(/['`ʻʼ‘’]/g, "");

// GET /admin/foydalanuvchilar?q=ism — har bir so'z ismda bo'lishi kerak, tartibi farqi yo'q
router.get("/admin/foydalanuvchilar", async (req, res): Promise<void> => {
  try {
    adminmi(req);
    const sozlar = tekis(String(req.query["q"] ?? "").slice(0, 80)).replace(/[%_\\]/g, "").split(/\s+/).filter(Boolean);
    if (sozlar.join("").length < 3) { res.json([]); return; }
    const topilgan = await query<Topilgan>(
      `SELECT x.id, x.ism, x.rol, x.sinf, m.nom AS maktab
         FROM (SELECT id::text AS id, full_name AS ism, 'student' AS rol, class_name AS sinf, maktab_id FROM users
               UNION ALL SELECT id::text, full_name, role, NULL, maktab_id FROM staff WHERE role <> 'admin') x
         LEFT JOIN maktablar m ON m.id = x.maktab_id
        WHERE translate(lower(x.ism), '''\`ʻʼ‘’', '') LIKE ALL ($1) ORDER BY x.ism, m.nom LIMIT ${SONI}`, [sozlar.map((s) => `%${s}%`)]);
    const tuman = (await rahbarlar()).filter((r) => sozlar.every((s) => tekis(r.full_name).includes(s)))
      .map((r): Topilgan => ({ id: r.id, ism: r.full_name, rol: TUMAN_ROL, sinf: null, maktab: null }));
    res.set("Cache-Control", "no-store").json([...tuman, ...topilgan]);
  } catch (err) { replyError(res, err); }
});

// POST /admin/nomidan { id } yoki { oquvchi: login } — bir soatlik, faqat ko'radigan token
router.post("/admin/nomidan", async (req, res): Promise<void> => {
  try {
    const admin = adminmi(req);
    const id = String(req.body?.id ?? ""), login = String(req.body?.oquvchi ?? "");
    const oquvchi = login ? await studentByLogin(login) : await studentById(id);
    const xodim = oquvchi ? null : await staffById(id);
    if (xodim?.role === "admin") throw new Refusal(403, "Admin sahifasi ochilmaydi");
    const rahbar = oquvchi || xodim ? null : (await rahbarlar()).find((r) => r.id === id);
    const kim = oquvchi ? await studentPayload(oquvchi) : xodim ? await staffPayload(xodim) : rahbar ? rahbarPayload(rahbar) : null;
    if (!kim) throw new Refusal(404, "Bu odamning platformada hisobi yo'q");
    logger.info({ admin: admin["id"], kim: kim.id, rol: kim.role }, "Admin foydalanuvchi sahifasini ochdi");
    res.set("Cache-Control", "no-store").json({ token: createToken({ ...kim, _korish: true }, KORISH_MS) });
  } catch (err) { replyError(res, err); }
});

export default router;
