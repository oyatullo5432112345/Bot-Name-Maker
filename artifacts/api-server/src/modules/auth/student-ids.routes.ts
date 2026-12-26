// O'quvchilarning 4 xonali IDlari: ko'rish (tarqatish uchun), yetishmaganiga berish, almashtirish.
// Rahbariyat o'z maktabini, sinf rahbari faqat o'z sinfini ko'radi.
import { Router, type IRouter, type Request, type Response } from "express";
import crypto from "node:crypto";
import { query, queryOne } from "../../lib/db.js";
import { classOfStaff } from "../staff/class-teacher.js";
import { namunaSinf } from "../admin/namuna.js";
import { ensureLoginId, genUniqueLoginId } from "./login-id.js";
import { getAuthUser, hashPassword, MANAGE_ROLES, requireRole, schoolOf } from "./session.js";

const router: IRouter = Router();
export const guard = requireRole(...MANAGE_ROLES, "sinf_rahbari", "boshlangich_oqituvchi", "teacher");

/** Foydalanuvchi qaysi maktab va sinfni boshqara oladi; ruxsat bo'lmasa javobni o'zi yuboradi */
export async function scopeOf(req: Request, res: Response, wanted: unknown): Promise<{ mid: number; cls: string } | null> {
  const u = getAuthUser(req.headers.authorization)!;
  const mid = schoolOf(u);
  if (mid === null) {
    res.status(400).json({ error: "Avval Maktablar bo'limida maktabni 'ko'rish' rejimiga o'tkazing" });
    return null;
  }
  if (MANAGE_ROLES.includes(String(u["role"]))) {
    const cls = String(wanted ?? "").trim();
    if (!cls) { res.status(400).json({ error: "Sinfni tanlang" }); return null; }
    return { mid, cls };
  }
  // Token 30 kun yashaydi, rahbarlik esa o'zgarishi mumkin — sinfni bazadan olamiz
  const me = await queryOne<{ id: string; class_id: string | null }>("SELECT id, class_id FROM staff WHERE id::text = $1", [String(u["id"])]);
  const cls = me ? (await classOfStaff(me.id, me.class_id))?.name : namunaSinf(u)?.name;
  if (!cls) { res.status(400).json({ error: "Sizga sinf biriktirilmagan. Maktab ma'muriyatiga ayting." }); return null; }
  return { mid, cls };
}

// GET /api/auth/student-ids?class_name=7-A
router.get("/auth/student-ids", guard, async (req, res): Promise<void> => {
  const s = await scopeOf(req, res, req.query["class_name"]);
  if (!s) return;
  const students = await query(
    `SELECT login, full_name, COALESCE(login_id, '') AS login_id, COALESCE(pin_set, false) AS registered
       FROM users WHERE maktab_id = $1 AND class_name = $2 ORDER BY full_name`,
    [s.mid, s.cls]
  );
  res.json({ class_name: s.cls, students });
});

// POST /api/auth/student-ids/fill { class_name } — faqat IDsi yo'qlarga beradi, borini o'zgartirmaydi
router.post("/auth/student-ids/fill", guard, async (req, res): Promise<void> => {
  const s = await scopeOf(req, res, (req.body as { class_name?: unknown } | undefined)?.class_name);
  if (!s) return;
  const rows = await query<{ id: string }>(
    "SELECT id FROM users WHERE maktab_id = $1 AND class_name = $2 AND COALESCE(login_id, '') = ''", [s.mid, s.cls]
  );
  for (const r of rows) await ensureLoginId("users", r.id);
  res.json({ created: rows.length });
});

// POST /api/auth/student-ids/regenerate { login, class_name } — ID yo'qolsa yoki birov bilib qolsa.
// Eski ID va kod bekor bo'ladi, o'quvchi yangi ID bilan qayta ro'yxatdan o'tadi.
router.post("/auth/student-ids/regenerate", guard, async (req, res): Promise<void> => {
  const body = (req.body ?? {}) as { login?: unknown; class_name?: unknown };
  const s = await scopeOf(req, res, body.class_name);
  if (!s) return;
  const row = await queryOne<{ id: string }>(
    "SELECT id FROM users WHERE login = $1 AND maktab_id = $2 AND class_name = $3", [String(body.login ?? ""), s.mid, s.cls]
  );
  if (!row) { res.status(404).json({ error: "O'quvchi topilmadi" }); return; }
  const login_id = await genUniqueLoginId(s.mid, "student");
  await query("UPDATE users SET login_id = $1, pin_set = FALSE, password = $2 WHERE id = $3",
    [login_id, await hashPassword(crypto.randomBytes(24).toString("hex")), row.id]);
  res.json({ login_id });
});

export default router;
