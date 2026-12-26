// To'lov muddati tugagan o'quvchi: kabineti yopiladi. Kirish, to'lov, tangani Pro ga almashtirish, testlar, davomat, e'lonlar va yordam doim ochiq.
import type { NextFunction, Request, Response } from "express";
import { logger } from "../../lib/logger.js";
import { getAuthUser } from "../auth/session.js";
import { holati } from "./hisob.js";

const OCHIQ = /^\/(auth|tolov|maktablar|monitoring|support|announcements|faceid|iqtiboslar|healthz?|public|activity|oila|settings|classes|ota-ona|sababli|oquv-markaz|tanga\/(my|shop|pro)|reklama|videolar)(\/|$)/i;

export function tolovChegarasi(req: Request, res: Response, next: NextFunction): void {
  if (OCHIQ.test(req.path)) { next(); return; }
  const t = req.query["t"];
  const u = getAuthUser(req.headers.authorization ?? (typeof t === "string" ? `Bearer ${t}` : undefined));
  if (u?.["role"] !== "student") { next(); return; }
  holati(String(u["login"])).then(
    (h) => { if (h.yopiq) res.status(402).json({ error: "To'lov muddati tugagan. \"To'lov\" bo'limini oching." }); else next(); },
    (err: unknown) => { logger.error({ err }, "To'lov tekshiruvi"); next(); }); // bizdagi xato tufayli bola yopilib qolmasin
}
