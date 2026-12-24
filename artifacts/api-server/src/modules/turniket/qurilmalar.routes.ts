// Turniketlarni boshqarish: maktabda bor-yo'qligi, qurilma qo'shish va kaliti. Faqat tuman admini.
import { Router, type IRouter } from "express";
import { z } from "zod";
import { query } from "../../lib/db.js";
import { isoUtc } from "../../lib/iso-utc.js";
import { Refusal } from "../../lib/reply-error.js";
import { isUuid } from "../../lib/uuid.js";
import { adminOnly, schoolId } from "../admin/schools.routes.js";
import * as XLSX from "xlsx";
import { toNewUzbekAlphabet as alifbo } from "../../lib/alifbo.js";
import { allow } from "../faceid/access.js";
import { XLSX_TYPE, sendFile } from "../faceid/reports.routes.js";
import { raqamlar } from "./davomat.js";
import { tayyor } from "./schema.js";
import { tokenHash, yangiToken } from "./token.js";

const router: IRouter = Router();
const Yangi = z.object({
  nom: z.string({ message: "Turniket nomini yozing" }).trim().min(1, "Turniket nomini yozing").max(60, "Nom 60 belgidan oshmasin"),
  yonalish: z.enum(["kirish", "chiqish", "ikkala"], { message: "Yo'nalishni tanlang" }).default("ikkala"),
});
const qurilmaId = (v: unknown) => {
  if (!isUuid(String(v))) throw new Refusal(400, "Turniket topilmadi");
  return String(v);
};

// POST /maktablar/:id/turniket { bor } — maktabda turniket bor yoki yo'q
router.post("/maktablar/:id/turniket", adminOnly(async (req) => {
  const bor = (req.body as { bor?: unknown } | undefined)?.bor;
  if (typeof bor !== "boolean") throw new Refusal(400, "Turniket bor yoki yo'qligini tanlang");
  const [m] = await query("UPDATE maktablar SET turniket_bor = $2, updated_at = NOW() WHERE id = $1 AND deleted_at IS NULL RETURNING id", [schoolId(req), bor]);
  if (!m) throw new Refusal(404, "Maktab topilmadi");
  return { ok: true, turniket_bor: bor };
}));

// POST /maktablar/:id/planshet { bor } — Face ID plansheti bor yoki yo'q
router.post("/maktablar/:id/planshet", adminOnly(async (req) => {
  const bor = (req.body as { bor?: unknown } | undefined)?.bor;
  if (typeof bor !== "boolean") throw new Refusal(400, "Planshet bor yoki yo'qligini tanlang");
  const [m] = await query("UPDATE maktablar SET planshet_bor = $2, updated_at = NOW() WHERE id = $1 AND deleted_at IS NULL RETURNING id", [schoolId(req), bor]);
  if (!m) throw new Refusal(404, "Maktab topilmadi");
  return { ok: true, planshet_bor: bor };
}));

// GET /maktablar/:id/turniketlar — qurilmalar va oxirgi hodisalar. Shaxs raqami to'liq ko'rsatilmaydi.
router.get("/maktablar/:id/turniketlar", adminOnly(async (req) => {
  const mid = schoolId(req);
  await tayyor;
  const [qurilmalar, hodisalar, [m]] = await Promise.all([
    query(`SELECT id, nom, yonalish, faol, ${isoUtc("oxirgi_signal")} AS oxirgi_signal,
             COALESCE(oxirgi_signal > NOW() - INTERVAL '10 minutes', FALSE) AS aloqada
           FROM turniket_qurilmalar WHERE maktab_id = $1 ORDER BY created_at`, [mid]),
    query(`SELECT h.id, q.nom AS qurilma, h.tur, ${isoUtc("h.vaqt")} AS vaqt, h.xato <> '' AS xato, h.natija,
             CASE WHEN h.shaxs = '' THEN '' ELSE '…' || right(h.shaxs, 2) END AS shaxs
           FROM turniket_hodisalar h JOIN turniket_qurilmalar q ON q.id = h.qurilma_id
           WHERE h.maktab_id = $1 AND NOT h.heartbeat ORDER BY h.id DESC LIMIT 10`, [mid]),
    query<{ yoq: boolean }>("SELECT turniket_davomat AS yoq FROM maktablar WHERE id = $1", [mid]),
  ]);
  return { qurilmalar, hodisalar, davomat: !!m?.yoq };
}));

