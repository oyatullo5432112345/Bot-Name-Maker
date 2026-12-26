// Umumiy kirish yordamchilari: token, parol xeshi, foydalanuvchi va uning maktabi.
// Deyarli hamma modul shundan foydalanadi — bu yerda endpoint bo'lmaydi.
import type { Request, Response, NextFunction } from "express";
import crypto from "node:crypto";
import bcrypt from "bcryptjs";
import { logger } from "../../lib/logger.js";

// ─── Imzolangan token (HMAC-SHA256) ──────────────────────────────────────────
// Avval token faqat base64(JSON) edi — imzosiz, ya'ni har kim o'zi
// {"role":"admin",...} yasab, admin bo'lib kirishi mumkin edi.
// Endi har bir token maxfiy kalit bilan imzolanadi va imzo tekshirilmasa rad etiladi.
const TOKEN_SECRET = process.env["TOKEN_SECRET"] ?? process.env["JWT_SECRET"];
// Production'da maxfiy kalit bo'lmasa, server ishga tushmaydi.
// Aks holda hamma tokenni taxmin qilib soxta admin tokeni yasashi mumkin.
if (!TOKEN_SECRET && process.env["NODE_ENV"] === "production") {
  throw new Error("TOKEN_SECRET (yoki JWT_SECRET) production muhitida o'rnatilmagan. Server to'xtatildi.");
}
if (!TOKEN_SECRET) {
  logger.warn("TOKEN_SECRET o'rnatilmagan — faqat ishlab chiqish (dev) rejimi uchun vaqtinchalik kalit ishlatilmoqda.");
}
const SECRET = TOKEN_SECRET ?? "dev-only-secret-not-for-production";

// ─── Parol xesh(hash)lash (bcrypt) ───────────────────────────────────────────
// Eski bazada parollar oddiy matn (plaintext) holida saqlangan edi.
// Endi yangi parollar bcrypt bilan xeshlanadi. Eski (hali xeshlanmagan)
// parollar bilan ham kirish davom etadi — muvaffaqiyatli kirishda ular
// avtomatik ravishda bcrypt xeshiga "yangilanadi" (upgrade-on-login),
// shuning uchun alohida katta migratsiya oynasi shart emas.
const BCRYPT_ROUNDS = 10;

export const RAHBAR_SIGNUP_ROLES = ["director", "zam_direktor", "zavuch"];
/** Parolni o'zi yaratadigan xodimlar: o'qituvchilar ham, maktab rahbariyati ham */
export const SELF_SIGNUP_ROLES = ["teacher", "sinf_rahbari", "boshlangich_oqituvchi", "kutubxonachi", ...RAHBAR_SIGNUP_ROLES];

export async function hashPassword(plain: string): Promise<string> {
  return bcrypt.hash(plain, BCRYPT_ROUNDS);
}

function looksHashed(stored: string): boolean {
  return stored.startsWith("$2a$") || stored.startsWith("$2b$") || stored.startsWith("$2y$");
}

/**
 * Kiritilgan parolni bazadagi qiymat bilan solishtiradi.
 * - Agar bazada bcrypt xeshi bo'lsa — bcrypt.compare bilan tekshiradi.
 * - Agar bazada hali eski plaintext parol bo'lsa — to'g'ridan-to'g'ri
 *   solishtiradi (vaqt-doimiy taqqoslash bilan) va agar mos kelsa,
 *   `onUpgrade` callback orqali xeshlangan variantga yangilaydi.
 */
export async function verifyPassword(
  plain: string,
  stored: string,
  onUpgrade?: (newHash: string) => Promise<void>
): Promise<boolean> {
  if (!stored) return false; // parol hali yaratilmagan (o'qituvchi ro'yxatdan o'tmagan)
  if (looksHashed(stored)) {
    return bcrypt.compare(plain, stored);
  }
  const a = Buffer.from(plain);
  const b = Buffer.from(stored);
  const matches = a.length === b.length && crypto.timingSafeEqual(a, b);
  if (matches && onUpgrade) {
    const newHash = await hashPassword(plain);
    await onUpgrade(newHash).catch(() => { /* xeshni yangilab bo'lmasa ham kirishga ruxsat beramiz */ });
  }
  return matches;
}

