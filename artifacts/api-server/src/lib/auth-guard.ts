// Rol bo'yicha ruxsat: requireRole("admin", "teacher") kabi.
// Rol har so'rovda token ichidan olinadi (token imzosi tekshirilgan bo'ladi).

import type { NextFunction, Request, Response } from "express";
import { getAuthUser } from "../routes/auth.js";

export function requireRole(...roles: string[]) {
  return (req: Request, res: Response, next: NextFunction): void => {
    const user = getAuthUser(req.headers.authorization);
    if (!user) {
      res.status(401).json({ error: "Avtorizatsiya talab etiladi" });
      return;
    }
    const role = String(user["role"] ?? "");
    if (!roles.includes(role)) {
      res.status(403).json({ error: "Bu amal uchun ruxsat yo'q" });
      return;
    }
    (req as Request & { user: Record<string, unknown> }).user = user;
    next();
  };
}
