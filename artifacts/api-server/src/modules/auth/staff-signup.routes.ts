// Xodim (o'qituvchi, direktor, o'rinbosar, zavuch) o'zi ro'yxatdan o'tadi: rahbariyat bergan ID → platforma uni taniydi → o'zi yaratgan parol.
//
//  Parolni hali o'zi yaratmagan (self_password = FALSE) hamma xodim o'tadi, oldin tayyor parol olganlar ham.
//  Eski parol yangisi yaratilgunga qadar ishlaydi. Har kim bir marta o'tadi; parolni unutsa,
//  rahbariyat qayta ochib beradi. password = '' bo'lgan hisobga hech qaysi yo'l bilan kirib bo'lmaydi.
import { Router, type IRouter, type Request } from "express";
import crypto from "node:crypto";
import { z } from "zod";
import { queryOne } from "../../lib/db.js";
import { alertAdmin } from "../../lib/admin-alert.js";
import { isRateLimited } from "../../lib/rate-limit.js";
import { Refusal } from "../../lib/reply-error.js";
import { staffByLogin, staffPayload } from "./account.js";
import { blokTozala, urinishOl, urinishQaytar, vaqtMatni } from "./kirish-blok.js";
import { selfPasswordReady } from "./self-password.js";
import { kontaktRaqami } from "./telegram-login.routes.js";
import { TELEFON_XATO, telefonRaqami, telefonSaqla } from "./telefon.js";
import { createToken, hashPassword, RAHBAR_SIGNUP_ROLES, SELF_SIGNUP_ROLES } from "./session.js";

const router: IRouter = Router();

const HOUR = 60 * 60_000;
const QURILMA_BEPUL = 3;   // bitta telefon: 3-xatoda bloklanadi
const IP_BEPUL = 15;       // bitta Wi-Fi'da butun maktab o'tadi
const HAMMASI_SOATIGA = 150; // ko'p manzildan ID terib ko'rishga qarshi

const LoginId = z.string().trim().regex(/^\d{4,8}$/);
const Tekshiruv = z.object({ login_id: LoginId });
const Body = z.object({ login_id: LoginId, password: z.string(), telefon: z.string().max(40).default(""), tg_kontakt: z.string().max(4000).optional() });

/** Parol qoidasi: 8–64 belgi, bo'sh joysiz, faqat raqamdan iborat emas */
export function passwordProblem(p: string): string | null {
  if (p.length < 8) return "Parol kamida 8 belgi bo'lsin";
  if (p.length > 64 || Buffer.byteLength(p) > 72) return "Parol juda uzun";
  if (/\s/.test(p)) return "Parolda bo'sh joy bo'lmasin";
  if (/^\d+$/.test(p)) return "Parolda kamida bitta harf bo'lsin";
  return null;
}

const LAVOZIM: Record<string, string> = { director: "direktor", zam_direktor: "direktor o'rinbosari", zavuch: "zavuch" };

class Kutish extends Refusal {
  constructor(public soniya: number, matn: string) { super(429, matn); }
}

interface Xodim { id: string; login: string; full_name: string; role: string; maktab: string; qurilma: string }

