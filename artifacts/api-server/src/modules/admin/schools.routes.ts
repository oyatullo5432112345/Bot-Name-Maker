// Maktablar: ro'yxat, qo'shish, tahrirlash, arxiv, smena va obuna. O'zgartirish faqat tuman admini uchun.
import { Router, type IRouter, type Request, type RequestHandler } from "express";
import { z } from "zod";
import { isHoliday } from "../../lib/tatil.js";
import { query, queryOne } from "../../lib/db.js";
import { isoUtc } from "../../lib/iso-utc.js";
import { Refusal, replyError } from "../../lib/reply-error.js";
import { getAuthUser } from "../auth/session.js";
import { tayyor as turniketTayyor } from "../turniket/schema.js";
import { ARCHIVE_DAYS, MAIN_SCHOOL } from "./archive.js";
import { subInfo } from "./subscription.js";

const router: IRouter = Router();

const MGMT_ROLES = ["director", "mudir", "zam_direktor", "zavuch"];

/** Faqat tuman admini uchun handler: tekshiruv va xato javobi bitta joyda */
export function adminOnly(fn: (req: Request) => Promise<unknown>): RequestHandler {
  return async (req, res) => {
    if (getAuthUser(req.headers.authorization)?.["role"] !== "admin") {
      res.status(403).json({ error: "Faqat tuman admini" });
      return;
    }
    try { res.json(await fn(req)); } catch (err) { replyError(res, err); }
  };
}

export function schoolId(req: Request): number {
  const id = Number(req.params["id"]);
  if (!Number.isInteger(id)) throw new Refusal(400, "Noto'g'ri maktab raqami");
  return id;
}

const NOT_FOUND = "Maktab topilmadi (arxivda bo'lishi mumkin)";

// GET /maktablar/mine — joriy foydalanuvchining maktabi (kirish yozuvi uchun)
//  Har qanday kirgan foydalanuvchi uchun. Admin → barcha maktablar.
router.get("/maktablar/mine", async (req, res): Promise<void> => {
  const u = getAuthUser(req.headers.authorization);
  if (!u) { res.status(401).json({ error: "Avtorizatsiya talab etiladi" }); return; }
  try {
    if (u["role"] === "admin") {
      res.json({ id: null, nom: "Barcha maktablar", tuman: "Toshloq", is_admin: true });
      return;
    }
    if (u["role"] === "tuman_rahbari") { res.json({ id: null, nom: "Toshloq tumani", is_admin: false }); return; }
    // maktab_id tokendan; bo'lmasa login bo'yicha qidiramiz; bo'lmasa 3
    let mid = typeof u["maktab_id"] === "number" ? (u["maktab_id"] as number) : null;
    if (mid === null && typeof u["login"] === "string") {
      const row = await queryOne<{ maktab_id: number }>(
        u["role"] === "student"
          ? "SELECT maktab_id FROM users WHERE login = $1"
          : "SELECT maktab_id FROM staff WHERE login = $1",
        [u["login"]],
      ).catch(() => null);
      mid = row?.maktab_id ?? 3;
    }
    if (mid === null) mid = 3;
    const m = await queryOne<{ id: number; nom: string; tuman: string; pro_until: string | null; deleted_at: string | null; ikki_smena: boolean }>(
      "SELECT id, nom, tuman, pro_until::text AS pro_until, deleted_at::text AS deleted_at, COALESCE(ikki_smena,false) AS ikki_smena FROM maktablar WHERE id = $1", [mid],
    );
    const sub = subInfo(m?.pro_until ?? null);
    const is_mgmt = MGMT_ROLES.includes(String(u["role"]));
    const deleted = !!m?.deleted_at;
    res.json(m
      ? { id: m.id, nom: m.nom, tuman: m.tuman, is_admin: false, sub, locked: deleted || !sub.active, deleted, is_mgmt, ikki_smena: m.ikki_smena }
      : { id: mid, nom: `${mid}-maktab`, tuman: "Toshloq", is_admin: false, sub: subInfo(null), locked: false, deleted: false, is_mgmt, ikki_smena: false });
  } catch (err) {
    res.status(500).json({ error: (err as Error).message });
  }
});

