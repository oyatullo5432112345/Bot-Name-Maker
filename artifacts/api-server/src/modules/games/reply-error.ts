import type { Response } from "express";

/** Foydalanuvchiga ko'rsatiladigan rad javobi: tranzaksiya ichidan tashlansa, u ham bekor bo'ladi. */
export class Refusal extends Error {
  constructor(public status: number, message: string) { super(message); }
}

export function replyError(res: Response, err: unknown): void {
  const status = err instanceof Refusal ? err.status : 500;
  res.status(status).json({ error: (err as Error).message });
}
