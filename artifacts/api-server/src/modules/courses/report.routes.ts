// Rahbariyat uchun: kim kursni tugatgani va qayta topshirishga ruxsat.
import { Router, type IRouter } from "express";
import { inTransaction, query } from "../../lib/db.js";
import { Refusal, replyError } from "../../lib/reply-error.js";
import { COURSE_NAMES, REPORT_ROLES, requireLearner, requireManager, type CourseRole } from "./course.js";
import { classOfStaff } from "../staff/class-teacher.js";
import { tayyor } from "./modul-schema.js";
import { BOSQICHLAR, MODULLAR } from "./modullar.js";

const router: IRouter = Router();

// ?rol=oquvchi|oqituvchi|sinf_rahbari|rahbariyat
router.get("/kurs/hisobot", async (req, res): Promise<void> => {
  try {
    const u = requireManager(req);
    const rolFilter = typeof req.query["rol"] === "string" && req.query["rol"] !== "" ? req.query["rol"] : null;
    const qatorlar = await query<{
      login: string; full_name: string; sinf: string; kurs_rol: string;
      eng_yuqori: number; urinish: number; sertifikat_sana: string | null;
    }>(
      `WITH roster AS (
         SELECT u.login, u.full_name, COALESCE(u.class_name, '') AS sinf, 'oquvchi'::text AS kurs_rol, u.maktab_id
           FROM users u
          WHERE ($1::int IS NULL OR u.maktab_id = $1)
         UNION ALL
         SELECT s.login, s.full_name, '' AS sinf,
                CASE WHEN s.role = 'sinf_rahbari' THEN 'sinf_rahbari'
                     WHEN s.role IN ('director', 'zavuch', 'zam_direktor', 'admin') THEN 'rahbariyat'
                     ELSE 'oqituvchi' END AS kurs_rol,
                s.maktab_id
           FROM staff s
          WHERE ($1::int IS NULL OR s.maktab_id = $1)
       )
       SELECT r.login, r.full_name, r.sinf, r.kurs_rol,
              COALESCE((SELECT MAX(k.ball) FROM kurs_urinishlar k
                         WHERE k.login = r.login AND k.kurs_rol = r.kurs_rol AND k.ball IS NOT NULL), 0)::int AS eng_yuqori,
              (SELECT COUNT(*) FROM kurs_urinishlar k
                WHERE k.login = r.login AND k.kurs_rol = r.kurs_rol AND k.ball IS NOT NULL)::int AS urinish,
              to_char(c.berilgan AT TIME ZONE 'Asia/Tashkent', 'DD.MM.YYYY') AS sertifikat_sana
         FROM roster r
         LEFT JOIN kurs_sertifikatlar c ON c.login = r.login AND c.kurs_rol = r.kurs_rol
        WHERE ($2::text IS NULL OR r.kurs_rol = $2)
        ORDER BY r.kurs_rol, r.sinf, r.full_name`,
      [u.school, rolFilter]
    );
    const sertifikatli = qatorlar.filter((x) => x.sertifikat_sana !== null).length;
    res.json({
      jami: qatorlar.length,
      sertifikatli,
      sertifikatsiz: qatorlar.length - sertifikatli,
      qatorlar: qatorlar.map((x) => ({
        ...x,
        kurs_nomi: COURSE_NAMES[x.kurs_rol as CourseRole] ?? x.kurs_rol,
        sertifikat: x.sertifikat_sana !== null,
      })),
    });
  } catch (err) {
    replyError(res, err);
  }
});

const CLASS_ROLES = ["sinf_rahbari", "boshlangich_oqituvchi"];

async function ozSinfi(login: string): Promise<string> {
  const [xodim] = await query<{ id: string; class_id: string | null }>("SELECT id, class_id FROM staff WHERE login = $1", [login]);
  return (xodim && (await classOfStaff(xodim.id, xodim.class_id))?.name) ?? "";
}

