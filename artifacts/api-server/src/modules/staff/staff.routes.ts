import { Router, type IRouter, type Request } from "express";
import crypto from "node:crypto";
import { query, queryOne } from "../../lib/db.js";
import {
  CreateStaffBody,
  UpdateStaffParams,
  UpdateStaffBody,
  DeleteStaffParams,
} from "@workspace/api-zod";
import { MANAGE_ROLES, SELF_SIGNUP_ROLES, requireAuth, requireManager, hashPassword, getAuthUser, schoolOf } from "../auth/session.js";
import { selfPasswordReady } from "../auth/self-password.js";
import { ismTozala } from "../../lib/ism.js";
import { ensureLoginId, genUniqueLoginId } from "../auth/login-id.js";
import { classOfStaff, clearStaffClass, setClassTeacher, type ClassRef } from "./class-teacher.js";
import { arxivgaOtkaz } from "../arxiv/arxiv.routes.js";
import { Refusal, replyError } from "../../lib/reply-error.js";

const router: IRouter = Router();
router.use("/staff", (_req, _res, next) => { void selfPasswordReady.then(() => next()); });

// Parol hech qachon o'qilmaydi — '' bilan almashtiriladi
const SELECT = `id, full_name, role, class_id, login, '' AS password, telegram_id::float8 AS telegram_id,
  subjects, can_teach, birthday, created_at, login_id, self_password`;

interface StaffRow {
  id: string; full_name: string; role: string; class_id: string | null; login: string; password: string;
  telegram_id: number | null; subjects: string[] | null; can_teach: boolean | null;
  birthday: string | null; created_at: string; login_id: string; self_password: boolean;
}

/** Kirish ID va tug'ilgan sana faqat rahbariyatga ko'rinadi. ID bilan parol yaratiladi, shuning uchun direktorning ID sini undan pastdagilar ko'rmaydi */
async function present(row: StaffRow, req: Request, sinfi?: ClassRef | null) {
  const role = String(getAuthUser(req.headers.authorization)?.["role"] ?? "");
  const cls = sinfi === undefined ? await classOfStaff(row.id, row.class_id) : sinfi;
  const { login_id, birthday, self_password, ...rest } = row;
  return {
    ...rest, class_id: cls?.id ?? null, class_name: cls?.name ?? null,
    subjects: row.subjects ?? [], can_teach: row.can_teach ?? false,
    ...(MANAGE_ROLES.includes(role) ? { login_id: mayChangeAccess(req, row.role) ? login_id : "", birthday, self_password } : {}),
  };
}

const newPassword = () => String(crypto.randomInt(100000, 1000000));

/** Direktor hisobining login/parolini faqat admin yoki direktor, mudirnikini faqat admin almashtiradi */
function mayChangeAccess(req: Request, targetRole: string): boolean {
  const role = getAuthUser(req.headers.authorization)?.["role"];
  if (role === "admin") return true;
  if (targetRole === "mudir" || targetRole === "admin") return false;
  return targetRole !== "director" || role === "director";
}

/** Sinf shu maktabniki ekanini tekshiradi (mid = null — admin, istalgan maktab) */
async function classAllowed(classId: string, mid: number | null): Promise<boolean> {
  return !!(await queryOne("SELECT 1 FROM classes WHERE id::text = $1 AND ($2::int IS NULL OR maktab_id = $2)", [classId, mid]));
}

// GET /api/staff/:id
router.get("/staff/:id", requireAuth, async (req, res): Promise<void> => {
  const { id } = req.params;
  const mid = schoolOf(getAuthUser(req.headers.authorization));
  const data = mid !== null
    ? await queryOne<StaffRow>(`SELECT ${SELECT} FROM staff WHERE id = $1 AND maktab_id = $2`, [id, mid])
    : await queryOne<StaffRow>(`SELECT ${SELECT} FROM staff WHERE id = $1`, [id]);
  if (!data) {
    res.status(404).json({ error: "Xodim topilmadi" });
    return;
  }
  res.json(await present(data, req));
});