// GET /maktablar — barcha maktablar, o'quvchi/xodim/sinf soni bilan
router.get("/maktablar", adminOnly(async () => {
  await turniketTayyor;
  const rows = await query<{
    id: number; nom: string; tuman: string; manzil: string; direktor: string;
    is_active: boolean; ikki_smena: boolean; turniket_bor: boolean; planshet_bor: boolean; pro_until: string | null; oquvchi: string; xodim: string; sinf: string;
  }>(
    `SELECT m.id, m.nom, m.tuman, m.manzil, m.direktor, m.is_active, COALESCE(m.ikki_smena,false) AS ikki_smena, m.turniket_bor, m.pro_until::text AS pro_until,
       -- Belgilanmagan bo'lsa: so'nggi 90 kunda Face ID plansheti yozuv qoldirganmi
       COALESCE(m.planshet_bor, EXISTS (SELECT 1 FROM face_checkins_arxiv f WHERE f.maktab_id = m.id
         AND f.date > CURRENT_DATE - 90 AND f.device NOT IN ('', 'manual', 'turniket'))) AS planshet_bor,
       (SELECT COUNT(*) FROM users u  WHERE u.maktab_id  = m.id) AS oquvchi,
       (SELECT COUNT(*) FROM staff s  WHERE s.maktab_id  = m.id) AS xodim,
       (SELECT COUNT(*) FROM classes c WHERE c.maktab_id = m.id) AS sinf
     FROM maktablar m
     WHERE m.deleted_at IS NULL
     ORDER BY m.id`,
  );
  return Promise.all(rows.map(async (r) => ({
    tatil: await isHoliday(r.id),
    id: r.id, nom: r.nom, tuman: r.tuman, manzil: r.manzil, direktor: r.direktor,
    is_active: r.is_active, ikki_smena: r.ikki_smena, turniket_bor: r.turniket_bor, planshet_bor: r.planshet_bor,
    sub: subInfo(r.pro_until),
    counts: { oquvchi: Number(r.oquvchi), xodim: Number(r.xodim), sinf: Number(r.sinf) },
  })));
}));

const text = (max: number) => z.string().trim().max(max, `Matn ${max} belgidan oshmasin`);
const SchoolUpdate = z.object({
  nom: text(120).min(1, "Maktab nomini yozing").optional(),
  tuman: text(80).min(1, "Tumanni yozing").optional(),
  manzil: text(200).optional(),
  direktor: text(120).optional(),
  is_active: z.boolean().optional(),
});
const SchoolBody = z.object({
  id: z.number({ message: "Maktab raqamini yozing" }).int("Maktab raqami butun son bo'lsin")
    .min(1, "Maktab raqami 1 dan 999 gacha bo'lsin").max(999, "Maktab raqami 1 dan 999 gacha bo'lsin"),
  nom: text(120).min(1, "Maktab nomini yozing"),
  tuman: text(80).min(1, "Tumanni yozing").default("Toshloq"),
  manzil: text(200).default(""),
  direktor: text(120).default(""),
});

function parse<T extends z.ZodType>(schema: T, body: unknown): z.output<T> {
  const r = schema.safeParse(body ?? {});
  if (!r.success) throw new Refusal(400, r.error.issues[0]?.message ?? "Ma'lumot noto'g'ri");
  return r.data;
}

// POST /maktablar — yangi maktab, 1 oy bepul obuna bilan
router.post("/maktablar", adminOnly(async (req) => {
  const m = parse(SchoolBody, req.body);
  const [added] = await query(
    `INSERT INTO maktablar (id, nom, tuman, manzil, direktor, pro_until)
     VALUES ($1, $2, $3, $4, $5, NOW() + INTERVAL '1 month') ON CONFLICT (id) DO NOTHING RETURNING id`,
    [m.id, m.nom, m.tuman, m.manzil, m.direktor],
  );
  if (!added) {
    const old = await queryOne<{ deleted_at: string | null }>("SELECT deleted_at FROM maktablar WHERE id = $1", [m.id]);
    throw new Refusal(409, old?.deleted_at
      ? `${m.id}-raqamli maktab arxivda turibdi. Uni pastdagi arxivdan tiklang`
      : `${m.id}-raqamli maktab allaqachon bor`);
  }
  return { ok: true, id: m.id };
}));

