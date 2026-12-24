// Login+parol, PIN, bot havolasi orqali kirish; sessiya (me, view-school, logout).
import { Router, type IRouter } from "express";
import { alertAdmin } from "../../lib/admin-alert.js";
import { isRateLimited } from "../../lib/rate-limit.js";
import { query } from "../../lib/db.js";
import {
  LoginBody,
  LoginResponse,
  GetMeResponse,
  LogoutResponse,
} from "@workspace/api-zod";
import { logger } from "../../lib/logger.js";
import {
  adminPasswordOk, createToken, getAuthUser, parseMagicToken, verifyPassword,
} from "./session.js";
import { adminPayload, staffByLogin, staffPayload, studentByLogin, studentPayload } from "./account.js";

const router: IRouter = Router();

// #12/#13: bosqichma-bosqich o'quvchi kirishi uchun ustunlar.
//   classes.smena — sinf qaysi smenada (1/2); faqat 2 smenali maktablarda ishlatiladi.
//   users.pin_set — o'quvchi o'zining 4 xonali / chizma parolini o'rnatganmi.
void query(`ALTER TABLE classes ADD COLUMN IF NOT EXISTS smena SMALLINT;`).catch(() => { /* migratsiya yaratadi */ });
void query(`ALTER TABLE users ADD COLUMN IF NOT EXISTS pin_set BOOLEAN NOT NULL DEFAULT FALSE;`).catch(() => { /* migratsiya yaratadi */ });

// POST /api/auth/login
router.post("/auth/login", async (req, res): Promise<void> => {
  const parsed = LoginBody.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.message });
    return;
  }

  const { login, password } = parsed.data;
  const trimmedLogin = login.trim();
  const trimmedPassword = password.trim();

  // Brute-force himoyasi: IP bo'yicha va login bo'yicha alohida limit
  const ip = String(req.headers["x-forwarded-for"] ?? req.ip ?? "").split(",")[0]!.trim();
  const ipLimited = isRateLimited(`login-ip:${ip}`, 30, 15 * 60_000);
  if (ipLimited || isRateLimited(`login-user:${trimmedLogin}`, 8, 15 * 60_000)) {
    if (ipLimited || trimmedLogin === "admin") alertAdmin("kirish", "Kimdir parolni ketma-ket noto'g'ri kiritdi. Kirish 15 daqiqaga to'xtatildi.");
    res.status(429).json({ error: "Juda ko'p noto'g'ri urinish. 15 daqiqadan keyin qayta urinib ko'ring." });
    return;
  }

  // Admin paroli bo'sh bo'lsa (env sozlanmagan) — admin login qabul qilinmaydi (xavfsizlik)
  if (trimmedLogin === "admin" && adminPasswordOk(trimmedPassword)) {
    const payload = adminPayload();
    const token = createToken(payload);
    res.setHeader("X-Auth-Token", token);
    res.json(LoginResponse.parse({ ...payload, token }));
    return;
  }

  const staff = await staffByLogin(trimmedLogin);
  const staffPasswordOk = staff
    ? await verifyPassword(trimmedPassword, staff.password, async (newHash) => {
        await query("UPDATE staff SET password = $1 WHERE id = $2", [newHash, staff.id]);
      })
    : false;

  if (staff && staffPasswordOk) {
    const payload = await staffPayload(staff);
    const token = createToken(payload);
    res.setHeader("X-Auth-Token", token);
    res.json(LoginResponse.parse({ ...payload, token }));
    return;
  }

  const student = await studentByLogin(trimmedLogin);
  const studentPasswordOk = student
    ? await verifyPassword(trimmedPassword, student.password, async (newHash) => {
        await query("UPDATE users SET password = $1 WHERE id = $2", [newHash, student.id]);
      })
    : false;

  if (student && studentPasswordOk) {
    const payload = await studentPayload(student);
    const token = createToken(payload);
    res.setHeader("X-Auth-Token", token);
    res.json(LoginResponse.parse({ ...payload, token }));
    return;
  }

  logger.warn({ login }, "Failed login attempt");
  res.status(401).json({ error: "Login yoki parol noto'g'ri" });
});

// GET /api/auth/bot-login?token=xxx
router.get("/auth/bot-login", async (req, res): Promise<void> => {
  const token = req.query["token"];
  if (typeof token !== "string" || !token) {
    res.status(400).json({ error: "Token kerak" });
    return;
  }

  const entry = parseMagicToken(token);
  if (!entry) {
    res.status(401).json({ error: "Token yaroqsiz" });
    return;
  }
  if (entry.expiresAt < Date.now()) {
    res.status(401).json({ error: "Token muddati o'tgan (15 daqiqa). Botdan qayta havolani oling." });
    return;
  }

  res.json(LoginResponse.parse({ ...entry.payload, token: createToken(entry.payload) }));
});

// GET /api/auth/me
router.get("/auth/me", async (req, res): Promise<void> => {
  const user = getAuthUser(req.headers.authorization);
  if (!user) {
    res.status(401).json({ error: "Autentifikatsiya talab qilinadi" });
    return;
  }
  res.json(GetMeResponse.parse(user));
});

// POST /api/auth/view-school { maktab_id: number | null }
// Bosh admin uchun: bitta maktabni "ko'rish" rejimiga o'tadi (yoki null = barcha maktablar).
// Yangi token qaytaradi — undan keyin barcha sahifalar o'sha maktabga filtrlanadi.
router.post("/auth/view-school", async (req, res): Promise<void> => {
  const user = getAuthUser(req.headers.authorization);
  if (!user || (user["role"] as string) !== "admin") {
    res.status(403).json({ error: "Faqat bosh administrator" });
    return;
  }
  const raw = (req.body as { maktab_id?: unknown })?.maktab_id;
  const mid = (raw === null || raw === undefined || raw === "") ? null : Number(raw);
  if (mid !== null && !Number.isInteger(mid)) {
    res.status(400).json({ error: "Noto'g'ri maktab raqami" });
    return;
  }
  // Tokenni qayta yasaymiz: eski muddat belgilarini olib tashlab, _viewMaktab ni qo'yamiz.
  const payload: Record<string, unknown> = { ...user, _viewMaktab: mid };
  delete payload["_issuedAt"];
  delete payload["_expiresAt"];
  const token = createToken(payload);
  res.setHeader("X-Auth-Token", token);
  res.json({ token, maktab_id: mid });
});

// POST /api/auth/logout
router.post("/auth/logout", async (_req, res): Promise<void> => {
  res.json(LogoutResponse.parse({ ok: true }));
});

export default router;