// GET /api/staff — faqat o'z maktabi (admin → barcha)
router.get("/staff", requireAuth, async (req, res): Promise<void> => {
  try {
    const mid = schoolOf(getAuthUser(req.headers.authorization));
    const wsql = mid !== null ? "WHERE maktab_id = $1" : "";
    const vals = mid !== null ? [mid] : [];
    const rows = await query<StaffRow>(`SELECT ${SELECT} FROM staff ${wsql} ORDER BY full_name`, vals);
    // Hamma xodimning sinfi bitta so'rovda (qoidasi classOfStaff bilan bir xil: avval biriktirilgani, keyin rahbari bo'lgani)
    const sinflar = await query<ClassRef & { teacher_id: string | null }>("SELECT id, name, teacher_id FROM classes ORDER BY name");
    const idBilan = new Map(sinflar.map((c) => [c.id, c])), rahbarBilan = new Map([...sinflar].reverse().map((c) => [c.teacher_id, c]));
    res.json(await Promise.all(rows.map((d) => present(d, req, (d.class_id && idBilan.get(d.class_id)) || rahbarBilan.get(d.id) || null))));
  } catch (err) {
    req.log.error({ err }, "xodimlar ro'yxati");
    res.status(500).json({ error: "Ma'lumotlarni olishda xatolik" });
  }
});

// POST /api/staff/bulk
router.post("/staff/bulk", requireManager, async (req, res): Promise<void> => {
  const mid = schoolOf(getAuthUser(req.headers.authorization)) ?? 3;
  const { staff: items } = req.body as {
    staff: { full_name: string; role: string; subjects?: string[]; can_teach?: boolean }[];
  };
  if (!Array.isArray(items) || items.length === 0) {
    res.status(400).json({ error: "staff massivi bo'sh" });
    return;
  }

  const created: { full_name: string; login: string; password: string; login_id: string; role: string }[] = [];
  const errors: { full_name: string; error: string }[] = [];

  for (const s of items) {
    s.full_name = ismTozala(s.full_name);
    const parts = (s.full_name ?? "").trim().toLowerCase().split(" ");
    const base = parts[0] ?? "staff";
    const login = `${base}${Math.floor(100 + Math.random() * 900)}`;
    const password = SELF_SIGNUP_ROLES.includes(s.role) ? "" : newPassword(); // parolni o'zi yaratadi
    const can_teach = s.can_teach ?? (s.role === "teacher" || s.role === "sinf_rahbari" || s.role === "boshlangich_oqituvchi");
    try {
      const login_id = await genUniqueLoginId(mid);
      const passwordHash = password && (await hashPassword(password));
      await query(
        "INSERT INTO staff (full_name, role, login, password, login_id, telegram_id, subjects, can_teach, maktab_id) VALUES ($1,$2,$3,$4,$5,NULL,$6,$7,$8)",
        // subjects — TEXT[] ustun: pg massivni o'zi to'g'ri yozadi. JSON.stringify QILMAYMIZ
        // (aks holda "malformed array literal" xatosi va har bir qator xato bo'lib qoladi).
        [s.full_name, s.role, login, passwordHash, login_id, Array.isArray(s.subjects) ? s.subjects : [], can_teach, mid]
      );
      created.push({ full_name: s.full_name, login, password, login_id, role: s.role });
    } catch (err) {
      errors.push({ full_name: s.full_name, error: (err as Error).message });
    }
  }

  res.status(201).json({ created, errors });
});

// POST /api/staff
router.post("/staff", requireManager, async (req, res): Promise<void> => {
  const parsed = CreateStaffBody.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.message });
    return;
  }

  const parts = parsed.data.full_name.trim().toLowerCase().split(" ");
  const base = parts[0] ?? "staff";
  const login = `${base}${Math.floor(100 + Math.random() * 900)}`;
  const password = SELF_SIGNUP_ROLES.includes(parsed.data.role) ? "" : newPassword(); // parolni o'zi yaratadi
  const mid = schoolOf(getAuthUser(req.headers.authorization)) ?? 3; // yaratuvchining maktabi
  const classId = parsed.data.class_id ?? null;
  if (classId && !(await classAllowed(classId, mid))) { res.status(400).json({ error: "Sinf topilmadi" }); return; }

  try {
    const login_id = await genUniqueLoginId(mid);
    const passwordHash = password && (await hashPassword(password));
    const data = await queryOne<StaffRow>(
      `INSERT INTO staff (full_name, role, class_id, login, password, login_id, telegram_id, subjects, can_teach, maktab_id)
       VALUES ($1,$2,NULL,$3,$4,$5,NULL,$6,$7,$8) RETURNING ${SELECT}`,
      [ismTozala(parsed.data.full_name), parsed.data.role, login, passwordHash, login_id, parsed.data.subjects ?? [], parsed.data.can_teach ?? false, mid]
    );

    if (!data) {
      res.status(500).json({ error: "Xodim qo'shishda xatolik" });
      return;
    }
    if (classId) await setClassTeacher(classId, data.id);
    // parolning ASL (ochiq) ko'rinishini bir marta qaytaramiz — bazada esa xeshlangan
    res.status(201).json({ ...(await present(data, req)), password, login_id });
  } catch (err) {
    const msg = (err as Error).message ?? "";
    if (msg.includes("unique") || msg.includes("duplicate")) {
      res.status(409).json({ error: `"${login}" login allaqachon mavjud, qayta urinib ko'ring` });
    } else {
      replyError(res, err);
    }
  }
});

