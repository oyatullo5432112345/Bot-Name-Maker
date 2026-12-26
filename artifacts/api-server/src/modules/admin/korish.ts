// Bosh admin foydalanuvchining sahifasini uning ko'zi bilan ko'radi. Tokenda `_korish` turadi: hech narsa yozilmaydi va odam "faol" bo'lib qolmaydi.
import type { NextFunction, Request, Response } from "express";
import { getAuthUser } from "../auth/session.js";

export const KORISH_MS = 60 * 60_000;
export const korishda = (u: object | null | undefined): boolean => !!u && "_korish" in u;

export function korishChegarasi(req: Request, res: Response, next: NextFunction): void {
  const t = req.query["t"]; // kutubxona fayli tokenni manzilda ham qabul qiladi
  const oila = req.headers["x-ota-ona"]; // namuna ota-ona sahifasida token shu sarlavhada keladi
  const korayapti = [req.headers.authorization ?? (typeof t === "string" ? `Bearer ${t}` : undefined), typeof oila === "string" ? `Bearer ${oila}` : undefined].some((s) => korishda(getAuthUser(s)));
  if (!korayapti || ["GET", "HEAD"].includes(req.method) || (req.method === "POST" && req.path === "/auth/logout")) { next(); return; }
  res.status(403).json({ error: "Siz bu sahifani faqat ko'ryapsiz" });
}
