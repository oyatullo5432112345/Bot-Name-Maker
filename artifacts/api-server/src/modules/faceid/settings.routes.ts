// Face ID sozlamalari (umumiy, maktab va smena bo'yicha) va davomat xabarlari pauzasi.
import { Router, type IRouter } from "express";
import { query } from "../../lib/db.js";
import { Refusal } from "../../lib/reply-error.js";
import { schoolOf } from "../auth/session.js";
import { MANAGE, allow, nameOf } from "./access.js";
import { DATE_RE, TIME_RE } from "./clock.js";
import { getSettings, type FaceSettings } from "./settings.js";

const router: IRouter = Router();

const shiftOf = (v: unknown) => (Number(v) === 1 || Number(v) === 2 ? Number(v) : 0);

// GET /faceid/settings?smena=1|2 — 2 smenali maktabda har smenaga alohida
router.get("/faceid/settings", allow(MANAGE, (u, req) => getSettings(schoolOf(u), shiftOf(req.query["smena"]))));

/** Yaroqli qiymatlar olinadi, qolganlari avvalgicha qoladi */
function mergeSettings(cur: FaceSettings, b: Partial<FaceSettings>): FaceSettings {
  const time = (k: "late_after" | "default_end" | "open_from" | "close_after" | "late_until") =>
    typeof b[k] === "string" && TIME_RE.test(b[k]) ? b[k] : cur[k];
  const day = (k: "quarter_start" | "quarter_end") =>
    typeof b[k] === "string" && (b[k] === "" || DATE_RE.test(b[k])) ? b[k] : cur[k];
  const flag = (k: "notify" | "notify_group") => (typeof b[k] === "boolean" ? b[k] : cur[k]);
  const num = (k: "threshold" | "min_stay" | "hour_limit", min: number, max: number) => {
    const v = b[k];
    return typeof v === "number" && v >= min && v <= max ? v : cur[k];
  };
  const url = typeof b.turniket_url === "string" ? b.turniket_url.trim() : null;
  return {
    late_after: time("late_after"),
    notify: flag("notify"),
    notify_group: flag("notify_group"),
    threshold: num("threshold", 0.3, 0.65),
    min_stay: Math.round(num("min_stay", 1, 480)),
    default_end: time("default_end"),
    open_from: time("open_from"),
    close_after: time("close_after"),
    late_until: time("late_until"),
    quarter_start: day("quarter_start"),
    quarter_end: day("quarter_end"),
    hour_limit: Math.round(num("hour_limit", 1, 500)),
    turniket_url: url !== null && (url === "" || /^https?:\/\/[^\s]{3,250}$/.test(url)) ? url : cur.turniket_url,
  };
}

router.post("/faceid/settings", allow(MANAGE, async (u, req) => {
  const mid = schoolOf(u);
  const smena = shiftOf(req.body?.smena);
  const next = mergeSettings(await getSettings(mid, smena), req.body ?? {});
  if (mid === null) {
    // Admin maktab tanlamagan: barcha maktablar uchun boshlang'ich qiymat
    await query(
      `INSERT INTO face_settings (id, data, updated_at) VALUES (1, $1, NOW())
       ON CONFLICT (id) DO UPDATE SET data = EXCLUDED.data, updated_at = NOW()`,
      [JSON.stringify(next)],
    );
  } else {
    await query(
      `INSERT INTO face_settings_school (maktab_id, smena, data, updated_at) VALUES ($1, $2, $3, NOW())
       ON CONFLICT (maktab_id, smena) DO UPDATE SET data = EXCLUDED.data, updated_at = NOW()`,
      [mid, smena, JSON.stringify(next)],
    );
  }
  return next;
}));

const ALL_SCHOOLS = 0;

// GET /faceid/msg-pause — davomat xabarlari to'xtatilganmi
router.get("/faceid/msg-pause", allow(MANAGE, async (u) => {
  const mid = schoolOf(u);
  const rows = await query<{ maktab_id: number }>(
    "SELECT maktab_id FROM face_msg_pause WHERE paused AND maktab_id IN ($1, $2)", [ALL_SCHOOLS, mid ?? ALL_SCHOOLS]);
  const paused = new Set(rows.map((r) => r.maktab_id));
  return {
    global: paused.has(ALL_SCHOOLS), school: mid !== null && paused.has(mid),
    can_global: u.role === "admin", has_school: mid !== null,
  };
}));

// POST /faceid/msg-pause { scope: "global" | "school", paused }
router.post("/faceid/msg-pause", allow(MANAGE, async (u, req) => {
  const { scope, paused } = (req.body ?? {}) as { scope?: string; paused?: boolean };
  if (typeof paused !== "boolean") throw new Refusal(400, "paused (true/false) kerak");
  if (scope !== "global" && scope !== "school") throw new Refusal(400, "scope: 'global' yoki 'school' bo'lsin");
  if (scope === "global" && u.role !== "admin") throw new Refusal(403, "Umumiy pauzani faqat admin qila oladi");
  const mid = scope === "global" ? ALL_SCHOOLS : schoolOf(u);
  if (mid === null) throw new Refusal(400, "Avval maktabni tanlang");
  await query(
    `INSERT INTO face_msg_pause (maktab_id, paused, by_name, updated_at) VALUES ($1, $2, $3, NOW())
     ON CONFLICT (maktab_id) DO UPDATE SET paused = EXCLUDED.paused, by_name = EXCLUDED.by_name, updated_at = NOW()`,
    [mid, paused, nameOf(u)],
  );
  return { ok: true, paused };
}));

export default router;
