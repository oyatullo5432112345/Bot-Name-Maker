// O'quvchi: ro'yxatdan o'tish va kirish — ikkalasi ham maktab bergan 4 xonali ID bilan.
//
//  1. Maktab o'quvchini qo'shadi — tizim ID beradi (users.login_id).
//  2. O'quvchi "Ro'yxatdan o'tish"da ismini tanlab, shu ID va telefon raqamini kiritadi (users.pin_set = TRUE).
//  3. Keyin har safar shu ID bilan kiradi.
//
//  Eski o'quvchilar: ilgari ID o'rniga istalgan kodni o'rnatish mumkin edi. O'sha kod hozircha
//  ishlaydi, lekin o'quvchi haqiqiy ID si bilan bir marta kirsa — bekor bo'ladi.
import { Router, type IRouter, type Request } from "express";
import crypto from "node:crypto";
import { z } from "zod";
import { LoginResponse } from "@workspace/api-zod";
import { query } from "../../lib/db.js";
import { alertAdmin } from "../../lib/admin-alert.js";
import { clearRateLimit, isRateLimited } from "../../lib/rate-limit.js";
import { studentByLogin, studentPayload, type StudentAccount } from "./account.js";
import { kontaktRaqami } from "./telegram-login.routes.js";
import { TELEFON_XATO, telefonRaqami, telefonSaqla } from "./telefon.js";
import { createToken, hashPassword, verifyPassword } from "./session.js";

const router: IRouter = Router();

const WINDOW_MS = 15 * 60_000;
const Body = z.object({ login: z.string().min(1).max(100), pin: z.string().min(4).max(64) });
const Royxat = Body.extend({ telefon: z.string().max(40).default(""), tg_kontakt: z.string().max(4000).optional() });

function sameId(a: string, b: string | null): boolean {
  if (!b) return false;
  const x = Buffer.from(a), y = Buffer.from(b);
  return x.length === y.length && crypto.timingSafeEqual(x, y);
}

// ID bor-yo'g'i 4 xonali: har o'quvchiga 8 ta urinish. IP chegarasi keng — butun sinf bitta Wi-Fi'da bo'ladi.
function tooMany(req: Request, login: string): boolean {
  const ip = String(req.headers["x-forwarded-for"] ?? req.ip ?? "").split(",")[0]!.trim();
  if (isRateLimited(`student:${login.toLowerCase()}`, 8, WINDOW_MS)) return true;
  const ipLimited = isRateLimited(`student-ip:${ip}`, 300, WINDOW_MS);
  if (ipLimited) alertAdmin("kirish", "Bir joydan juda ko'p o'quvchi ID si sinab ko'rildi. Kirish vaqtincha to'xtatildi.");
  return ipLimited;
}

async function openSession(s: StudentAccount) {
  const payload = await studentPayload(s);
  return LoginResponse.parse({ ...payload, token: createToken(payload) });
}

const TOO_MANY = "Juda ko'p noto'g'ri urinish. 15 daqiqadan keyin qayta urinib ko'ring.";
const WRONG_ID = "ID noto'g'ri. Sinf rahbaringiz bergan 4 xonali ID ni kiriting.";
const NO_ID = "Sizga hali ID berilmagan. Sinf rahbaringizga ayting.";

// POST /api/auth/register { login, pin } — ro'yxatdan o'tish: ID mos kelsagina hisob faollashadi
router.post("/auth/register", async (req, res): Promise<void> => {
  const parsed = Royxat.safeParse(req.body);
  if (!parsed.success) { res.status(400).json({ error: "Noto'g'ri so'rov" }); return; }
  const login = parsed.data.login.trim(), pin = parsed.data.pin.trim();
  if (tooMany(req, login)) { res.status(429).json({ error: TOO_MANY }); return; }

  const s = await studentByLogin(login);
  if (!s) { res.status(404).json({ error: "O'quvchi topilmadi" }); return; }
  if (s.pin_set) {
    res.status(409).json({ code: "already_registered", error: "Siz allaqachon ro'yxatdan o'tgansiz. ID bilan kiring." });
    return;
  }
  if (!s.login_id) { res.status(403).json({ error: NO_ID }); return; }
  if (!sameId(pin, s.login_id)) { res.status(401).json({ error: WRONG_ID }); return; }
  const tel = telefonRaqami(parsed.data.telefon), tg = telefonRaqami(kontaktRaqami(parsed.data.tg_kontakt) ?? "");
  if (!tel) { res.status(400).json({ code: "telefon", error: TELEFON_XATO }); return; }

  await telefonSaqla("users", String(s.id), tel, tg);
  await query("UPDATE users SET password = $1, pin_set = TRUE WHERE id = $2", [await hashPassword(pin), s.id]);
  clearRateLimit(`student:${login.toLowerCase()}`);
  const out = await openSession(s);
  res.setHeader("X-Auth-Token", out.token ?? "");
  res.status(201).json(out);
});

// POST /api/auth/pin-login { login, pin } — ro'yxatdan o'tgan o'quvchining kirishi
router.post("/auth/pin-login", async (req, res): Promise<void> => {
  const parsed = Body.safeParse(req.body);
  if (!parsed.success) { res.status(400).json({ error: "Noto'g'ri so'rov" }); return; }
  const login = parsed.data.login.trim(), pin = parsed.data.pin.trim();
  if (tooMany(req, login)) { res.status(429).json({ error: TOO_MANY }); return; }

  const s = await studentByLogin(login);
  if (!s) { res.status(404).json({ error: "O'quvchi topilmadi" }); return; }
  const idOk = sameId(pin, s.login_id);

  if (!s.pin_set) {
    if (!s.login_id) { res.status(403).json({ error: NO_ID }); return; }
    if (!idOk) { res.status(401).json({ error: WRONG_ID }); return; }
    res.status(409).json({ code: "not_registered", error: "ID to'g'ri, lekin siz hali ro'yxatdan o'tmagansiz." });
    return;
  }

  const storedOk = await verifyPassword(pin, s.password);
  if (!idOk && !storedOk) { res.status(401).json({ error: WRONG_ID }); return; }
  // Haqiqiy egasi ID bilan kirdi — ilgari o'rnatilgan boshqa kod endi ishlamaydi
  if (idOk && !storedOk) await query("UPDATE users SET password = $1 WHERE id = $2", [await hashPassword(pin), s.id]);
  clearRateLimit(`student:${login.toLowerCase()}`);
  const out = await openSession(s);
  res.setHeader("X-Auth-Token", out.token ?? "");
  res.json(out);
});

export default router;
