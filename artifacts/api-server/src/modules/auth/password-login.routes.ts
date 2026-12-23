// Login+parol, PIN, bot havolasi orqali kirish; sessiya (me, view-school, logout).
import { Router, type IRouter } from "express";
import { z } from "zod";
import { isRateLimited } from "../../lib/rate-limit.js";
import { query, queryOne } from "../../lib/db.js";
import {
  LoginBody,
  LoginResponse,
  GetMeResponse,
  LogoutResponse,
} from "@workspace/api-zod";
import { logger } from "../../lib/logger.js";
import {
  createToken, getAuthUser, hashPassword, parseMagicToken, parseTgBindToken, verifyPassword,
} from "./session.js";

const router: IRouter = Router();

// #12/#13: bosqichma-bosqich o'quvchi kirishi uchun ustunlar.
//   classes.smena — sinf qaysi smenada (1/2); faqat 2 smenali maktablarda ishlatiladi.
//   users.pin_set — o'quvchi o'zining 4 xonali / chizma parolini o'rnatganmi.
void query(`ALTER TABLE classes ADD COLUMN IF NOT EXISTS smena SMALLINT;`).catch(() => { /* migratsiya yaratadi */ });
void query(`ALTER TABLE users ADD COLUMN IF NOT EXISTS pin_set BOOLEAN NOT NULL DEFAULT FALSE;`).catch(() => { /* migratsiya yaratadi */ });

const ADMIN_ID = process.env["ADMIN_ID"] ?? "";
const ADMIN_PASSWORD = process.env["ADMIN_PASSWORD"] ?? ADMIN_ID;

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
  if (isRateLimited(`login-ip:${ip}`, 30, 15 * 60_000) || isRateLimited(`login-user:${trimmedLogin}`, 8, 15 * 60_000)) {
    res.status(429).json({ error: "Juda ko'p noto'g'ri urinish. 15 daqiqadan keyin qayta urinib ko'ring." });
    return;
  }

  // Admin paroli bo'sh bo'lsa (env sozlanmagan) — admin login qabul qilinmaydi (xavfsizlik)
  if (trimmedLogin === "admin" && ADMIN_PASSWORD.trim() !== "" && trimmedPassword === ADMIN_PASSWORD.trim()) {
    const payload = {
      id: "admin",
      role: "admin",
      full_name: "Administrator",
      login: "admin",
      class_name: null,
      class_id: null,
      telegram_id: null,
      maktab_id: null, // tuman super-admini — barcha maktablar (token ichida qoladi)
    };
    const token = createToken(payload);
    res.setHeader("X-Auth-Token", token);
    res.json(LoginResponse.parse({ ...payload, token }));
    return;
  }

  type StaffRow = { id: string; full_name: string; role: string; class_id: string | null; login: string; password: string; telegram_id: number | null; subjects?: string[] | null; can_teach?: boolean; pro_expires_at?: string | null; maktab_id?: number | null };

  const staff = await queryOne<StaffRow>(
    "SELECT id, full_name, role, class_id, login, password, telegram_id, subjects, can_teach, pro_expires_at, maktab_id FROM staff WHERE LOWER(login) = LOWER($1)",
    [trimmedLogin]
  );

  const staffPasswordOk = staff
    ? await verifyPassword(trimmedPassword, staff.password, async (newHash) => {
        await query("UPDATE staff SET password = $1 WHERE id = $2", [newHash, staff.id]);
      })
    : false;

  if (staff && staffPasswordOk) {
    let class_name: string | null = null;
    if (staff.class_id) {
      const cls = await queryOne<{ name: string }>("SELECT name FROM classes WHERE id = $1", [staff.class_id]);
      class_name = cls?.name ?? null;
    }
    const isTeachingRole = ["teacher", "sinf_rahbari"].includes(staff.role);
    const subjects = isTeachingRole ? (staff.subjects ?? []) : undefined;
    const payload = {
      id: staff.id,
      role: staff.role,
      full_name: staff.full_name,
      login: staff.login,
      class_name,
      class_id: staff.class_id,
      telegram_id: staff.telegram_id,
      subjects,
      can_teach: staff.can_teach ?? false,
      pro_expires_at: (staff as Record<string, unknown>)["pro_expires_at"] as string | null ?? null,
      maktab_id: staff.role === "admin" ? null : (staff.maktab_id ?? 3),
    };
    const token = createToken(payload);
    res.setHeader("X-Auth-Token", token);
    res.json(LoginResponse.parse({ ...payload, token }));
    return;
  }

  type StudentRow = { id: string; telegram_id: number; full_name: string; class_name: string; login: string; password: string; pro_expires_at?: string | null; maktab_id?: number | null };

  const student = await queryOne<StudentRow>(
    "SELECT id, telegram_id, full_name, class_name, login, password, pro_expires_at, maktab_id FROM users WHERE LOWER(login) = LOWER($1)",
    [trimmedLogin]
  );

  const studentPasswordOk = student
    ? await verifyPassword(trimmedPassword, student.password, async (newHash) => {
        await query("UPDATE users SET password = $1 WHERE id = $2", [newHash, student.id]);
      })
    : false;

  if (student && studentPasswordOk) {
    const cls = await queryOne<{ id: string }>("SELECT id FROM classes WHERE name = $1", [student.class_name]);
    const payload = {
      id: student.id ?? String(student.telegram_id),
      role: "student",
      full_name: student.full_name,
      login: student.login,
      class_name: student.class_name,
      class_id: cls?.id ?? null,
      telegram_id: student.telegram_id,
      pro_expires_at: (student as Record<string, unknown>)["pro_expires_at"] as string | null ?? null,
      maktab_id: student.maktab_id ?? 3,
    };
    const token = createToken(payload);
    res.setHeader("X-Auth-Token", token);
    res.json(LoginResponse.parse({ ...payload, token }));
    return;
  }

  logger.warn({ login }, "Failed login attempt");
  res.status(401).json({ error: "Login yoki parol noto'g'ri" });
});

