import { replyError } from "../../lib/reply-error.js";
import { isHoliday, uzToday } from "../../lib/tatil.js";
import { Router, type IRouter } from "express";
import { query } from "../../lib/db.js";
import { tayyor as rasmTayyor } from "../admin/maktab-rasmi-schema.js";

const router: IRouter = Router();

// GET /api/maktablar/public — barcha faol maktablar (login sahifasi uchun)
router.get("/maktablar/public", async (_req, res): Promise<void> => {
  try {
    const rows = await query<{ id: number; nom: string }>(
      "SELECT id, nom FROM maktablar WHERE deleted_at IS NULL AND is_active = TRUE ORDER BY id"
    );
    res.json(rows);
  } catch (err) {
    replyError(res, err);
  }
});

interface Lavha { id: number; nom: string; direktor: string; tatil: boolean; keldi: number; jami: number; rasm: string | null }
let lavhalar: { at: number; rows: Promise<Lavha[]> } | null = null;

/** Maktab surati o'zgarganda chaqiriladi: kirish sahifasi eski ro'yxatni ko'rsatib turmasin */
export const lavhaYangila = () => { lavhalar = null; };

async function lavhaOl(): Promise<Lavha[]> {
  await rasmTayyor;
  const rows = await query<Omit<Lavha, "tatil">>(
    `SELECT m.id, m.nom, COUNT(u.login)::int AS jami,
            COALESCE((SELECT s.full_name FROM staff s WHERE s.maktab_id = m.id AND s.role = 'director' ORDER BY s.created_at LIMIT 1), m.direktor, '') AS direktor,
            (SELECT r.versiya FROM maktab_rasmlari r WHERE r.maktab_id = m.id) AS rasm,
            COUNT(*) FILTER (WHERE EXISTS (SELECT 1 FROM face_checkins_arxiv f WHERE f.student_login = u.login AND f.date = $1::date AND f.checked_at IS NOT NULL)
                                OR EXISTS (SELECT 1 FROM attendance a WHERE a.student_login = u.login AND a.date = $1::date AND a.status IN ('present', 'late')))::int AS keldi
       FROM maktablar m LEFT JOIN users u ON u.maktab_id = m.id AND substring(u.class_name from '^[0-9]+')::int BETWEEN 5 AND 11
      WHERE m.deleted_at IS NULL AND m.is_active GROUP BY m.id, m.nom, m.direktor ORDER BY m.id`, [uzToday()]);
  return Promise.all(rows.map(async (r) => {
    const tatil = await isHoliday(r.id);
    return { ...r, tatil, keldi: tatil ? 0 : r.keldi };
  }));
}

// GET /api/maktablar/lavha — kirish sahifasidagi maktab lavhalari: nomi, direktori, 5–11-sinf o'quvchilari soni va bugun nechtasi kelgani (ismlarsiz)
router.get("/maktablar/lavha", async (_req, res): Promise<void> => {
  try {
    // Sahifa hammaga ochiq: baza har kirishda emas, daqiqada bir marta so'raladi
    if (!lavhalar || Date.now() - lavhalar.at > 60_000) lavhalar = { at: Date.now(), rows: lavhaOl() };
    res.json(await lavhalar.rows);
  } catch (err) {
    lavhalar = null;
    replyError(res, err);
  }
});

// GET /api/classes/public?maktab_id= — sinflar ro'yxati
router.get("/classes/public", async (req, res): Promise<void> => {
  const mid = Number(req.query["maktab_id"]);
  if (!Number.isInteger(mid)) { res.status(400).json({ error: "maktab_id kerak" }); return; }
  try {
    const rows = await query<{ class_name: string }>(
      "SELECT DISTINCT name AS class_name FROM classes WHERE maktab_id = $1 AND name <> '' ORDER BY name",
      [mid]
    );
    res.json(rows);
  } catch (err) {
    replyError(res, err);
  }
});

// GET /api/students/public?maktab_id=&class_name=[&yangi=1] — o'quvchilar ro'yxati; yangi=1: faqat hali ro'yxatdan o'tmaganlar
router.get("/students/public", async (req, res): Promise<void> => {
  const mid = Number(req.query["maktab_id"]);
  const cn = String(req.query["class_name"] ?? "").trim();
  if (!Number.isInteger(mid) || !cn) {
    res.status(400).json({ error: "maktab_id va class_name kerak" });
    return;
  }
  try {
    const rows = await query<{ login: string; full_name: string }>(
      "SELECT login, full_name FROM users WHERE maktab_id = $1 AND class_name = $2 AND ($3 = FALSE OR NOT pin_set) ORDER BY full_name",
      [mid, cn, req.query["yangi"] === "1"]
    );
    res.json(rows);
  } catch (err) {
    replyError(res, err);
  }
});

export default router;
