// Ota-ona havolasining kaliti: havola raqami + server imzosi. Bazani ko'rgan odam ham kalitni yasay olmaydi.
import crypto from "node:crypto";
import type { Request } from "express";
import { queryOne } from "../../lib/db.js";
import { isRateLimited } from "../../lib/rate-limit.js";
import { Refusal } from "../../lib/reply-error.js";
import { sohaImzosi } from "../auth/session.js";
import { tayyor } from "./schema.js";

const imzo = (id: string) => sohaImzosi("ota-ona", id).slice(0, 22);

export const kalitYasa = (id: string): string => Buffer.from(id.replaceAll("-", ""), "hex").toString("base64url") + imzo(id);

export function kalitdanId(kalit: string): string | null {
  if (!/^[\w-]{44}$/.test(kalit)) return null;
  const hex = Buffer.from(kalit.slice(0, 22), "base64url").toString("hex");
  const id = hex.replace(/^(.{8})(.{4})(.{4})(.{4})(.{12})$/, "$1-$2-$3-$4-$5");
  return crypto.timingSafeEqual(Buffer.from(kalit.slice(22)), Buffer.from(imzo(id))) ? id : null;
}

export interface Bola { login: string; full_name: string; class_name: string; maktab_id: number; maktab: string }

/** So'rovdagi kalit (X-Ota-Ona sarlavhasi) qaysi bolaniki. Manzilda yuborilmaydi: server jurnaliga tushib qolmasin */
export async function bolaniTop(req: Request): Promise<Bola> {
  const ip = String(req.headers["x-forwarded-for"] ?? req.ip ?? "").split(",")[0]!.trim();
  await tayyor;
  const id = kalitdanId(String(req.headers["x-ota-ona"] ?? ""));
  const bola = id && await queryOne<Bola>(
    `UPDATE ota_ona_havolalar h SET oxirgi_kirish = NOW()
       FROM users u LEFT JOIN maktablar m ON m.id = u.maktab_id
      WHERE h.id = $1 AND h.bekor IS NULL AND u.login = h.login
      RETURNING u.login, u.full_name, COALESCE(u.class_name, '') AS class_name, u.maktab_id, COALESCE(m.nom, '') AS maktab`, [id]);
  if (bola) return bola;
  if (isRateLimited(`ota-ona:${ip}`, 60, 15 * 60_000)) throw new Refusal(429, "Juda ko'p urinish. 15 daqiqadan keyin qayta oching.");
  throw new Refusal(404, "Bu havola ishlamaydi. Sinf rahbaridan yangisini so'rang.");
}
