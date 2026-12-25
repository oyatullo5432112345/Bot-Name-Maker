// "Xavfli zona": TANLANGAN MAKTABNING ma'lumotini toifa bo'yicha tozalash.
import { Router, type IRouter, type Request } from "express";
import { z } from "zod";
import { inTransaction, query, queryOne } from "../../lib/db.js";
import { isoUtc } from "../../lib/iso-utc.js";
import { Refusal } from "../../lib/reply-error.js";
import { getAuthUser, schoolOf } from "../auth/session.js";
import { adminOnly } from "./schools.routes.js";

const router: IRouter = Router();

/** Tozalash hech qachon hamma maktabga birdan qo'llanmaydi */
function chosenSchool(req: Request): number {
  const id = schoolOf(getAuthUser(req.headers.authorization));
  if (id === null) throw new Refusal(400, "Avval yuqoridagi ro'yxatdan maktabni tanlang");
  return id;
}

// Bog'liq yozuvlar (kataklar, savollar, javoblar, jadval) bazadagi CASCADE bilan o'chadi
const CATEGORIES: Record<string, { table: string; where?: string }[]> = {
  mahfiy_kodlar: [{ table: "registration_codes" }],
  sinflar: [{ table: "classes" }],
  oyinlar: [{ table: "board_games" }, { table: "wheel_games" }],
  xodimlar: [{ table: "staff", where: "AND role <> 'admin'" }],
  monitoring: [{ table: "monitoring_tests" }],
};

// GET /admin/reset/counts — har toifada nechta yozuv borligi (tasdiqlash oynasi uchun)
router.get("/admin/reset/counts", adminOnly(async (req) => {
  const school = chosenSchool(req);
  const out: Record<string, number> = {};
  for (const [key, parts] of Object.entries(CATEGORIES)) {
    const sums = parts.map((p) => `(SELECT COUNT(*) FROM ${p.table} WHERE maktab_id = $1 ${p.where ?? ""})`);
    out[key] = Number((await queryOne<{ c: number }>(`SELECT ${sums.join(" + ")} AS c`, [school]))?.c ?? 0);
  }
  return out;
}));

// POST /admin/reset/:category
router.post("/admin/reset/:category", adminOnly(async (req) => {
  const school = chosenSchool(req);
  const category = String(req.params["category"]);
  const parts = Object.hasOwn(CATEGORIES, category) ? CATEGORIES[category] : undefined;
  if (!parts) throw new Refusal(400, "Noma'lum toifa");
  await inTransaction(async (db) => {
    for (const p of parts) await db(`DELETE FROM ${p.table} WHERE maktab_id = $1 ${p.where ?? ""}`, [school]);
  });
  return { ok: true };
}));

export default router;
