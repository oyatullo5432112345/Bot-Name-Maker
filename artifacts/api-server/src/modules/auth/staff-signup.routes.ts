// O'qituvchi o'zi ro'yxatdan o'tadi: maktab → ism → rahbariyat bergan 5 xonali ID → o'zi yaratgan parol.
//
//  Ro'yxatda parolni hali o'zi yaratmagan (self_password = FALSE) hamma o'qituvchi turadi, oldin tayyor parol
//  olganlar ham. Eski parol yangisi yaratilgunga qadar ishlaydi. Har kim bir marta o'tadi; parolni unutsa,
//  rahbariyat qayta ochib beradi. password = '' bo'lgan hisobga hech qaysi yo'l bilan kirib bo'lmaydi.
import { Router, type IRouter } from "express";
import crypto from "node:crypto";
import { z } from "zod";
import { query, queryOne } from "../../lib/db.js";
import { alertAdmin } from "../../lib/admin-alert.js";
import { clearRateLimit, isRateLimited } from "../../lib/rate-limit.js";
import { staffByLogin, staffPayload } from "./account.js";
import { selfPasswordReady } from "./self-password.js";
import { createToken, hashPassword, SELF_SIGNUP_ROLES } from "./session.js";

const router: IRouter = Router();

const HOUR = 60 * 60_000;
const Body = z.object({
  staff_id: z.string().min(1).max(100),
  login_id: z.string().trim().regex(/^\d{4,8}$/),
  password: z.string(),
});

/** Parol qoidasi: 8–64 belgi, bo'sh joysiz, faqat raqamdan iborat emas */
export function passwordProblem(p: string): string | null {
  if (p.length < 8) return "Parol kamida 8 belgi bo'lsin";
  if (p.length > 64 || Buffer.byteLength(p) > 72) return "Parol juda uzun";
  if (/\s/.test(p)) return "Parolda bo'sh joy bo'lmasin";
  if (/^\d+$/.test(p)) return "Parolda kamida bitta harf bo'lsin";
  return null;
}

// GET /api/staff-signup/names?maktab_id= — parolni hali o'zi yaratmagan o'qituvchilar
router.get("/staff-signup/names", async (req, res): Promise<void> => {
  const mid = Number(req.query["maktab_id"]);
  if (!Number.isInteger(mid)) { res.status(400).json({ error: "maktab_id kerak" }); return; }
  await selfPasswordReady;
  res.json(await query<{ id: string; full_name: string }>(
    "SELECT id, full_name FROM staff WHERE maktab_id = $1 AND NOT self_password AND role = ANY($2) ORDER BY full_name",
    [mid, SELF_SIGNUP_ROLES]
  ));
});

// POST /api/staff-signup { staff_id, login_id, password }
router.post("/staff-signup", async (req, res): Promise<void> => {
  const parsed = Body.safeParse(req.body);
  if (!parsed.success) { res.status(400).json({ error: "ID va parolni to'g'ri kiriting" }); return; }
  const { staff_id, login_id, password } = parsed.data;
  const problem = passwordProblem(password);
  if (problem) { res.status(400).json({ error: problem }); return; }

  // ID — yagona isbot, shuning uchun urinishlar qattiq cheklangan
  const ip = String(req.headers["x-forwarded-for"] ?? req.ip ?? "").split(",")[0]!.trim();
  if (isRateLimited(`staff-signup:${staff_id}`, 5, HOUR) || isRateLimited(`staff-signup-day:${staff_id}`, 10, 24 * HOUR) || isRateLimited(`staff-signup-ip:${ip}`, 30, HOUR)) {
    alertAdmin("kirish", "Xodimlar ro'yxatdan o'tishida ID ketma-ket noto'g'ri kiritildi. Urinish vaqtincha to'xtatildi.");
    res.status(429).json({ error: "Juda ko'p urinish. Keyinroq qayta urinib ko'ring yoki rahbariyatdan ID ni aniqlang." });
    return;
  }

  await selfPasswordReady;
  const s = await queryOne<{ id: string; login: string; login_id: string; self_password: boolean }>(
    "SELECT id, login, login_id, self_password FROM staff WHERE id::text = $1 AND role = ANY($2)", [staff_id, SELF_SIGNUP_ROLES]
  );
  if (!s) { res.status(404).json({ error: "O'qituvchi topilmadi" }); return; }
  if (s.self_password) {
    res.status(409).json({ code: "already_registered", error: "Siz ro'yxatdan o'tgansiz. ID va o'zingiz yaratgan parol bilan kiring." });
    return;
  }
  const a = Buffer.from(login_id), b = Buffer.from(s.login_id);
  if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) {
    res.status(401).json({ error: "ID noto'g'ri. Direktor yoki zavuch bergan 5 xonali ID ni kiriting." });
    return;
  }

  // NOT self_password sharti: bir vaqtda ikki kishi yuborsa, faqat birinchisi o'tadi
  const saved = await queryOne("UPDATE staff SET password = $1, self_password = TRUE WHERE id = $2 AND NOT self_password RETURNING id", [await hashPassword(password), s.id]);
  if (!saved) { res.status(409).json({ code: "already_registered", error: "Siz allaqachon ro'yxatdan o'tgansiz." }); return; }
  clearRateLimit(`staff-signup:${staff_id}`);
  clearRateLimit(`staff-signup-ip:${ip}`); // bitta Wi-Fi'dan butun maktab o'tadi: faqat ketma-ket xatolar sanalsin

  const payload = await staffPayload((await staffByLogin(s.login))!);
  const token = createToken(payload);
  res.setHeader("X-Auth-Token", token);
  res.status(201).json({ ...payload, token });
});

export default router;
