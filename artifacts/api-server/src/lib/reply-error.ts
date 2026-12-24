import type { Response } from "express";
import { alertAdmin } from "./admin-alert.js";

/** Foydalanuvchiga ko'rsatiladigan rad javobi: tranzaksiya ichidan tashlansa, u ham bekor bo'ladi. */
export class Refusal extends Error {
  constructor(public status: number, message: string) { super(message); }
}

export function replyError(res: Response, err: unknown): void {
  const status = err instanceof Refusal ? err.status : 500;
  if (status === 500) alertAdmin("sayt-xato", "Kimdir sahifada ma'lumot o'rniga xato ko'rdi. Bir marta bo'lsa, xavotir olmang; takrorlansa, tafsiloti server logida.");
  res.status(status).json({ error: (err as Error).message });
}