// PATCH /api/staff/:id
router.patch("/staff/:id", requireManager, async (req, res): Promise<void> => {
  const params = UpdateStaffParams.safeParse(req.params);
  if (!params.success) {
    res.status(400).json({ error: params.error.message });
    return;
  }

  const body = UpdateStaffBody.safeParse(req.body);
  if (!body.success) {
    res.status(400).json({ error: body.error.message });
    return;
  }

  const raw = body.data as Record<string, unknown>;
  const setClauses: string[] = [];
  const values: unknown[] = [];
  let idx = 1;

  if (raw["full_name"] != null) { setClauses.push(`full_name = $${idx++}`); values.push(ismTozala(raw["full_name"])); }
  if (raw["role"] != null) { setClauses.push(`role = $${idx++}`); values.push(raw["role"]); }
  if (raw["login"] != null) { setClauses.push(`login = $${idx++}`); values.push(raw["login"]); }
  if (raw["password"] != null && String(raw["password"]).trim()) {
    setClauses.push(`password = $${idx++}`);
    values.push(await hashPassword(String(raw["password"]).trim())); // xeshlab saqlaymiz
    setClauses.push("self_password = FALSE"); // tayyor parol berildi — o'zi yaratgani emas
  }
  if (raw["can_teach"] !== undefined) { setClauses.push(`can_teach = $${idx++}`); values.push(raw["can_teach"]); }
  if (raw["subjects"] !== undefined) { setClauses.push(`subjects = $${idx++}`); values.push(Array.isArray(raw["subjects"]) ? raw["subjects"] : []); }
  if (raw["birthday"] !== undefined) { setClauses.push(`birthday = $${idx++}`); values.push(raw["birthday"] || null); }

  const classId = raw["class_id"] as string | null | undefined; // undefined — o'zgarmaydi, null — bo'shatish
  if (setClauses.length === 0 && classId === undefined) {
    res.status(400).json({ error: "Yangilanadigan maydon yo'q" });
    return;
  }

  try {
    const mid = schoolOf(getAuthUser(req.headers.authorization));
    const target = await queryOne<{ id: string; role: string; login: string; maktab_id: number }>(
      "SELECT id, role, login, maktab_id FROM staff WHERE id::text = $1 AND ($2::int IS NULL OR maktab_id = $2)", [params.data.id, mid]
    );
    if (!target) { res.status(404).json({ error: "Xodim topilmadi" }); return; }
    const changesAccess = !!String(raw["password"] ?? "").trim() || (raw["login"] != null && raw["login"] !== target.login);
    if (changesAccess && !mayChangeAccess(req, target.role)) {
      res.status(403).json({ error: "Bu xodimning login va parolini almashtirishga ruxsatingiz yo'q" });
      return;
    }
    if (raw["role"] != null && raw["role"] !== target.role && !(mayChangeAccess(req, target.role) && mayChangeAccess(req, String(raw["role"])))) {
      res.status(403).json({ error: "Bu lavozimni almashtirishga ruxsatingiz yo'q" });
      return;
    }
    if (classId && !(await classAllowed(classId, target.maktab_id))) { res.status(400).json({ error: "Sinf topilmadi" }); return; }

    if (setClauses.length > 0) await query(`UPDATE staff SET ${setClauses.join(", ")} WHERE id = $${idx}`, [...values, target.id]);
    const current = await classOfStaff(target.id, (await queryOne<{ class_id: string | null }>("SELECT class_id FROM staff WHERE id = $1", [target.id]))?.class_id);
    if (classId !== undefined && classId !== (current?.id ?? null)) {
      await clearStaffClass(target.id);
      if (classId) await setClassTeacher(classId, target.id);
    }
    const data = await queryOne<StaffRow>(`SELECT ${SELECT} FROM staff WHERE id = $1`, [target.id]);
    res.json(await present(data!, req));
  } catch (err) {
    if ((err as { code?: string }).code === "23505") { res.status(409).json({ error: "Bu login band, boshqasini yozing" }); return; }
    req.log.error({ err }, "xodimni yangilash");
    res.status(500).json({ error: "Xodimni yangilashda xatolik" });
  }
});