// PUT /maktablar/:id — tahrirlash
router.put("/maktablar/:id", adminOnly(async (req) => {
  const id = schoolId(req);
  const p = parse(SchoolUpdate, req.body);
  const [done] = await query(
    `UPDATE maktablar SET
       nom = COALESCE($2, nom), tuman = COALESCE($3, tuman), manzil = COALESCE($4, manzil),
       direktor = COALESCE($5, direktor), is_active = COALESCE($6, is_active), updated_at = NOW()
     WHERE id = $1 AND deleted_at IS NULL RETURNING id`,
    [id, p.nom ?? null, p.tuman ?? null, p.manzil ?? null, p.direktor ?? null, p.is_active ?? null],
  );
  if (!done) throw new Refusal(404, NOT_FOUND);
  return { ok: true };
}));

// DELETE /maktablar/:id — arxivga o'tkazish (butunlay o'chirish: archive.ts)
router.delete("/maktablar/:id", adminOnly(async (req) => {
  const id = schoolId(req);
  if (id === MAIN_SCHOOL) throw new Refusal(400, `Asosiy (${MAIN_SCHOOL}-) maktabni o'chirib bo'lmaydi`);
  const [done] = await query(
    "UPDATE maktablar SET deleted_at = NOW(), updated_at = NOW() WHERE id = $1 AND deleted_at IS NULL RETURNING id", [id]);
  if (!done) throw new Refusal(404, NOT_FOUND);
  return { ok: true, archived: true, archive_days: ARCHIVE_DAYS };
}));

// GET /maktablar/archive — arxivdagi maktablar
router.get("/maktablar/archive", adminOnly(async () => {
  const rows = await query<{ id: number; nom: string; tuman: string; deleted_at: string }>(
    `SELECT id, nom, tuman, ${isoUtc("deleted_at")} AS deleted_at FROM maktablar
     WHERE deleted_at IS NOT NULL ORDER BY maktablar.deleted_at DESC`,
  );
  return rows.map((r) => {
    const gone = new Date(r.deleted_at).getTime() + ARCHIVE_DAYS * 86_400_000;
    return { ...r, purge_in_days: Math.max(0, Math.ceil((gone - Date.now()) / 86_400_000)) };
  });
}));

// POST /maktablar/:id/restore — arxivdan tiklash
router.post("/maktablar/:id/restore", adminOnly(async (req) => {
  const [done] = await query(
    "UPDATE maktablar SET deleted_at = NULL, updated_at = NOW() WHERE id = $1 AND deleted_at IS NOT NULL RETURNING id",
    [schoolId(req)]);
  if (!done) throw new Refusal(404, "Arxivda bunday maktab yo'q (yoki allaqachon tiklangan)");
  return { ok: true, restored: true };
}));

// POST /maktablar/:id/smena { ikki_smena } — TRUE bo'lsagina smena login va sozlamalarda chiqadi
router.post("/maktablar/:id/smena", adminOnly(async (req) => {
  const ikki_smena = !!(req.body as { ikki_smena?: boolean } | undefined)?.ikki_smena;
  const [done] = await query(
    "UPDATE maktablar SET ikki_smena = $2, updated_at = NOW() WHERE id = $1 AND deleted_at IS NULL RETURNING id",
    [schoolId(req), ikki_smena]);
  if (!done) throw new Refusal(404, NOT_FOUND);
  return { ok: true, ikki_smena };
}));

// POST /maktablar/:id/subscription { months } yoki { unlimited: true }
//  months > 0 — hozirgi muddat ustiga qo'shiladi; months = 0 — darrov qulflaydi; unlimited — cheksiz
router.post("/maktablar/:id/subscription", adminOnly(async (req) => {
  const id = schoolId(req);
  const { months, unlimited } = (req.body ?? {}) as { months?: unknown; unlimited?: unknown };
  let until = "NULL";
  const params: unknown[] = [id];
  if (unlimited !== true) {
    // Faqat son: bo'sh matn 0 ga aylanib, maktabni qulflab qo'ymasin
    if (typeof months !== "number" || !Number.isInteger(months) || months < 0 || months > 120) {
      throw new Refusal(400, "Oy soni 0 dan 120 gacha bo'lsin");
    }
    until = months === 0 ? "NOW()" : "GREATEST(COALESCE(pro_until, NOW()), NOW()) + make_interval(months => $2)";
    if (months > 0) params.push(months);
  }
  const [row] = await query<{ pro_until: string | null }>(
    `UPDATE maktablar SET pro_until = ${until}, updated_at = NOW() WHERE id = $1 AND deleted_at IS NULL RETURNING pro_until`, params);
  if (!row) throw new Refusal(404, NOT_FOUND);
  return { ok: true, ...subInfo(row.pro_until) };
}));

export default router;
