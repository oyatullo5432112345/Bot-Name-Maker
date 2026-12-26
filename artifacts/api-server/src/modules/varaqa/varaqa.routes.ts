// Shaxsiy varaqa: har bir o'quvchi va xodimning ma'lumoti va hujjatlari.
// Ma'lumotni egasi, o'z sinfiga rahbar va maktab rahbariyati ko'radi. Hujjatlar faqat Face ID dan keyin ochiladi.
import { telefonlar } from "../auth/telefon.js";
import { Router, type IRouter, type Request, type RequestHandler } from "express";
import { query, queryOne } from "../../lib/db.js";
import { isRateLimited } from "../../lib/rate-limit.js";
import { Refusal, replyError } from "../../lib/reply-error.js";
import { adminPasswordOk, requireAuth } from "../auth/session.js";
import { ENROLL } from "../faceid/access.js";
import { rasmTuri } from "../rasmlar/ombor.js";
import { egaTop, kim, rahbar, tayyor, type Ega, type Kim } from "./ombor.js";
import { kalitBer, kalitVaqti, MUDDAT_MS, yuzNamunalari, yuzTekshir } from "./ochqich.js";

const router: IRouter = Router();

const TURLAR: Record<Ega["egasi"], string[]> = {
  oquvchi: ["sertifikat", "shahodatnoma", "attestat", "boshqa"],
  xodim: ["diplom", "toifa", "sertifikat", "boshqa"],
};
const RASMIY = ["shahodatnoma", "attestat"]; // o'quvchining o'zi yuklay olmaydi
const RASM_ENG = 450_000, PDF_ENG = 1_500_000, HAMMASI_ENG = 250 * 1024 * 1024, KISHIGA = 30;
const TOIFALAR = ["", "Mutaxassis", "Ikkinchi toifa", "Birinchi toifa", "Oliy toifa"];

type Amal = (req: Request, k: Kim) => Promise<unknown>;
const amal = (fn: Amal): RequestHandler => async (req, res) => {
  try { res.setHeader("Cache-Control", "no-store"); res.json(await fn(req, kim(req))); } catch (err) { replyError(res, err); }
};
/** Yuz tekshirilgan bo'lsagina ishlaydi */
const ochiq = (fn: (req: Request, k: Kim, gacha: number) => Promise<unknown>) => amal((req, k) => {
  const gacha = kalitVaqti(k.login, req.headers["x-ochqich"]);
  if (!gacha) throw new Refusal(423, "Hujjatlar qulflangan. Face ID dan o'ting");
  return fn(req, k, gacha);
});

const sanaOqi = (v: unknown): string | null => {
  if (typeof v !== "string" || !v) return null;
  const d = new Date(`${v}T00:00:00Z`);
  if (!/^\d{4}-\d{2}-\d{2}$/.test(v) || Number.isNaN(d.getTime()) || !d.toISOString().startsWith(v) || d.getTime() > Date.now() + 86_400_000 || v < "1950") throw new Refusal(400, "Sana noto'g'ri");
  return v;
};

router.get("/varaqa", requireAuth, amal(async (req, k) => {
  const { login, phone, telefon_ozi, telefon_tg, ...e } = await egaTop(k, req.query);
  const [m, h, yuz] = await Promise.all([
    queryOne<{ nom: string; tuman: string }>("SELECT nom, tuman FROM maktablar WHERE id = $1", [e.maktab_id]),
    queryOne<{ n: number }>("SELECT COUNT(*)::int AS n FROM hujjatlar WHERE egasi = $1 AND ega_id = $2 AND ochirildi IS NULL", [e.egasi, e.id]),
    yuzNamunalari(k.login),
  ]);
  return {
    ...e, telefonlar: telefonlar(phone, telefon_ozi, telefon_tg), login: e.ozi ? undefined : login, maktab: m?.nom ?? "", tuman: m?.tuman ?? "", hujjat_soni: h?.n ?? 0,
    // Hujjatni nima bilan ochadi
    usul: yuz.length ? "yuz" : k.rol === "admin" ? "parol" : "yoq",
    yuz_qoshadi: ENROLL.includes(k.rol),
    turlar: TURLAR[e.egasi].filter((t) => k.rol !== "student" || !RASMIY.includes(t)),
  };
}));

// Ish boshlagan sana va toifa: xodimning o'zi yoki rahbariyat yozadi
router.put("/varaqa/ish", requireAuth, amal(async (req, k) => {
  const e = await egaTop(k, req.query);
  if (e.egasi !== "xodim") throw new Refusal(400, "Bu faqat xodimlar uchun");
  if (e.arxiv) throw new Refusal(400, "Arxivdagi ma'lumot o'zgarmaydi");
  const toifa = String((req.body as { toifa?: unknown }).toifa ?? "");
  if (!TOIFALAR.includes(toifa)) throw new Refusal(400, "Toifa noto'g'ri");
  await query("UPDATE staff SET ish_boshladi = $2, toifa = $3 WHERE id = $1", [e.id, sanaOqi((req.body as { ish_boshladi?: unknown }).ish_boshladi), toifa]);
  return { ok: true };
}));

