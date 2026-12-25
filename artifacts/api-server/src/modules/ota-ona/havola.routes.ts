// Ota-ona havolalarini berish: sinf rahbari o'z sinfiga, rahbariyat tanlagan sinfiga.
import { Router, type IRouter } from "express";
import { inTransaction, query } from "../../lib/db.js";
import { Refusal, replyError } from "../../lib/reply-error.js";
import { siteUrl } from "../../lib/site-url.js";
import { getAuthUser } from "../auth/session.js";
import { guard, scopeOf } from "../auth/student-ids.routes.js";
import { kalitYasa } from "./kalit.js";
import { tayyor } from "./schema.js";

const router: IRouter = Router();
const ismi = (auth: string | undefined) => String(getAuthUser(auth)?.["full_name"] ?? "").trim();

// GET /ota-ona/havolalar?class_name=7-A
router.get("/ota-ona/havolalar", guard, async (req, res): Promise<void> => {
  const s = await scopeOf(req, res, req.query["class_name"]);
  if (!s) return;
  try {
    await tayyor;
    const rows = await query<{ login: string; full_name: string; id: string | null; oxirgi_kirish: string | null; botda: number }>(
      `SELECT u.login, u.full_name, h.id, to_char(h.oxirgi_kirish AT TIME ZONE 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS"Z"') AS oxirgi_kirish,
              (SELECT COUNT(*)::int FROM ota_ona_telegram t WHERE t.havola_id = h.id) AS botda
         FROM users u LEFT JOIN ota_ona_havolalar h ON h.login = u.login AND h.bekor IS NULL
        WHERE u.maktab_id = $1 AND u.class_name = $2 ORDER BY u.full_name`, [s.mid, s.cls]);
    res.set("Cache-Control", "no-store").json({
      class_name: s.cls, sayt: siteUrl(),
      oquvchilar: rows.map(({ id, ...r }) => ({ ...r, kalit: id && kalitYasa(id) })),
    });
  } catch (err) { replyError(res, err); }
});

// POST /ota-ona/havolalar { class_name } — havolasi yo'qlarga beradi, borini o'zgartirmaydi
router.post("/ota-ona/havolalar", guard, async (req, res): Promise<void> => {
  const s = await scopeOf(req, res, req.body?.class_name);
  if (!s) return;
  try {
    await tayyor;
    const r = await query(
      `INSERT INTO ota_ona_havolalar (login, yaratdi)
       SELECT login, $3 FROM users WHERE maktab_id = $1 AND class_name = $2 AND login IS NOT NULL
       ON CONFLICT (login) WHERE bekor IS NULL DO NOTHING RETURNING id`, [s.mid, s.cls, ismi(req.headers.authorization)]);
    res.json({ yaratildi: r.length });
  } catch (err) { replyError(res, err); }
});

// POST /ota-ona/havolalar/almashtir { login, class_name } — havola begonaga tushsa: eskisi darhol ishlamay qoladi
router.post("/ota-ona/havolalar/almashtir", guard, async (req, res): Promise<void> => {
  const s = await scopeOf(req, res, req.body?.class_name);
  if (!s) return;
  try {
    await tayyor;
    const login = String(req.body?.login ?? "");
    await inTransaction(async (tx) => {
      const [bola] = await tx("SELECT 1 FROM users WHERE login = $1 AND maktab_id = $2 AND class_name = $3 FOR UPDATE", [login, s.mid, s.cls]);
      if (!bola) throw new Refusal(404, "O'quvchi topilmadi");
      await tx("UPDATE ota_ona_havolalar SET bekor = NOW() WHERE login = $1 AND bekor IS NULL", [login]);
      await tx("INSERT INTO ota_ona_havolalar (login, yaratdi) VALUES ($1, $2)", [login, ismi(req.headers.authorization)]);
    });
    res.json({ ok: true });
  } catch (err) { replyError(res, err); }
});

export default router;
