// Kuzatuv kameralarini ulash: dasturni yuklab olish, kalit berish va o'chirib qo'yish faqat tuman adminida. Direktor o'z maktabi kameralarini ko'radi.
import { Router, type IRouter } from "express";
import { query } from "../../lib/db.js";
import { isoUtc } from "../../lib/iso-utc.js";
import { Refusal } from "../../lib/reply-error.js";
import { isUuid } from "../../lib/uuid.js";
import { adminOnly, schoolId } from "../admin/schools.routes.js";
import { allow, chosenSchool } from "../faceid/access.js";
import { DIREKTOR, kameralarOf, koprikUlangan, uzKoprik } from "../faceid/watch-hub.js";
import { tokenHash, yangiToken } from "../turniket/token.js";
import { tayyor } from "./koprik.js";

const router: IRouter = Router();
const MAX_KOPRIK = 5;
// .github/workflows/kamera-dastur.yml shu yerga joylaydi
const FAYLLAR = "https://github.com/oyatullo5432112345/Bot-Name-Maker/releases/download/kamera-dastur/";

const koprikId = (v: unknown) => {
  if (!isUuid(String(v))) throw new Refusal(400, "Kompyuter topilmadi");
  return String(v);
};

// GET /kamera/dastur — maktab kompyuterida yozish oson bo'lgan qisqa manzil
router.get("/kamera/dastur", (_req, res) => res.redirect(302, `${FAYLLAR}talim-kamera.exe`));
router.get("/kamera/dastur-linux", (_req, res) => res.redirect(302, `${FAYLLAR}talim-kamera-linux`));

// GET /kuzatuv/kameralar — direktorga o'z maktabining kameralari. Kamera ulanmagan maktabda null
router.get("/kuzatuv/kameralar", allow([DIREKTOR], async (u) => {
  const mid = chosenSchool(u);
  await tayyor;
  const [m] = await query<{ id: number; nom: string }>(
    "SELECT id, nom FROM maktablar m WHERE id = $1 AND deleted_at IS NULL AND EXISTS (SELECT 1 FROM kuzatuv_kopriklar k WHERE k.maktab_id = m.id AND k.faol)", [mid]);
  return { maktab: m ? { ...m, kiosklar: kameralarOf(mid) } : null };
}));

// GET /maktablar/:id/kameralar — ulangan kompyuterlar va kameralari
router.get("/maktablar/:id/kameralar", adminOnly(async (req) => {
  await tayyor;
  const rows = await query<{ id: string }>(
    `SELECT id, nom, faol, versiya, kameralar, ${isoUtc("oxirgi_aloqa")} AS oxirgi_aloqa FROM kuzatuv_kopriklar WHERE maktab_id = $1 ORDER BY created_at`, [schoolId(req)]);
  return { kopriklar: rows.map((k) => ({ ...k, ulangan: koprikUlangan(k.id) })) };
}));

// POST /maktablar/:id/kameralar { nom } — kalit javobda faqat bir marta ko'rinadi
router.post("/maktablar/:id/kameralar", adminOnly(async (req) => {
  const mid = schoolId(req);
  const nom = String((req.body as { nom?: unknown } | undefined)?.nom ?? "").trim().slice(0, 60) || "Maktab kompyuteri";
  await tayyor;
  const token = yangiToken();
  const [k] = await query<{ id: string }>(
    `INSERT INTO kuzatuv_kopriklar (maktab_id, nom, token_hash)
     SELECT m.id, $2, $3 FROM maktablar m WHERE m.id = $1 AND m.deleted_at IS NULL
        AND (SELECT COUNT(*) FROM kuzatuv_kopriklar WHERE maktab_id = $1) < ${MAX_KOPRIK} RETURNING id`, [mid, nom, tokenHash(token)]);
  if (!k) throw new Refusal(400, `Bitta maktabga ${MAX_KOPRIK} tagacha kompyuter ulanadi`);
  return { id: k.id, token };
}));

// POST /kameralar/:id/kalit — yangi kalit, eskisi darrov uziladi
router.post("/kameralar/:id/kalit", adminOnly(async (req) => {
  const id = koprikId(req.params["id"]), token = yangiToken();
  const [k] = await query("UPDATE kuzatuv_kopriklar SET token_hash = $2 WHERE id = $1 RETURNING id", [id, tokenHash(token)]);
  if (!k) throw new Refusal(404, "Kompyuter topilmadi");
  uzKoprik(id);
  return { token };
}));

// PATCH /kameralar/:id { faol } — vaqtincha o'chirib qo'yish
router.patch("/kameralar/:id", adminOnly(async (req) => {
  const faol = (req.body as { faol?: unknown } | undefined)?.faol;
  if (typeof faol !== "boolean") throw new Refusal(400, "Holatni tanlang");
  const id = koprikId(req.params["id"]);
  const [k] = await query("UPDATE kuzatuv_kopriklar SET faol = $2 WHERE id = $1 RETURNING id", [id, faol]);
  if (!k) throw new Refusal(404, "Kompyuter topilmadi");
  if (!faol) uzKoprik(id);
  return { ok: true };
}));

export default router;