router.post("/varaqa/ochish", requireAuth, amal(async (req, k) => {
  if (isRateLimited(`varaqa:${k.login}`, 10, 10 * 60_000)) throw new Refusal(429, "Juda ko'p urinish. 10 daqiqadan keyin qayta urinib ko'ring");
  const b = (req.body ?? {}) as { kadrlar?: unknown; parol?: unknown };
  // Bosh adminning yuzi bazada bo'lmasa paroli so'raladi
  if (k.rol === "admin" && !(await yuzNamunalari(k.login)).length) {
    if (!adminPasswordOk(String(b.parol ?? ""))) throw new Refusal(403, "Parol noto'g'ri");
  } else await yuzTekshir(k.login, b.kadrlar);
  const gacha = Date.now() + MUDDAT_MS;
  return { ochqich: kalitBer(k.login, gacha), gacha };
}));

router.get("/varaqa/hujjatlar", requireAuth, ochiq(async (req, k, gacha) => {
  const e = await egaTop(k, req.query);
  const rows = await query<{ id: string; kim: string }>(
    `SELECT id::text AS id, tur, nom, sana, mime, kim, kim_ism, to_char(qoshildi AT TIME ZONE 'Asia/Tashkent', 'DD.MM.YYYY') AS qoshildi
       FROM hujjatlar WHERE egasi = $1 AND ega_id = $2 AND ochirildi IS NULL ORDER BY hujjatlar.qoshildi DESC`, [e.egasi, e.id]);
  return rows.map(({ kim: qoshgan, ...h }) => ({ ...h, manzil: `/varaqa/fayl/${h.id}?k=${kalitBer(h.id, gacha)}`, ochirsa: qoshgan === k.login || (rahbar(k) && !e.ozi) }));
}));

router.post("/varaqa/hujjatlar", requireAuth, ochiq(async (req, k) => {
  const e = await egaTop(k, req.query);
  if (isRateLimited(`hujjat:${k.login}`, 60, 60 * 60_000)) throw new Refusal(429, "Juda ko'p hujjat yuklandi. Birozdan keyin davom eting");
  const b = (req.body ?? {}) as Record<string, unknown>;
  const tur = String(b["tur"] ?? "");
  if (!TURLAR[e.egasi].includes(tur) || (k.rol === "student" && RASMIY.includes(tur))) throw new Refusal(400, "Hujjat turi noto'g'ri");
  const data = Buffer.from(String(b["fayl"] ?? "").replace(/^data:[^,]*,/, ""), "base64");
  const mime = rasmTuri(data) ?? (data.toString("latin1", 0, 5) === "%PDF-" ? "application/pdf" : null);
  if (!mime) throw new Refusal(400, "Faqat surat yoki PDF yuklanadi");
  if (data.length > (mime === "application/pdf" ? PDF_ENG : RASM_ENG)) throw new Refusal(400, "Fayl juda katta. PDF 1,5 MB dan oshmasin yoki hujjatni suratga oling");
  const joy = await queryOne<{ n: number; jami: number }>(
    `SELECT COUNT(*) FILTER (WHERE egasi = $1 AND ega_id = $2 AND ochirildi IS NULL)::int AS n, pg_total_relation_size('hujjatlar')::float8 AS jami FROM hujjatlar`, [e.egasi, e.id]);
  if (joy!.n >= KISHIGA) throw new Refusal(400, `Bir kishiga ${KISHIGA} tagacha hujjat yuklanadi`);
  if (joy!.jami > HAMMASI_ENG) throw new Refusal(507, "Hujjatlar uchun ajratilgan joy to'ldi. Administratorga ayting");
  const r = await queryOne<{ id: string }>(
    `INSERT INTO hujjatlar (egasi, ega_id, maktab_id, tur, nom, sana, mime, data, kim, kim_ism) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10) RETURNING id::text AS id`,
    [e.egasi, e.id, e.maktab_id, tur, String(b["nom"] ?? "").trim().slice(0, 120), sanaOqi(b["sana"]), mime, data, k.login, k.ism]);
  return { id: r!.id };
}));

router.delete("/varaqa/hujjatlar/:id", requireAuth, ochiq(async (req, k) => {
  const e = await egaTop(k, req.query);
  // Fayl bazada qoladi, faqat ro'yxatdan olinadi: xato bosilsa tiklash mumkin
  const r = await queryOne("UPDATE hujjatlar SET ochirildi = NOW() WHERE id::text = $1 AND egasi = $2 AND ega_id = $3 AND ochirildi IS NULL AND (kim = $4 OR $5) RETURNING id",
    [req.params["id"], e.egasi, e.id, k.login, rahbar(k) && !e.ozi]);
  if (!r) throw new Refusal(404, "Hujjat topilmadi");
  return { ok: true };
}));

// Fayl manzili <img> va yangi oynada ochiladi, himoya vaqtli imzoda
router.get("/varaqa/fayl/:id", async (req, res): Promise<void> => {
  try {
    await tayyor;
    const id = String(req.params["id"]);
    if (!kalitVaqti(id, req.query["k"])) throw new Refusal(403, "Havola eskirgan. Varaqani qayta oching");
    const r = await queryOne<{ mime: string; data: Buffer }>("SELECT mime, data FROM hujjatlar WHERE id::text = $1 AND ochirildi IS NULL", [id]);
    if (!r) throw new Refusal(404, "Hujjat topilmadi");
    res.setHeader("Content-Type", r.mime);
    res.setHeader("Content-Disposition", "inline");
    res.setHeader("X-Content-Type-Options", "nosniff");
    res.setHeader("Cache-Control", "private, no-store");
    res.setHeader("X-Robots-Tag", "noindex");
    res.end(r.data);
  } catch (err) { replyError(res, err); }
});

export default router;