// ─── Sessiya tokeni muddati ──────────────────────────────────────────────────
// Avval token muddatsiz edi (bir marta olingan token abadiy amal qilardi).
// Endi har bir sessiya tokeni 30 kundan keyin avtomatik eskiradi.
const SESSION_TTL_MS = 30 * 24 * 60 * 60 * 1000; // 30 kun

function sign(data: string): string {
  return crypto.createHmac("sha256", SECRET).update(data).digest("base64url");
}

/** Kirishga aloqasi yo'q kalitlar uchun imzo. `soha` har xil maqsaddagi imzolar bir-birining o'rniga o'tib ketmasligi uchun */
export const sohaImzosi = (soha: string, data: string): string => sign(`${soha}\n${data}`);

function createSignedToken(payload: unknown): string {
  const body = Buffer.from(JSON.stringify(payload)).toString("base64url");
  return `${body}.${sign(body)}`;
}

function parseSignedToken<T>(token: string): T | null {
  const parts = token.split(".");
  if (parts.length !== 2) return null;
  const [body, sig] = parts as [string, string];
  const expected = sign(body);
  const sigBuf = Buffer.from(sig);
  const expBuf = Buffer.from(expected);
  if (sigBuf.length !== expBuf.length || !crypto.timingSafeEqual(sigBuf, expBuf)) {
    return null;
  }
  try {
    return JSON.parse(Buffer.from(body, "base64url").toString("utf8")) as T;
  } catch {
    return null;
  }
}

interface MagicTokenData {
  payload: Record<string, unknown>;
  expiresAt: number;
}

export function createMagicToken(payload: Record<string, unknown>): string {
  const data: MagicTokenData = {
    payload,
    expiresAt: Date.now() + 15 * 60 * 1000,
  };
  return createSignedToken(data);
}

export function parseMagicToken(token: string): MagicTokenData | null {
  const data = parseSignedToken<MagicTokenData>(token);
  if (!data?.payload || !data.expiresAt) return null;
  return data;
}

// Bot /start havolasidagi token: odam saytga kirgach, shu Telegram akkaunti hisobiga ulanadi
// (POST /auth/telegram-link). `name` — ulashdan oldin odamga ko'rsatiladi.
export function createTgBindToken(tg: number, name: string): string {
  return createSignedToken({ tg, name, exp: Date.now() + 7 * 24 * 60 * 60 * 1000 });
}
export function parseTgBindToken(token: string): number | null {
  const d = parseSignedToken<{ tg?: number; exp?: number }>(token);
  if (!d || typeof d.tg !== "number" || typeof d.exp !== "number" || Date.now() > d.exp) return null;
  return d.tg;
}

export function createToken(payload: object, ttl = SESSION_TTL_MS): string {
  // Har bir sessiya tokeniga yaratilgan vaqt + amal qilish muddatini qo'shamiz.
  const withExpiry = { ...payload, _issuedAt: Date.now(), _expiresAt: Date.now() + ttl };
  return createSignedToken(withExpiry);
}

/** Sessiya tokeni (30 kun) — Telegram Mini App kirishi uchun ham ishlatiladi */
export function createSessionToken(payload: object): string {
  return createToken(payload);
}

function parseToken(token: string): Record<string, unknown> | null {
  const data = parseSignedToken<Record<string, unknown>>(token);
  if (!data) return null;
  const expiresAt = data["_expiresAt"] as number | undefined;
  // Eski (v1) tokenlarda _expiresAt yo'q edi — ularni ham vaqtincha qabul qilamiz,
  // lekin yangi login qilinganda ular avtomatik yangi, muddatli tokenga almashadi.
  if (typeof expiresAt === "number" && Date.now() > expiresAt) {
    return null;
  }
  return data;
}

// Arxivga o'tgan odamlar (staff.id, users.id): 30 kunlik tokeni bo'lsa ham kira olmaydi. Ro'yxat modules/arxiv/ombor.ts dan keladi.
const bekor = new Set<string>();
export const bekorQil = (ids: string[]): void => ids.forEach((id) => bekor.add(id));
export const qaytaOch = (id: string): void => { bekor.delete(id); };