// POST /api/staff/:id/new-password — yangi parol beradi va bir marta ko'rsatadi
router.post("/staff/:id/new-password", requireManager, async (req, res): Promise<void> => {
  const mid = schoolOf(getAuthUser(req.headers.authorization));
  const s = await queryOne<{ id: string; role: string; full_name: string }>(
    "SELECT id, role, full_name FROM staff WHERE id::text = $1 AND ($2::int IS NULL OR maktab_id = $2)", [req.params["id"], mid]
  );
  if (!s) { res.status(404).json({ error: "Xodim topilmadi" }); return; }
  if (!mayChangeAccess(req, s.role)) { res.status(403).json({ error: "Bu xodimning parolini almashtirishga ruxsatingiz yo'q" }); return; }
  const password = newPassword();
  await query("UPDATE staff SET password = $1, self_password = FALSE WHERE id = $2", [await hashPassword(password), s.id]);
  res.json({ full_name: s.full_name, login_id: await ensureLoginId("staff", s.id), password });
});

// POST /api/staff/:id/open-signup — eski parolni bekor qiladi, o'qituvchi yangisini o'zi yaratadi
router.post("/staff/:id/open-signup", requireManager, async (req, res): Promise<void> => {
  const mid = schoolOf(getAuthUser(req.headers.authorization));
  const s = await queryOne<{ id: string; role: string; full_name: string }>(
    "SELECT id, role, full_name FROM staff WHERE id::text = $1 AND ($2::int IS NULL OR maktab_id = $2)", [req.params["id"], mid]
  );
  if (!s) { res.status(404).json({ error: "Xodim topilmadi" }); return; }
  if (!SELF_SIGNUP_ROLES.includes(s.role)) { res.status(403).json({ error: "Bu xodimga parol beriladi, o'zi yaratmaydi" }); return; }
  if (!mayChangeAccess(req, s.role)) { res.status(403).json({ error: "Bu xodimning parolini almashtirishga ruxsatingiz yo'q" }); return; }
  await query("UPDATE staff SET password = '', self_password = FALSE WHERE id = $1", [s.id]);
  res.json({ full_name: s.full_name, login_id: await ensureLoginId("staff", s.id), password: "" });
});

// DELETE /api/staff/:id — xodim ishdan ketdi: ma'lumoti va hujjatlari arxivda qoladi
router.delete("/staff/:id", requireManager, async (req, res): Promise<void> => {
  const params = DeleteStaffParams.safeParse(req.params);
  if (!params.success) { res.status(400).json({ error: params.error.message }); return; }
  try {
    const u = getAuthUser(req.headers.authorization), mid = schoolOf(u);
    const s = await queryOne<{ id: string; role: string }>("SELECT id, role FROM staff WHERE id::text = $1 AND ($2::int IS NULL OR maktab_id = $2)", [params.data.id, mid]);
    if (!s) throw new Refusal(404, "Xodim topilmadi");
    if (s.id === u?.["id"]) throw new Refusal(400, "O'zingizni arxivga o'tkaza olmaysiz");
    if (!mayChangeAccess(req, s.role)) throw new Refusal(403, "Bu xodimni arxivga o'tkazishga ruxsatingiz yo'q");
    await arxivgaOtkaz("xodim", [s.id], req);
    res.sendStatus(204);
  } catch (err) { replyError(res, err); }
});

export default router;