// POST /maktablar/:id/turniketlar { nom, yonalish } — kalit javobda faqat bir marta ko'rinadi
router.post("/maktablar/:id/turniketlar", adminOnly(async (req) => {
  const mid = schoolId(req);
  const p = Yangi.safeParse(req.body ?? {});
  if (!p.success) throw new Refusal(400, p.error.issues[0]?.message ?? "Ma'lumot noto'g'ri");
  const [m] = await query("UPDATE maktablar SET turniket_bor = TRUE, updated_at = NOW() WHERE id = $1 AND deleted_at IS NULL RETURNING id", [mid]);
  if (!m) throw new Refusal(404, "Maktab topilmadi");
  const token = yangiToken();
  const [q] = await query<{ id: string }>("INSERT INTO turniket_qurilmalar (maktab_id, nom, yonalish, token_hash) VALUES ($1, $2, $3, $4) RETURNING id",
    [mid, p.data.nom, p.data.yonalish, tokenHash(token)]);
  return { id: q!.id, token };
}));

// POST /turniketlar/:id/kalit — yangi kalit, eskisi darrov ishlamay qoladi
router.post("/turniketlar/:id/kalit", adminOnly(async (req) => {
  const token = yangiToken();
  const [q] = await query("UPDATE turniket_qurilmalar SET token_hash = $2 WHERE id = $1 RETURNING id", [qurilmaId(req.params["id"]), tokenHash(token)]);
  if (!q) throw new Refusal(404, "Turniket topilmadi");
  return { token };
}));

// PATCH /turniketlar/:id { faol } — vaqtincha o'chirib qo'yish (yozuvlar saqlanadi)
router.patch("/turniketlar/:id", adminOnly(async (req) => {
  const faol = (req.body as { faol?: unknown } | undefined)?.faol;
  if (typeof faol !== "boolean") throw new Refusal(400, "Holatni tanlang");
  const [q] = await query("UPDATE turniket_qurilmalar SET faol = $2 WHERE id = $1 RETURNING id", [qurilmaId(req.params["id"]), faol]);
  if (!q) throw new Refusal(404, "Turniket topilmadi");
  return { ok: true };
}));

// POST /maktablar/:id/turniket-davomat { yoq } — o'tganlar davomatga yozilsinmi
router.post("/maktablar/:id/turniket-davomat", adminOnly(async (req) => {
  const yoq = (req.body as { yoq?: unknown } | undefined)?.yoq;
  if (typeof yoq !== "boolean") throw new Refusal(400, "Holatni tanlang");
  await tayyor;
  const [m] = await query("UPDATE maktablar SET turniket_davomat = $2, updated_at = NOW() WHERE id = $1 AND deleted_at IS NULL RETURNING id", [schoolId(req), yoq]);
  if (!m) throw new Refusal(404, "Maktab topilmadi");
  return { ok: true };
}));

// POST /maktablar/:id/turniket-raqamlar — yetishmagan raqamlarni beradi va Excel ro'yxatini qaytaradi. Login va kirish IDsi chiqmaydi
router.post("/maktablar/:id/turniket-raqamlar", allow(["admin"], async (_u, req, res) => {
  const mid = schoolId(req), rows = await raqamlar(mid, "Xodimlar");
  if (!rows.length) throw new Refusal(404, "Bu maktabda o'quvchi va xodim yo'q");
  const ws = XLSX.utils.aoa_to_sheet([["Raqam (Employee ID)", "F.I.O", "Sinf"], ...rows.map((r) => [r.raqam, alifbo(r.ism), alifbo(r.guruh)])]);
  ws["!cols"] = [{ wch: 20 }, { wch: 40 }, { wch: 12 }];
  ws["!autofilter"] = { ref: `A1:C${rows.length + 1}` };
  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, ws, "Turniket raqamlari");
  sendFile(res, `turniket_raqamlari_${mid}.xlsx`, XLSX_TYPE, Buffer.from(XLSX.write(wb, { type: "buffer", bookType: "xlsx" }) as Uint8Array));
}));

export default router;
