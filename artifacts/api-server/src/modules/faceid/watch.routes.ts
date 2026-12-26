// Jonli kuzatuv: maktablar holati, jurnal va navbatchi. Ulanishning o'zi watch-hub.ts da.
import { Router, type IRouter } from "express";
import { query } from "../../lib/db.js";
import { Refusal } from "../../lib/reply-error.js";
import { isRealTelegramId } from "../../lib/tg-shared.js";
import { isUuid } from "../../lib/uuid.js";
import { schoolOf } from "../auth/session.js";
import { tayyor } from "../kamera/koprik.js";
import { MANAGE, allow, chosenSchool } from "./access.js";
import { WATCHERS, kiosksOf } from "./watch-hub.js";
import { readLog } from "./watch-log.js";

const router: IRouter = Router();

// GET /kuzatuv/maktablar — qaysi maktabda kiosk ulangan va kim navbatchi
router.get("/kuzatuv/maktablar", allow(WATCHERS, async () => {
  await tayyor;
  const rows = await query<{ id: number; nom: string; navbatchi: string | null; kamera_bor: boolean }>(
    `SELECT m.id, m.nom, s.full_name AS navbatchi, EXISTS (SELECT 1 FROM kuzatuv_kopriklar k WHERE k.maktab_id = m.id AND k.faol) AS kamera_bor
       FROM maktablar m
       LEFT JOIN kuzatuv_navbatchi n ON n.maktab_id = m.id
       LEFT JOIN staff s ON s.id = n.staff_id AND s.maktab_id = m.id
      WHERE m.deleted_at IS NULL ORDER BY m.id`);
  return rows.map((r) => ({ ...r, kiosklar: kiosksOf(r.id) }));
}));

// GET /kuzatuv/jurnal — admin hammasini, maktab rahbariyati o'z maktabi qachon kuzatilganini ko'radi
router.get("/kuzatuv/jurnal", allow(MANAGE, (u) => readLog(schoolOf(u))));

// GET /kuzatuv/navbatchi — hozirgi navbatchi va tanlash uchun xodimlar
router.get("/kuzatuv/navbatchi", allow(MANAGE, async (u) => {
  const mid = chosenSchool(u);
  const [cur] = await query<{ staff_id: string }>("SELECT staff_id FROM kuzatuv_navbatchi WHERE maktab_id = $1", [mid]);
  const staff = await query<{ id: string; full_name: string; role: string; telegram_id: string | null }>(
    "SELECT id, full_name, role, telegram_id::text AS telegram_id FROM staff WHERE maktab_id = $1 ORDER BY full_name", [mid]);
  return {
    navbatchi: staff.some((s) => s.id === cur?.staff_id) ? cur!.staff_id : null,
    xodimlar: staff.map(({ telegram_id, ...s }) => ({ ...s, telegram: !!telegram_id && isRealTelegramId(Number(telegram_id)) })),
  };
}));

// PUT /kuzatuv/navbatchi { staff_id }
router.put("/kuzatuv/navbatchi", allow(["admin", "director"], async (u, req) => {
  const mid = chosenSchool(u);
  const id = (req.body as { staff_id?: unknown } | undefined)?.staff_id;
  if (typeof id !== "string" || !isUuid(id)) throw new Refusal(400, "Xodimni tanlang");
  const [saved] = await query(
    `INSERT INTO kuzatuv_navbatchi (maktab_id, staff_id)
     SELECT maktab_id, id FROM staff WHERE id = $1 AND maktab_id = $2
     ON CONFLICT (maktab_id) DO UPDATE SET staff_id = EXCLUDED.staff_id, updated_at = NOW() RETURNING maktab_id`, [id, mid]);
  if (!saved) throw new Refusal(404, "Xodim topilmadi");
  return { ok: true };
}, "Navbatchini direktor belgilaydi"));

export default router;
