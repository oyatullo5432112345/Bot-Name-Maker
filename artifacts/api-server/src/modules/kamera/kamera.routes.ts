// Kuzatuv kameralarini ulash: dasturni yuklab olish, kalit berish va o'chirib qo'yish faqat tuman adminida. Direktor o'z maktabi kameralarini ko'radi.
import { Router, type IRouter } from "express";
import { query } from "../../lib/db.js";
import { isoUtc } from "../../lib/iso-utc.js";
import { Refusal } from "../../lib/reply-error.js";
import { isUuid } from "../../lib/uuid.js";
import { adminOnly, schoolId } from "../admin/schools.routes.js";
import { allow, chosenSchool, type AuthUser } from "../faceid/access.js";
import { DIREKTOR, WATCHERS, kameraNomi, kameralarOf, kiosksOf, koprikUlangan, uzKoprik } from "../faceid/watch-hub.js";
import { tokenHash, yangiToken } from "../turniket/token.js";
import { faceQurilmalar, qurilmaTahrir, type FaceQurilma } from "./qurilmalar.js";
import { maktabKameralari, nomBer, tayyor, type Nomlar, type SaytKamera } from "./koprik.js";

const router: IRouter = Router();
const MAX_KOPRIK = 5;
const NOMLAYDI = ["admin", DIREKTOR];
// .github/workflows/kamera-dastur.yml shu yerga joylaydi
const FAYLLAR = "https://github.com/oyatullo5432112345/Bot-Name-Maker/releases/download/kamera-dastur/";

const koprikId = (v: unknown) => {
  if (!isUuid(String(v))) throw new Refusal(400, "Kompyuter topilmadi");
  return String(v);
};

// GET /kamera/dastur — maktab kompyuterida yozish oson bo'lgan qisqa manzil
router.get("/kamera/dastur", (_req, res) => res.redirect(302, `${FAYLLAR}talim-kamera.exe`));
router.get("/kamera/dastur-linux", (_req, res) => res.redirect(302, `${FAYLLAR}talim-kamera-linux`));

const tozaNom = (s: string) => s.replace(/\s+/g, " ").trim().slice(0, 40);

/** Direktor faqat o'z maktabi, admin va tuman rahbari tanlagan maktabi bilan ishlaydi */
function qaysiMaktab(u: AuthUser, v: unknown): number {
  if (u.role === DIREKTOR) return chosenSchool(u);
  const mid = Number(v);
  if (!Number.isInteger(mid) || mid < 1 || mid > 100_000) throw new Refusal(400, "Maktabni tanlang");
  return mid;
}

// GET /kuzatuv/kameralar?maktab= — maktabning hamma kameralari; hozir ulangani `ulangan`. Hech narsa o'rnatilmagan bo'lsa kameralar: null
router.get("/kuzatuv/kameralar", allow([...WATCHERS, DIREKTOR], async (u, req) => {
  const mid = qaysiMaktab(u, req.query["maktab"]);
  const [m] = await query<{ id: number; nom: string }>("SELECT id, nom FROM maktablar WHERE id = $1 AND deleted_at IS NULL", [mid]);
  if (!m) throw new Refusal(404, "Maktab topilmadi");
  const ulangan = new Set(kameralarOf(mid).map((k) => k.id));
  const kameralar = await maktabKameralari(mid);
  // Face ID qurilmasini direktor bu yerdan ko'rmaydi: u kioskning o'zini boshqaradi, kuzatuv esa tumanniki
  const faceid = u.role === DIREKTOR ? [] : await faceidOynalari(mid);
  return { ...m, nomlash: NOMLAYDI.includes(u.role), faceid, kameralar: kameralar?.map((k) => ({ ...k, ulangan: ulangan.has(k.id) })) ?? null };
}));

/** Ro'yxatdagi va hozir ulanib turgan Face ID qurilmalari. Ulangani oldinda, `id` — kuzatuvda ochiladigan belgisi */
async function faceidOynalari(mid: number) {
  const royxat = await faceQurilmalar(mid);
  const jonli = kiosksOf(mid).filter((k) => !("nom" in k));
  const oyna = (q: FaceQurilma | undefined, k?: (typeof jonli)[number]) => ({
    id: k?.id ?? q!.id, qurilma: q?.id ?? null, nom: q?.nom ?? "", tur: q?.tur ?? "", ptz: false, ulangan: !!k });
  return [...jonli.map((k) => oyna(royxat.find((q) => q.id === k.qurilma), k)),
    ...royxat.filter((q) => !q.yashirin && !jonli.some((k) => k.qurilma === q.id)).map((q) => oyna(q))];
}

// PUT /kuzatuv/qurilmalar/:id { maktab, nom } — Face ID qurilmasiga nom; nom: null — ro'yxatdan olish (davomat yozuvlariga tegmaydi)
router.put("/kuzatuv/qurilmalar/:id", allow(["admin"], async (u, req) => {
  const b = (req.body ?? {}) as { maktab?: unknown; nom?: unknown };
  if (b.nom !== null && typeof b.nom !== "string") throw new Refusal(400, "Nomini yozing");
  if (!(await qurilmaTahrir(qaysiMaktab(u, b.maktab), String(req.params["id"]), b.nom === null ? null : tozaNom(b.nom)))) throw new Refusal(404, "Qurilma topilmadi");
  return { ok: true };
}));

// PUT /kuzatuv/kameralar/:id/nom { maktab, nom } — masalan "9-A sinf". Bo'sh bo'lsa, dasturdagi nomi qaytadi
router.put("/kuzatuv/kameralar/:id/nom", allow(NOMLAYDI, async (u, req) => {
  const b = (req.body ?? {}) as { maktab?: unknown; nom?: unknown };
  const mid = qaysiMaktab(u, b.maktab), id = String(req.params["id"]);
  if (typeof b.nom !== "string") throw new Refusal(400, "Nomini yozing");
  const nom = await nomBer(mid, id, tozaNom(b.nom));
  if (nom === null) throw new Refusal(404, "Kamera topilmadi");
  kameraNomi(mid, id, nom);
  return { nom };
}));

// GET /maktablar/:id/kameralar — ulangan kompyuterlar va kameralari
router.get("/maktablar/:id/kameralar", adminOnly(async (req) => {
  await tayyor;
  const rows = await query<{ id: string; kameralar: SaytKamera[]; nomlar: Nomlar }>(
    `SELECT id, nom, faol, versiya, kameralar, nomlar, ${isoUtc("oxirgi_aloqa")} AS oxirgi_aloqa FROM kuzatuv_kopriklar WHERE maktab_id = $1 ORDER BY created_at`, [schoolId(req)]);
  return { kopriklar: rows.map(({ nomlar, ...k }) => ({ ...k, kameralar: k.kameralar.map((c) => ({ ...c, nom: nomlar[c.id] || c.nom })), ulangan: koprikUlangan(k.id) })) };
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
