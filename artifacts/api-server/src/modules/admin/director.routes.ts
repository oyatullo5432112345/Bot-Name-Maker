// Maktabga direktor biriktirish: login, parol va 5 xonali ID avtomatik beriladi.
import crypto from "node:crypto";
import { Router, type IRouter } from "express";
import { inTransaction, queryOne } from "../../lib/db.js";
import { Refusal } from "../../lib/reply-error.js";
import { genUniqueLoginId } from "../auth/login-id.js";
import { hashPassword } from "../auth/session.js";
import { adminOnly, schoolId } from "./schools.routes.js";

const router: IRouter = Router();

// GET /maktablar/:id/director — maktab direktori (bo'lmasa null)
router.get("/maktablar/:id/director", adminOnly((req) => queryOne(
  "SELECT id, full_name, login, login_id FROM staff WHERE maktab_id = $1 AND role = 'director' ORDER BY created_at LIMIT 1",
  [schoolId(req)],
)));

async function freeLogin(fullName: string): Promise<string> {
  const base = (fullName.split(/\s+/)[0] ?? "").toLowerCase().replace(/[^a-z]/g, "") || "direktor";
  for (let i = 0; i < 25; i++) {
    const login = `${base}${crypto.randomInt(100, 1000)}`;
    const taken = await queryOne(
      "SELECT 1 FROM staff WHERE LOWER(login) = $1 UNION SELECT 1 FROM users WHERE LOWER(login) = $1", [login]);
    if (!taken) return login;
  }
  throw new Refusal(409, "Login band bo'lib qoldi, qayta urinib ko'ring");
}

// POST /maktablar/:id/director { full_name }
router.post("/maktablar/:id/director", adminOnly(async (req) => {
  const id = schoolId(req);
  const full_name = String((req.body as { full_name?: unknown } | undefined)?.full_name ?? "").trim();
  if (full_name.length < 3) throw new Refusal(400, "Direktor ism-familiyasini to'liq kiriting");
  const login = await freeLogin(full_name);
  const login_id = await genUniqueLoginId(id);
  const password = String(crypto.randomInt(100000, 1000000));
  const hash = await hashPassword(password);

  return inTransaction(async (db) => {
    // Maktab qatori qulflanadi: tugma ikki marta bosilsa ham bitta direktor yaratiladi
    const [school] = await db<{ nom: string }>("SELECT nom FROM maktablar WHERE id = $1 AND deleted_at IS NULL FOR UPDATE", [id]);
    if (!school) throw new Refusal(404, "Maktab topilmadi (arxivda bo'lishi mumkin)");
    const [old] = await db<{ login: string; full_name: string }>(
      "SELECT login, full_name FROM staff WHERE maktab_id = $1 AND role = 'director' LIMIT 1", [id]);
    if (old) throw new Refusal(400, `Bu maktabda direktor bor: ${old.full_name} (${old.login}). Avval "Xodimlar"da uni o'chiring.`);
    await db(
      `INSERT INTO staff (full_name, role, class_id, login, password, login_id, telegram_id, subjects, can_teach, maktab_id)
       VALUES ($1,'director',NULL,$2,$3,$4,NULL,'{}',false,$5)`,
      [full_name, login, hash, login_id, id]);
    await db("UPDATE maktablar SET direktor = $2, updated_at = NOW() WHERE id = $1", [id, full_name]);
    return { ok: true, full_name, login, password, login_id, maktab_id: id, maktab_nom: school.nom };
  });
}));

export default router;
