// Rahbariyat uchun: kim qaysi modulni tugatgani va kim sertifikat olgani.
import { Router, type IRouter } from "express";
import { query } from "../../lib/db.js";
import { Refusal, replyError } from "../../lib/reply-error.js";
import { COURSE_NAMES, REPORT_ROLES, requireLearner, requireManager, type CourseRole } from "./course.js";
import { classOfStaff } from "../staff/class-teacher.js";
import { tayyor } from "./modul-schema.js";
import { BOSQICHLAR, MODULLAR } from "./modullar.js";
import { sertifikatFayli } from "./sertifikat.js";

const router: IRouter = Router();

// ?rol=oquvchi|oqituvchi|sinf_rahbari|rahbariyat
router.get("/kurs/hisobot", async (req, res): Promise<void> => {
  try {
    const u = requireManager(req);
    await tayyor;
    const rolFilter = typeof req.query["rol"] === "string" && req.query["rol"] !== "" ? req.query["rol"] : null;
    const qatorlar = await query<{
      login: string; full_name: string; sinf: string; kurs_rol: string;
      olgan: string[]; sertifikat_sana: string | null; kod: string | null; maktab: string | null;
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
              ARRAY(SELECT x.modul_id FROM kurs_modul_sertifikatlar x WHERE x.login = r.login) AS olgan,
              to_char(c.berilgan AT TIME ZONE 'Asia/Tashkent', 'DD.MM.YYYY') AS sertifikat_sana, c.kod,
              CASE WHEN $1::int IS NULL THEN m.nom END AS maktab
         FROM roster r
         LEFT JOIN maktablar m ON m.id = r.maktab_id
         LEFT JOIN kurs_sertifikatlar c ON c.login = r.login AND c.kurs_rol = r.kurs_rol
        WHERE ($2::text IS NULL OR r.kurs_rol = $2)
        ORDER BY r.kurs_rol, maktab, r.sinf, r.full_name`,
      [u.school, rolFilter]
    );
    const natija = qatorlar.map(({ olgan, ...x }) => {
      const modullar = MODULLAR[x.kurs_rol as CourseRole], jami = modullar.length;
      const tugagan = modullar.filter((m) => olgan.includes(m.id)).length;
      // Eski umumiy test sertifikati hisobga kirmaydi: hamma modul tugagan bo'lishi kerak
      const sertifikat = tugagan === jami && x.sertifikat_sana !== null;
      return { ...x, jami, tugagan, kurs_nomi: COURSE_NAMES[x.kurs_rol as CourseRole], sertifikat, sertifikat_sana: sertifikat ? x.sertifikat_sana : null, kod: sertifikat ? x.kod : null };
    });
    const sertifikatli = natija.filter((x) => x.sertifikat).length;
    res.json({ jami: natija.length, sertifikatli, sertifikatsiz: natija.length - sertifikatli, qatorlar: natija });
  } catch (err) {
    replyError(res, err);
  }
});

const CLASS_ROLES = ["sinf_rahbari", "boshlangich_oqituvchi"];

async function ozSinfi(login: string): Promise<string> {
  const [xodim] = await query<{ id: string; class_id: string | null }>("SELECT id, class_id FROM staff WHERE login = $1", [login]);
  return (xodim && (await classOfStaff(xodim.id, xodim.class_id))?.name) ?? "";
}

// maktab: bosh admin hamma maktabni birga ko'rgandagina qaytadi.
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
      ? "SELECT login, full_name, COALESCE(class_name, '') AS sinf, maktab_id FROM users WHERE ($1::int IS NULL OR maktab_id = $1) AND ($2::text IS NULL OR class_name = $2)"
      : `SELECT login, full_name, '' AS sinf, maktab_id FROM staff WHERE ($1::int IS NULL OR maktab_id = $1) AND $2::text IS NULL AND ${
        rol === "sinf_rahbari" ? "role = 'sinf_rahbari'" : rol === "rahbariyat" ? "role IN ('director', 'zavuch', 'zam_direktor', 'admin')" : "role NOT IN ('sinf_rahbari', 'director', 'zavuch', 'zam_direktor', 'admin')"}`;
    const qatorlar = await query<{ full_name: string; sinf: string; maktab: string | null; holat: Record<string, { bosqich: number; qulf: boolean }> | null; olgan: Record<string, { sana: string; ball: number; jami: number }> | null; sertifikat: string | null; kod: string | null }>(
      `WITH odam AS (${odamlar})
       SELECT o.full_name, o.sinf, CASE WHEN $1::int IS NULL THEN m.nom END AS maktab,
              (SELECT jsonb_object_agg(h.modul_id, jsonb_build_object('bosqich', h.bosqich, 'qulf', COALESCE(h.qulf_gacha > NOW(), FALSE)))
                 FROM kurs_modul_holat h WHERE h.login = o.login) AS holat,
              (SELECT jsonb_object_agg(c.modul_id, jsonb_build_object('sana', to_char(c.berilgan AT TIME ZONE 'Asia/Tashkent', 'DD.MM.YYYY'), 'ball', c.ball, 'jami', c.jami))
                 FROM kurs_modul_sertifikatlar c WHERE c.login = o.login) AS olgan,
              (SELECT to_char(s.berilgan AT TIME ZONE 'Asia/Tashkent', 'DD.MM.YYYY') FROM kurs_sertifikatlar s WHERE s.login = o.login AND s.kurs_rol = $3) AS sertifikat,
              (SELECT s.kod FROM kurs_sertifikatlar s WHERE s.login = o.login AND s.kurs_rol = $3) AS kod
         FROM odam o LEFT JOIN maktablar m ON m.id = o.maktab_id ORDER BY maktab, o.sinf, o.full_name`,
      [u.school, sinf, rol]);
    res.json({
      rol, sinf, bosqichlar: BOSQICHLAR,
      modullar: MODULLAR[rol].map((m) => ({ id: m.id, nom: m.nom, olgan: qatorlar.filter((q) => q.olgan?.[m.id]).length })),
      qatorlar: qatorlar.map((q) => {
        const tugadi = MODULLAR[rol].every((m) => q.olgan?.[m.id]);
        return { ...q, holat: q.holat ?? {}, olgan: q.olgan ?? {}, sertifikat: tugadi ? q.sertifikat : null, kod: tugadi ? q.kod : null };
      }),
    });
  } catch (err) {
    replyError(res, err);
  }
});

// Hisobotdagi odamning sertifikati: rahbariyat o'z maktabinikini, sinf rahbari o'z sinfinikini ochadi
router.get("/kurs/sertifikat/:kod", async (req, res): Promise<void> => {
  try {
    const u = requireLearner(req);
    const rahbariyat = REPORT_ROLES.includes(u.role);
    if (!rahbariyat && !CLASS_ROLES.includes(u.role)) throw new Refusal(403, "Ruxsat yo'q");
    await tayyor;
    const sinf = rahbariyat ? null : await ozSinfi(u.login);
    const [s] = await query<{ login: string; ism: string; kurs_rol: CourseRole }>(
      `SELECT c.login, c.ism, c.kurs_rol FROM kurs_sertifikatlar c
         LEFT JOIN users o ON o.login = c.login AND c.kurs_rol = 'oquvchi'
         LEFT JOIN staff x ON x.login = c.login AND c.kurs_rol <> 'oquvchi'
        WHERE c.kod = $1 AND ($2::int IS NULL OR COALESCE(o.maktab_id, x.maktab_id) = $2) AND ($3::text IS NULL OR (o.class_name = $3 AND $3 <> ''))`,
      [String(req.params["kod"]), u.school, sinf]);
    const fayl = s && await sertifikatFayli({ login: s.login, fullName: s.ism, school: null, course: s.kurs_rol });
    if (!fayl) throw new Refusal(404, "Sertifikat topilmadi");
    res.set("Content-Type", "image/jpeg").set("Cache-Control", "private, no-store").send(fayl.rasm);
  } catch (err) {
    replyError(res, err);
  }
});

export default router;
