// Xalq ta'limi bo'limi rahbari faqat ko'radi. Ro'yxatda yo'q har qanday so'rov shu yerda to'xtaydi,
// shuning uchun keyin qo'shilgan bo'lim ham unga o'zidan o'zi ochilib qolmaydi.
import type { NextFunction, Request, Response } from "express";
import { logger } from "../../lib/logger.js";
import { getAuthUser } from "../auth/session.js";
import { namunami } from "../admin/namuna.js";
import { rahbarFaol, TUMAN_ROL } from "./rahbarlar.js";

const KORADI = [
  /^\/tuman\/umumiy$/, /^\/tuman\/maktab\/\d+$/,
  /^\/auth\/me$/, /^\/maktablar\/(mine|public|lavha)$/, /^\/maktablar\/\d+\/rasm$/,
  /^\/kuzatuv\/(maktablar|kameralar)$/, // ulanishning o'zini watch-hub.ts tekshiradi
  /^\/iqtiboslar$/, /^\/healthz?$/,
];

export function tumanChegarasi(req: Request, res: Response, next: NextFunction): void {
  const t = req.query["t"]; // kutubxona fayli tokenni manzilda ham qabul qiladi
  const user = getAuthUser(req.headers.authorization ?? (typeof t === "string" ? `Bearer ${t}` : undefined));
  if (user?.["role"] !== TUMAN_ROL) { next(); return; }
  if (req.method === "POST" && req.path === "/auth/logout") { next(); return; }
  if (!["GET", "HEAD"].includes(req.method) || !KORADI.some((y) => y.test(req.path))) {
    res.status(403).json({ error: "Sizda faqat ko'rish huquqi bor" });
    return;
  }
  (namunami(user) ? Promise.resolve(true) : rahbarFaol(String(user["id"]))).then(
    (faol) => { if (faol) next(); else res.status(401).json({ error: "Ruxsatingiz bekor qilingan" }); },
    (err: unknown) => { logger.error({ err }, "tuman rahbari tekshiruvi"); res.status(500).json({ error: "Server xatosi" }); });
}
