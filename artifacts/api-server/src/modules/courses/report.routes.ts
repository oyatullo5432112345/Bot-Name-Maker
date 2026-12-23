// Rahbariyat uchun: kim kursni tugatgani va qayta topshirishga ruxsat.
import { Router, type IRouter } from "express";
import { inTransaction, query } from "../../lib/db.js";
import { Refusal, replyError } from "../../lib/reply-error.js";
import { COURSE_NAMES, requireManager, type CourseRole } from "./course.js";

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
