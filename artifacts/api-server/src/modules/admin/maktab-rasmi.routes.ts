// Maktab binosining surati. Ko'rish ochiq (kirish sahifasida turadi), qo'yish va olib tashlash faqat tuman admini uchun.
import { createHash } from "node:crypto";
import { Router, type IRouter } from "express";
import { query, queryOne } from "../../lib/db.js";
import { Refusal, replyError } from "../../lib/reply-error.js";
import { rasmOqi } from "../rasmlar/ombor.js";
import { lavhaYangila } from "../auth/public-lists.routes.js";
import { tayyor } from "./maktab-rasmi-schema.js";
import { adminOnly, schoolId } from "./schools.routes.js";

const router: IRouter = Router();
const ENG_KATTA = 1_500_000; // brauzer 1280x720 ga kichraytirib yuboradi, odatda 200–400 KB

// GET /maktablar/:id/rasm?v=<versiya> — versiya manzilda, shuning uchun brauzer uzoq saqlaydi
router.get("/maktablar/:id/rasm", async (req, res): Promise<void> => {
  try {
    await tayyor;
    const row = await queryOne<{ mime: string; data: string }>(
      `SELECT r.mime, r.data FROM maktab_rasmlari r JOIN maktablar m ON m.id = r.maktab_id
        WHERE r.maktab_id = $1 AND m.deleted_at IS NULL`, [schoolId(req)]);
    if (!row) { res.status(404).json({ error: "Surat yo'q" }); return; }
    res.setHeader("Content-Type", row.mime);
    res.setHeader("X-Content-Type-Options", "nosniff");
    res.setHeader("Cache-Control", req.query["v"] ? "public, max-age=31536000, immutable" : "public, max-age=60");
    res.end(Buffer.from(row.data, "base64"));
  } catch (err) { replyError(res, err); }
});

// PUT /maktablar/:id/rasm { rasm: "data:image/jpeg;base64,..." }
router.put("/maktablar/:id/rasm", adminOnly(async (req) => {
  const id = schoolId(req);
  const { b, mime } = rasmOqi(req.body, ENG_KATTA);
  await tayyor;
  const versiya = createHash("sha256").update(b).digest("hex").slice(0, 12);
  const [bor] = await query(
    `INSERT INTO maktab_rasmlari (maktab_id, mime, data, versiya)
     SELECT id, $2, $3, $4 FROM maktablar WHERE id = $1 AND deleted_at IS NULL
     ON CONFLICT (maktab_id) DO UPDATE SET mime = EXCLUDED.mime, data = EXCLUDED.data, versiya = EXCLUDED.versiya, yangilandi = NOW()
     RETURNING maktab_id`, [id, mime, b.toString("base64"), versiya]);
  if (!bor) throw new Refusal(404, "Maktab topilmadi (arxivda bo'lishi mumkin)");
  lavhaYangila();
  return { ok: true, rasm: versiya };
}));

// DELETE /maktablar/:id/rasm — o'rniga yana stiker turadi
router.delete("/maktablar/:id/rasm", adminOnly(async (req) => {
  await tayyor;
  await query("DELETE FROM maktab_rasmlari WHERE maktab_id = $1", [schoolId(req)]);
  lavhaYangila();
  return { ok: true };
}));

export default router;
