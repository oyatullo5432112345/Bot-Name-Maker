// Xodimlarning 5 xonali kirish IDlari: ro'yxat va yangilash
import { Router, type IRouter } from "express";
import { query, queryOne } from "../../lib/db.js";
import { getAuthUser, requireManager, requireRole, schoolOf } from "../auth/session.js";
import { genUniqueLoginId } from "../auth/login-id.js";

const router: IRouter = Router();

// GET /api/admin/staff-ids — barcha xodimlar (5 xonali ID va fanlari bilan)
router.get("/admin/staff-ids", requireManager, async (req, res): Promise<void> => {
  try {
    const mid = schoolOf(getAuthUser(req.headers.authorization));
    const cols = "id, full_name, login, role, COALESCE(login_id, '') AS login_id, COALESCE(subjects, '{}') AS subjects";
    const rows = mid !== null
      ? await query<{ id: string; full_name: string; login: string; role: string; login_id: string; subjects: string[] }>(
          `SELECT ${cols} FROM staff WHERE maktab_id = $1 ORDER BY full_name`,
          [mid],
        )
      : await query<{ id: string; full_name: string; login: string; role: string; login_id: string; subjects: string[] }>(
          `SELECT ${cols} FROM staff ORDER BY full_name`,
        );
    res.json(rows);
  } catch (err) {
    res.status(500).json({ error: `Kirish IDlarini yuklab bo'lmadi: ${(err as Error).message}` });
  }
});

// POST /api/admin/staff-ids/regenerate — bitta xodim uchun yangi 5 xonali ID
router.post("/admin/staff-ids/regenerate", requireRole("admin"), async (req, res): Promise<void> => {
  try {
    const { staff_id } = req.body as { staff_id?: string };
    if (!staff_id) { res.status(400).json({ error: "staff_id kerak" }); return; }
    const staff = await queryOne<{ id: string }>("SELECT id FROM staff WHERE id = $1", [staff_id]);
    if (!staff) { res.status(404).json({ error: "Xodim topilmadi" }); return; }
    // 5 xonali, users/staff/admin ID lari bilan to'qnashmaydigan kod
    const newId = await genUniqueLoginId(3);
    await query("UPDATE staff SET login_id = $1 WHERE id = $2", [newId, staff_id]);
    res.json({ login_id: newId });
  } catch (err) {
    res.status(500).json({ error: (err as Error).message });
  }
});

// POST /api/admin/staff-ids/regenerate-all — barcha xodimlarga yangi 5 xonali ID
router.post("/admin/staff-ids/regenerate-all", requireRole("admin"), async (req, res): Promise<void> => {
  try {
    const mid = schoolOf(getAuthUser(req.headers.authorization));
    const staffRows = mid !== null
      ? await query<{ id: string }>("SELECT id FROM staff WHERE maktab_id = $1", [mid])
      : await query<{ id: string }>("SELECT id FROM staff");
    let updated = 0;
    for (const s of staffRows) {
      const newId = await genUniqueLoginId(3);
      await query("UPDATE staff SET login_id = $1 WHERE id = $2", [newId, s.id]);
      updated++;
    }
    res.json({ updated });
  } catch (err) {
    res.status(500).json({ error: (err as Error).message });
  }
});

export default router;
