import type { ErrorRequestHandler, Response } from "express";
import { alertAdmin } from "./admin-alert.js";
import { logger } from "./logger.js";

/** Foydalanuvchiga ko'rsatiladigan rad javobi: tranzaksiya ichidan tashlansa, u ham bekor bo'ladi. */
export class Refusal extends Error {
  constructor(public status: number, message: string) { super(message); }
}

// Postgres qiymatni o'qiy olmadi: ID, sana yoki son noto'g'ri yuborilgan. Bu server nosozligi emas
const YOMON_QIYMAT = new Set(["22P02", "22003", "22007", "22008", "22021", "22P05"]);

export function replyError(res: Response, err: unknown): void {
  if (res.headersSent) { logger.error({ err }, "Javob yuborilgandan keyin xato"); res.end(); return; }
  if (err instanceof Refusal) { res.status(err.status).json({ error: err.message }); return; }
  if (YOMON_QIYMAT.has(String((err as { code?: unknown } | null)?.code))) {
    res.status(400).json({ error: "Ma'lumot noto'g'ri yuborildi. Sahifani yangilab, qayta urinib ko'ring." });
    return;
  }
  // Bazaning inglizcha matni odamga chiqmaydi, sababi logda qoladi
  logger.error({ err }, "So'rovda xato");
  alertAdmin("sayt-xato", "Kimdir sahifada ma'lumot o'rniga xato ko'rdi. Bir marta bo'lsa, xavotir olmang; takrorlansa, tafsiloti server logida.");
  res.status(500).json({ error: "Serverda xato chiqdi. Birozdan keyin qayta urinib ko'ring." });
}

/** Hech bir yo'l ushlamagan xato: javob doim JSON bo'ladi, Express sahifasi (HTML) emas */
export const oxirgiXato: ErrorRequestHandler = (err, _req, res, _next) => {
  const { status: s, expose } = err as { status?: unknown; expose?: unknown };
  const status = expose === true || err instanceof URIError ? Number(s) : 500;
  // Tana o'qilmadi (buzilgan JSON, juda katta fayl) yoki manzil noto'g'ri
  if (!(err instanceof Refusal) && status >= 400 && status < 500 && !res.headersSent) {
    res.status(status).json({ error: status === 413 ? "Fayl juda katta. Kichikroq fayl yuboring." : "So'rov noto'g'ri yuborildi" });
    return;
  }
  replyError(res, err);
};
