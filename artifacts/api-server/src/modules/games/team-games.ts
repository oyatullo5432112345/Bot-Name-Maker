// Jamoaviy o'yinlar (doska, charxpalak) uchun umumiy: kim kira oladi, qaysi o'yinni ko'radi
import type { Request } from "express";
import { queryOne } from "../../lib/db.js";
import { requireRole, getAuthUser, schoolOf } from "../auth/session.js";

export const requireGameStaff = requireRole(
  "admin", "director", "zam_direktor", "zavuch", "teacher", "sinf_rahbari", "boshlangich_oqituvchi",
);

export function currentUser(req: Request): { login: string; school: number | null } {
  const user = getAuthUser(req.headers.authorization);
  return { login: user?.["login"] as string, school: schoolOf(user) };
}

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
export const isUuid = (v: unknown): v is string => typeof v === "string" && UUID.test(v);

/** O'yinni faqat o'z maktabi ichidan topadi; topilmasa null */
export async function findGame<T>(table: "board_games" | "wheel_games", req: Request): Promise<T | null> {
  const id = req.params["id"];
  if (!isUuid(id)) return null;
  const { school } = currentUser(req);
  return queryOne<T>(`SELECT * FROM ${table} WHERE id = $1 AND ($2::int IS NULL OR maktab_id = $2)`, [id, school]);
}

export const newTeams = (count: number, names?: string[]) =>
  Array.from({ length: count }, (_, i) => ({ name: names?.[i] ?? `${i + 1}-jamoa`, score: 0 }));