// 4) PIN bilan kirish. pin_set=false bo'lsa — birinchi marta o'rnatiladi; aks holda tekshiriladi.
//    pin — 4 xonali kod YOKI chizma (pattern, masalan "0-1-2-5-8") — ikkisi ham matn sifatida keladi.
const PinLoginBody = z.object({ login: z.string().min(1), pin: z.string().min(4).max(64), tg: z.string().max(400).optional() });
router.post("/auth/pin-login", async (req, res): Promise<void> => {
  const parsed = PinLoginBody.safeParse(req.body);
  if (!parsed.success) { res.status(400).json({ error: "Noto'g'ri so'rov" }); return; }
  const login = parsed.data.login.trim();
  const pin = parsed.data.pin.trim();
  type Row = { id: string; telegram_id: number; full_name: string; class_name: string; login: string; password: string; pro_expires_at?: string | null; maktab_id?: number | null; pin_set?: boolean };
  const student = await queryOne<Row>(
    "SELECT id, telegram_id, full_name, class_name, login, password, pro_expires_at, maktab_id, COALESCE(pin_set,false) AS pin_set FROM users WHERE LOWER(login) = LOWER($1)",
    [login]
  );
  if (!student) { res.status(404).json({ error: "O'quvchi topilmadi" }); return; }
  if (student.pin_set) {
    const ok = await verifyPassword(pin, student.password, async (newHash) => {
      await query("UPDATE users SET password = $1 WHERE id = $2", [newHash, student.id]);
    });
    if (!ok) { res.status(401).json({ error: "Parol noto'g'ri" }); return; }
  } else {
    const hash = await hashPassword(pin);
    await query("UPDATE users SET password = $1, pin_set = TRUE WHERE id = $2", [hash, student.id]);
  }
  // Bot /start dan kelgan bo'lsa (tg token) va o'quvchiga hali Telegram bog'lanmagan bo'lsa —
  // telegram_id ni bog'laymiz (davomat bildirishnomalari ishlashi uchun). Best-effort.
  let boundTg = student.telegram_id;
  if (parsed.data.tg && (!student.telegram_id || Number(student.telegram_id) === 0)) {
    const tg = parseTgBindToken(parsed.data.tg);
    if (tg) {
      try {
        await query("UPDATE users SET telegram_id = $1 WHERE id = $2 AND (telegram_id IS NULL OR telegram_id = 0)", [tg, student.id]);
        boundTg = tg;
      } catch { /* telegram_id band bo'lishi mumkin — bildirishnomasiz davom etadi */ }
    }
  }
  const cls = await queryOne<{ id: string }>("SELECT id FROM classes WHERE name = $1 AND maktab_id = $2", [student.class_name, student.maktab_id ?? 3]);
  const payload = {
    id: student.id ?? String(student.telegram_id),
    role: "student",
    full_name: student.full_name,
    login: student.login,
    class_name: student.class_name,
    class_id: cls?.id ?? null,
    telegram_id: boundTg,
    pro_expires_at: (student as Record<string, unknown>)["pro_expires_at"] as string | null ?? null,
    maktab_id: student.maktab_id ?? 3,
  };
  const token = createToken(payload);
  res.setHeader("X-Auth-Token", token);
  res.json(LoginResponse.parse({ ...payload, token }));
});

// POST /api/auth/register
// MAHFIY KOD bilan ro'yxatdan o'tish BEKOR QILINDI.
// Endi hisobni maktab ma'muriyati ochadi; o'quvchi Face ID yoki 5 xonali ID bilan kiradi.
router.post("/auth/register", async (_req, res): Promise<void> => {
  res.status(410).json({ error: "Ro'yxatdan o'tish yopilgan. Hisob maktab ma'muriyati tomonidan beriladi. Face ID yoki 5 xonali ID bilan kiring." });
  return;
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

  // maktab_id ni token ichiga qo'shamiz (bot payloadida bo'lmasligi mumkin) —
  // login bo'yicha DB dan qidiramiz. Admin → null (barcha maktablar).
  const p = entry.payload as Record<string, unknown>;
  let maktab_id: number | null = (typeof p["maktab_id"] === "number" ? (p["maktab_id"] as number) : null);
  if (maktab_id === null && p["role"] !== "admin" && typeof p["login"] === "string") {
    const row = await queryOne<{ maktab_id: number }>(
      p["role"] === "student"
        ? "SELECT maktab_id FROM users WHERE login = $1"
        : "SELECT maktab_id FROM staff WHERE login = $1",
      [p["login"]],
    ).catch(() => null);
    maktab_id = row?.maktab_id ?? 3;
  }
  const authToken = createToken({ ...entry.payload, maktab_id });
  res.json(LoginResponse.parse({ ...entry.payload, token: authToken }));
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