/** ID kimniki? Xato bo'lsa urinish sanaladi va kerak bo'lsa bloklanadi */
async function idEgasi(req: Request, loginId: string): Promise<Xodim> {
  await selfPasswordReady;
  // cf-connecting-ip ni Cloudflare o'zi yozadi, x-forwarded-for boshini esa mijoz soxtalashtira oladi
  const ip = String(req.headers["cf-connecting-ip"] ?? req.headers["x-forwarded-for"] ?? req.ip ?? "").split(",")[0]!.trim();
  const xesh = (s: string) => crypto.createHash("sha256").update(s).digest("base64url").slice(0, 32);
  const qurilma = String(req.headers["x-qurilma"] ?? "").slice(0, 64);
  const kalitlar = { ip: `xodim-ip:${xesh(ip)}`, qurilma: `xodim-q:${xesh(`${ip}|${qurilma}`)}` };

  const q = await urinishOl(kalitlar.qurilma, QURILMA_BEPUL);
  if (!q.ruxsat) throw new Kutish(q.kutish, `ID ko'p marta noto'g'ri kiritildi. ${vaqtMatni(q.kutish)}dan keyin qayta urinib ko'ring.`);
  const i = await urinishOl(kalitlar.ip, IP_BEPUL);
  if (!i.ruxsat) throw new Kutish(i.kutish, `Shu internetdan ID ko'p marta noto'g'ri kiritildi. ${vaqtMatni(i.kutish)}dan keyin qayta urinib ko'ring.`);

  const s = await queryOne<Omit<Xodim, "qurilma"> & { self_password: boolean }>(
    `SELECT s.id, s.login, s.full_name, s.role, s.self_password, COALESCE(m.nom, '') AS maktab
       FROM staff s LEFT JOIN maktablar m ON m.id = s.maktab_id WHERE s.login_id = $1 AND s.role = ANY($2)`, [loginId, SELF_SIGNUP_ROLES]);
  if (!s) {
    const kutish = Math.max(q.kutish, i.kutish);
    if (isRateLimited("xodim-hammasi", HAMMASI_SOATIGA, HOUR)) {
      alertAdmin("kirish", "O'qituvchilar ro'yxatdan o'tishida juda ko'p noto'g'ri ID kiritilyapti. Kimdir ID terib ko'rayotgan bo'lishi mumkin.");
      throw new Kutish(HOUR / 1000, "Hozir juda ko'p noto'g'ri urinish bo'lyapti. Bir soatdan keyin qayta urinib ko'ring.");
    }
    if (kutish > 0) throw new Kutish(kutish, `ID noto'g'ri. ${vaqtMatni(kutish)}dan keyin qayta urinib ko'ring.`);
    throw new Refusal(401, `ID noto'g'ri. Yana ${q.qoldi} ta urinish qoldi.`);
  }
  await urinishQaytar([kalitlar.qurilma, kalitlar.ip]);
  if (s.self_password) throw new Refusal(409, "Siz ro'yxatdan o'tgansiz. ID va o'zingiz yaratgan parol bilan kiring.");
  return { ...s, qurilma: kalitlar.qurilma };
}

function rad(res: Parameters<Parameters<IRouter["post"]>[1]>[1], err: unknown): void {
  if (!(err instanceof Refusal)) throw err;
  res.status(err.status).json({ error: err.message, ...(err instanceof Kutish ? { kutish: err.soniya } : {}), ...(err.status === 409 ? { code: "already_registered" } : {}) });
}

// POST /api/staff-signup/check { login_id } — ID to'g'rimi va kimniki
router.post("/staff-signup/check", async (req, res): Promise<void> => {
  const parsed = Tekshiruv.safeParse(req.body);
  if (!parsed.success) { res.status(400).json({ error: "ID ni to'liq kiriting" }); return; }
  try {
    const s = await idEgasi(req, parsed.data.login_id);
    res.json({ full_name: s.full_name, maktab: s.maktab });
  } catch (err) { rad(res, err); }
});

// POST /api/staff-signup { login_id, password, telefon, tg_kontakt? }
router.post("/staff-signup", async (req, res): Promise<void> => {
  const parsed = Body.safeParse(req.body);
  if (!parsed.success) { res.status(400).json({ error: "ID va parolni to'g'ri kiriting" }); return; }
  const { login_id, password } = parsed.data;
  const problem = passwordProblem(password);
  if (problem) { res.status(400).json({ error: problem }); return; }
  const tel = telefonRaqami(parsed.data.telefon), tg = telefonRaqami(kontaktRaqami(parsed.data.tg_kontakt) ?? "");
  if (!tel) { res.status(400).json({ code: "telefon", error: TELEFON_XATO }); return; }
  try {
    const s = await idEgasi(req, login_id);
    // NOT self_password sharti: bir vaqtda ikki kishi yuborsa, faqat birinchisi o'tadi
    const saved = await queryOne("UPDATE staff SET password = $1, self_password = TRUE WHERE id = $2 AND NOT self_password RETURNING id", [await hashPassword(password), s.id]);
    if (!saved) throw new Refusal(409, "Siz allaqachon ro'yxatdan o'tgansiz.");
    await telefonSaqla("staff", s.id, tel, tg);
    await blokTozala([s.qurilma]);
    // Rahbar hisobini boshqa odam egallab olmasin: bosh admin darrov biladi
    if (RAHBAR_SIGNUP_ROLES.includes(s.role)) alertAdmin("rahbar", `${s.maktab}: ${LAVOZIM[s.role]} o'ziga parol yaratdi. Bu uning o'zi bo'lmasa, "Xodimlar" bo'limida yangi parol bering.`, s.id);
    const payload = await staffPayload((await staffByLogin(s.login))!);
    const token = createToken(payload);
    res.setHeader("X-Auth-Token", token);
    res.status(201).json({ ...payload, token });
  } catch (err) { rad(res, err); }
});

export default router;
