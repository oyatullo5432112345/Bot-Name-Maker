// Ota-ona havolasining kaliti: havola raqami + server imzosi. Bazani ko'rgan odam ham kalitni yasay olmaydi.
import crypto from "node:crypto";
import type { Request } from "express";
import { query, queryOne } from "../../lib/db.js";
import { isRateLimited } from "../../lib/rate-limit.js";
import { Refusal } from "../../lib/reply-error.js";
import { namunami } from "../admin/namuna.js";
import { getAuthUser, sohaImzosi } from "../auth/session.js";
import { tayyor as oilaTayyor } from "../oila/ombor.js";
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
  const n = getAuthUser(`Bearer ${String(req.headers["x-ota-ona"] ?? "")}`); // bosh admin namuna ota-ona sifatida ko'ryapti
  if (namunami(n) && n!["_otaOna"]) {
    const m = await queryOne<{ nom: string }>("SELECT nom FROM maktablar WHERE id = $1", [n!["maktab_id"]]);
    return { login: String(n!["login"]), full_name: String(n!["full_name"]), class_name: String(n!["class_name"]), maktab_id: Number(n!["maktab_id"]), maktab: m?.nom ?? "" };
  }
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

/** Shu bolaning aka-uka va opa-singillari (oilasi tasdiqlangan): ota-ona bitta havola bilan hammasini ko'radi */
export async function oilaHavolalari(login: string): Promise<{ kalit: string; ism: string }[]> {
  await oilaTayyor;
  const rows = await query<{ login: string; full_name: string; id: string | null }>(
    `SELECT u.login, u.full_name, h.id::text AS id FROM oila_azolari men JOIN users m ON m.id = men.shaxs AND m.login = $1
       JOIN oila_azolari a ON a.oila = men.oila AND a.tur = 'oquvchi' AND a.ochirildi IS NULL JOIN users u ON u.id = a.shaxs AND u.login <> $1
       LEFT JOIN ota_ona_havolalar h ON h.login = u.login AND h.bekor IS NULL
      WHERE men.ochirildi IS NULL ORDER BY u.class_name`, [login]);
  return Promise.all(rows.map(async (r) => {
    const id = r.id ?? (await queryOne<{ id: string }>(
      "INSERT INTO ota_ona_havolalar (login, yaratdi) VALUES ($1, 'Oila') ON CONFLICT (login) WHERE bekor IS NULL DO UPDATE SET login = EXCLUDED.login RETURNING id::text AS id", [r.login]))!.id;
    return { kalit: kalitYasa(id), ism: r.full_name };
  }));
}
