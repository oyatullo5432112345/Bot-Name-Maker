// Face ID endpointlari uchun ruxsat tekshiruvi va xatolarni bir xil qaytarish.
import type { Request, RequestHandler, Response } from "express";
import { logger } from "../../lib/logger.js";
import { Refusal, replyError } from "../../lib/reply-error.js";
import { getAuthUser, schoolOf } from "../auth/session.js";
import { isMsgPaused } from "./settings.js";

export const MANAGE = ["admin", "director", "zam_direktor", "zavuch"];
export const CLASS_ROLES = ["sinf_rahbari", "boshlangich_oqituvchi"];
/** O'z sinfi bilan ishlaydiganlar va rahbariyat */
export const CLASS_AND_MANAGE = [...MANAGE, ...CLASS_ROLES];
export const ENROLL = [...CLASS_AND_MANAGE, "teacher"];

export type AuthUser = Record<string, unknown> & {
  role: string; login: string; class_name?: string | null; full_name?: string;
};

type Handler = (user: AuthUser, req: Request, res: Response) => Promise<unknown>;

/** Rol tekshiriladi, qaytgan qiymat JSON bo'lib ketadi, Refusal — tushunarli xato bo'lib. */
export function allow(roles: string[], handler: Handler, denied = "Ruxsat yo'q"): RequestHandler {
  return async (req, res) => {
    const u = getAuthUser(req.headers.authorization) as AuthUser | null;
    if (!u) { res.status(401).json({ error: "Avtorizatsiya talab etiladi" }); return; }
    if (roles.length && !roles.includes(String(u.role))) { res.status(403).json({ error: denied }); return; }
    try {
      const body = await handler(u, req, res);
      if (!res.headersSent) res.json(body);
    } catch (err) {
      if (!(err instanceof Refusal)) logger.error({ err, path: req.path }, "Face ID so'rovida xato");
      if (!res.headersSent) replyError(res, err);
    }
  };
}

export const isManager = (u: AuthUser) => MANAGE.includes(String(u.role));

/** Sinf rahbari faqat o'z sinfini boshqaradi */
export function canTouchClass(u: AuthUser, className: string): boolean {
  return isManager(u) || (!!u.class_name && u.class_name === className);
}
export function assertClass(u: AuthUser, className: string, message = "Bu sizga biriktirilmagan"): void {
  if (!canTouchClass(u, className)) throw new Refusal(403, message);
}

/** Belgi qo'ygan odamning ismi */
export const nameOf = (u: AuthUser) => String(u.full_name ?? u.login ?? "").trim();

/** Bitta maktab bo'yicha ishlaydigan amallar uchun; admin avval maktabni tanlashi kerak */
export function chosenSchool(u: AuthUser): number {
  const mid = schoolOf(u);
  if (mid === null) throw new Refusal(400, "Avval maktabni tanlang");
  return mid;
}

/** Guruhlarga xabar yuborishdan oldin: maktab tanlangan va xabarlar pauzada emas */
export async function schoolForMessages(u: AuthUser): Promise<number> {
  const mid = chosenSchool(u);
  if (await isMsgPaused(mid)) throw new Refusal(409, "Davomat xabarlari pauzada. Avval pauzani o'chiring");
  return mid;
}
