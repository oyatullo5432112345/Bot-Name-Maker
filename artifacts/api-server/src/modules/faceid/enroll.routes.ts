// Yuzlarni ro'yxatga olish. Rasm saqlanmaydi — faqat yuzning raqamli izi, rozilik belgilangan bo'lsa.
import { Router, type IRouter } from "express";
import { query, queryOne } from "../../lib/db.js";
import { isoUtc } from "../../lib/iso-utc.js";
import { logger } from "../../lib/logger.js";
import { Refusal } from "../../lib/reply-error.js";
import { schoolOf } from "../auth/session.js";
import { ENROLL, allow, assertClass, canTouchClass, chosenSchool, isManager } from "./access.js";
import { findSimilar, isSamePerson, parseSamples } from "./descriptors.js";
import { STAFF_GROUP, personFor } from "./people.js";

const router: IRouter = Router();

// GET /faceid/students?class_name= — bitta sinf (yoki "Xodimlar") va kimning yuzi olingan
router.get("/faceid/students", allow(ENROLL, async (u, req) => {
  const className = String(req.query["class_name"] ?? "");
  if (!className) throw new Refusal(400, "class_name kerak");
  assertClass(u, className, "Bu sinf sizga biriktirilmagan");
  const staff = className === STAFF_GROUP;
  return query(
    `SELECT p.login, p.full_name,
            COALESCE(fp.consent, FALSE) AS enrolled,
            COALESCE(jsonb_array_length(fp.descriptors), 0)::int AS samples,
            ${isoUtc("fp.updated_at")} AS updated_at
       FROM ${staff ? "staff" : "users"} p LEFT JOIN face_profiles fp ON fp.student_login = p.login
      WHERE ($1::int IS NULL OR p.maktab_id = $1) ${staff ? "" : "AND p.class_name = $2"}
      ORDER BY p.full_name`,
    staff ? [schoolOf(u)] : [schoolOf(u), className],
  );
}));

// GET /faceid/classes — sinflar (o'quvchisi yo'g'i ham) va oxirida "Xodimlar".
// Admin maktab tanlamagan bo'lsa, bir xil nomli sinflar qo'shib ko'rsatiladi.
router.get("/faceid/classes", allow(ENROLL, async (u) => {
  const mid = schoolOf(u);
  const rows = await query<{ class_name: string; total: number; enrolled: number }>(
    `SELECT c.name AS class_name,
            COUNT(p.login)::int AS total,
            COUNT(fp.student_login)::int AS enrolled
       FROM classes c
       LEFT JOIN users p ON p.class_name = c.name AND p.maktab_id = c.maktab_id
       LEFT JOIN face_profiles fp ON fp.student_login = p.login AND fp.consent
      WHERE c.name <> '' AND ($1::int IS NULL OR c.maktab_id = $1)
      GROUP BY c.name`,
    [mid],
  );
  const list = rows
    .filter((r) => canTouchClass(u, r.class_name))
    .sort((a, b) => a.class_name.localeCompare(b.class_name, "uz", { numeric: true }));
  if (isManager(u)) {
    const s = await queryOne<{ total: number; enrolled: number }>(
      `SELECT COUNT(*)::int AS total, COUNT(fp.student_login)::int AS enrolled
         FROM staff p LEFT JOIN face_profiles fp ON fp.student_login = p.login AND fp.consent
        WHERE ($1::int IS NULL OR p.maktab_id = $1)`, [mid]);
    if (s?.total) list.push({ class_name: STAFF_GROUP, ...s });
  }
  return list;
}));

// POST /faceid/match-check { student_login, descriptors } — suratga olish paytida o'xshashlik ogohlantirishi
router.post("/faceid/match-check", allow(ENROLL, async (u, req) => {
  const ds = parseSamples(req.body?.descriptors);
  const person = await personFor(u, req.body?.student_login);
  return { similar: await findSimilar(person.login, person.maktab_id, ds) };
}));

// POST /faceid/enroll { student_login, descriptors: number[][], consent: true, force? }
router.post("/faceid/enroll", allow(ENROLL, async (u, req, res) => {
  const { student_login, descriptors, consent, force } = (req.body ?? {}) as {
    student_login?: string; descriptors?: unknown; consent?: boolean; force?: boolean;
  };
  if (consent !== true) throw new Refusal(400, "Ota-ona roziligi belgilanmagan — yuz ma'lumoti saqlanmaydi");
  const ds = parseSamples(descriptors);
  const person = await personFor(u, student_login);
  if (!isSamePerson(ds)) {
    throw new Refusal(422, "Namunalar bir-biriga o'xshamadi — kadrda faqat bitta o'quvchi bo'lsin va qayta urinib ko'ring");
  }
  const similar = force ? null : await findSimilar(person.login, person.maktab_id, ds);
  if (similar) { res.status(409).json({ error: "similar", similar }); return; }

  const rounded = ds.map((d) => d.map((v) => Math.round(v * 1e5) / 1e5));
  await query(
    `INSERT INTO face_profiles (student_login, descriptors, consent, consent_by, enrolled_by, updated_at, maktab_id)
     VALUES ($1, $2, TRUE, $3, $3, NOW(), $4)
     ON CONFLICT (student_login) DO UPDATE SET
       descriptors = EXCLUDED.descriptors, consent = TRUE, consent_by = EXCLUDED.consent_by,
       enrolled_by = EXCLUDED.enrolled_by, updated_at = NOW(), maktab_id = EXCLUDED.maktab_id`,
    [person.login, JSON.stringify(rounded), String(u.login), person.maktab_id],
  );
  return { ok: true, name: person.full_name, samples: rounded.length };
}));

// DELETE /faceid/enroll/:login — bitta odamning yuz izini butunlay o'chirish
router.delete("/faceid/enroll/:login", allow(ENROLL, async (u, req) => {
  const person = await personFor(u, String(req.params["login"] ?? ""));
  await query("DELETE FROM face_profiles WHERE student_login = $1", [person.login]);
  return { ok: true };
}));

// POST /faceid/reset — tanlangan maktabning hamma yuz izini o'chirish (faqat admin)
router.post("/faceid/reset", allow(["admin"], async (u) => {
  const mid = chosenSchool(u);
  const rows = await query("DELETE FROM face_profiles WHERE maktab_id = $1 RETURNING student_login", [mid]);
  logger.info({ mid, deleted: rows.length }, "Face ID: maktabning yuz ma'lumotlari o'chirildi");
  return { ok: true, deleted: rows.length };
}, "Faqat admin"));

export default router;