// Boshqa sinfga ko'chirilganlar: tokenda eski sinf nomi yozilgan, qayta kirmasdan yangisi bilan ishlaydi (modules/sinf-kochirish)
const yangiSinf = new Map<string, { nom: string; ms: number }>();
export const sinfiOzgardi = (id: string, nom: string, ms: number): void => { yangiSinf.set(id, { nom, ms }); };

// Yangi o'quv yiliga o'tgan maktab: undan oldingi tokenda eski sinf nomi yozilgan, shuning uchun qayta kiriladi (rahbariyatga tegmaydi)
const maktabVaqti = new Map<number, number>();
export const eskiTokenlarniYop = (mid: number, ms: number): void => { maktabVaqti.set(mid, ms); };
const eskirgan = (u: Record<string, unknown>): boolean =>
  !MANAGE_ROLES.includes(String(u["role"])) && Number(u["_issuedAt"] ?? 0) < (maktabVaqti.get(Number(u["maktab_id"] ?? 3)) ?? 0);

export function getAuthUser(authHeader: string | undefined): Record<string, unknown> | null {
  if (!authHeader?.startsWith("Bearer ")) return null;
  const user = parseToken(authHeader.slice(7));
  if (!user || bekor.has(String(user["id"])) || eskirgan(user)) return null;
  const s = yangiSinf.get(String(user["id"]));
  return s && Number(user["_issuedAt"] ?? 0) < s.ms ? { ...user, class_name: s.nom || null } : user;
}

// ─── KO'P MAKTABLI IZOLYATSIYA ───────────────────────────────────────────────
//  schoolOf: foydalanuvchi qaysi maktabni ko'radi.
//   • admin (tuman super-admini) → null = BARCHA maktablar (filtr yo'q)
//   • boshqalar → o'z maktab_id si (eski tokenda yo'q bo'lsa 3 — hozirgi maktab)
//  Har bir route SELECT/INSERT/UPDATE/DELETE da shu bilan filtrlanadi.
export function schoolOf(user: Record<string, unknown> | null | undefined): number | null {
  if (!user) return null;
  if ((user["role"] as string) === "admin") {
    // Bosh admin bitta maktabni "ko'rish" rejimiga o'tsa — o'sha maktab (token ichida _viewMaktab).
    // Aks holda null = BARCHA maktablar (aralash ko'rinish).
    const v = user["_viewMaktab"];
    return typeof v === "number" ? v : null;
  }
  if (user["role"] === "tuman_rahbari") return -1; // hech bir maktabniki emas: faqat /tuman/... dan o'qiydi
  const m = user["maktab_id"];
  return typeof m === "number" ? m : 3;
}

export function requireAuth(req: Request, res: Response, next: NextFunction): void {
  const user = getAuthUser(req.headers.authorization);
  if (!user) {
    res.status(401).json({ error: "Avtorizatsiya talab etiladi" });
    return;
  }
  (req as Request & { user: Record<string, unknown> }).user = user;
  next();
}

// Maktab ma'lumotini (o'quvchi, sinf, xodim, jadval) o'zgartira oladigan rollar
export const MANAGE_ROLES = ["admin", "director", "zam_direktor", "zavuch"];

/** requireAuth + rol tekshiruvi: ro'yxatda yo'q rolga 403 */
export function requireRole(...roles: string[]) {
  // Nomi scripts/check-routes.mjs ro'yxatida ko'rinadi: himoya olib tashlansa CI to'xtaydi
  return function requireRole(req: Request, res: Response, next: NextFunction): void {
    requireAuth(req, res, () => {
      const role = String((req as Request & { user: Record<string, unknown> }).user["role"] ?? "");
      if (!roles.includes(role)) {
        res.status(403).json({ error: "Ruxsat yo'q" });
        return;
      }
      next();
    });
  };
}
export const requireManager = requireRole(...MANAGE_ROLES);

const ADMIN_PASSWORD = (process.env["ADMIN_PASSWORD"] ?? process.env["ADMIN_ID"] ?? "").trim();
/** Bosh admin paroli. Env'da parol yo'q bo'lsa hech qachon mos kelmaydi. */
export function adminPasswordOk(password: string): boolean {
  return ADMIN_PASSWORD !== "" && password.trim() === ADMIN_PASSWORD;
}