// Modullar bo'yicha kim oldi, kim olmadi. ?rol=... Sinf rahbari faqat o'z sinfini ko'radi. Login qaytarilmaydi.
router.get("/kurs/modul-hisobot", async (req, res): Promise<void> => {
  try {
    const u = requireLearner(req);
    const rahbariyat = REPORT_ROLES.includes(u.role);
    if (!rahbariyat && !CLASS_ROLES.includes(u.role)) throw new Refusal(403, "Ruxsat yo'q");
    await tayyor;
    // Sinf tokendan emas, bazadan olinadi: sinfi almashgan rahbar eskisini ko'rib qolmaydi
    const sinf = rahbariyat ? null : await ozSinfi(u.login);
    if (sinf === "") throw new Refusal(400, "Sizga sinf biriktirilmagan");
    const sorov = String(req.query["rol"] ?? "oquvchi");
    if (!Object.hasOwn(MODULLAR, sorov)) throw new Refusal(400, "Rol noto'g'ri");
    const rol: CourseRole = sinf === null ? sorov as CourseRole : "oquvchi";
    const odamlar = rol === "oquvchi"
      ? "SELECT login, full_name, COALESCE(class_name, '') AS sinf FROM users WHERE ($1::int IS NULL OR maktab_id = $1) AND ($2::text IS NULL OR class_name = $2)"
      : `SELECT login, full_name, '' AS sinf FROM staff WHERE ($1::int IS NULL OR maktab_id = $1) AND $2::text IS NULL AND ${
        rol === "sinf_rahbari" ? "role = 'sinf_rahbari'" : rol === "rahbariyat" ? "role IN ('director', 'zavuch', 'zam_direktor', 'admin')" : "role NOT IN ('sinf_rahbari', 'director', 'zavuch', 'zam_direktor', 'admin')"}`;
    const qatorlar = await query<{ full_name: string; sinf: string; holat: Record<string, { bosqich: number; qulf: boolean }> | null; olgan: Record<string, { sana: string; ball: number; jami: number }> | null }>(
      `WITH odam AS (${odamlar})
       SELECT o.full_name, o.sinf,
              (SELECT jsonb_object_agg(h.modul_id, jsonb_build_object('bosqich', h.bosqich, 'qulf', COALESCE(h.qulf_gacha > NOW(), FALSE)))
                 FROM kurs_modul_holat h WHERE h.login = o.login) AS holat,
              (SELECT jsonb_object_agg(c.modul_id, jsonb_build_object('sana', to_char(c.berilgan AT TIME ZONE 'Asia/Tashkent', 'DD.MM.YYYY'), 'ball', c.ball, 'jami', c.jami))
                 FROM kurs_modul_sertifikatlar c WHERE c.login = o.login) AS olgan
         FROM odam o ORDER BY o.sinf, o.full_name`,
      [u.school, sinf]);
    res.json({
      rol, sinf, bosqichlar: BOSQICHLAR,
      modullar: MODULLAR[rol].map((m) => ({ id: m.id, nom: m.nom, olgan: qatorlar.filter((q) => q.olgan?.[m.id]).length })),
      qatorlar: qatorlar.map((q) => ({ ...q, holat: q.holat ?? {}, olgan: q.olgan ?? {} })),
    });
  } catch (err) {
    replyError(res, err);
  }
});

// Urinishlari tugagan odamga testni qaytadan ochadi. { login, kurs_rol }
router.post("/kurs/qayta-ruxsat", async (req, res): Promise<void> => {
  try {
    const u = requireManager(req);
    const login = String(req.body?.login ?? "");
    const kursRol = String(req.body?.kurs_rol ?? "");
    await inTransaction(async (db) => {
      await db("SELECT pg_advisory_xact_lock(hashtext($1))", [`kurs:${login}`]);
      const [odam] = await db(
        `SELECT 1 FROM users WHERE login = $1 AND ($2::int IS NULL OR maktab_id = $2)
         UNION ALL SELECT 1 FROM staff WHERE login = $1 AND ($2::int IS NULL OR maktab_id = $2)`,
        [login, u.school]
      );
      if (!odam) throw new Refusal(404, "Foydalanuvchi topilmadi");
      const [sertifikat] = await db("SELECT 1 FROM kurs_sertifikatlar WHERE login = $1 AND kurs_rol = $2", [login, kursRol]);
      if (sertifikat) throw new Refusal(400, "Bu odam kursni tugatgan");
      await db("DELETE FROM kurs_urinishlar WHERE login = $1 AND kurs_rol = $2 AND ball IS NOT NULL", [login, kursRol]);
    });
    res.json({ ok: true });
  } catch (err) {
    replyError(res, err);
  }
});

export default router;
