// Eshikdagi kiosk: yuz izlarini berish, keldi/ketdi yozish va turniketga signal.
import zlib from "node:zlib";
import { Router, type IRouter } from "express";
import { query } from "../../lib/db.js";
import { logger } from "../../lib/logger.js";
import { Refusal } from "../../lib/reply-error.js";
import { uzDateStr } from "../../lib/tg-shared.js";
import { schoolActive } from "../admin/maktab-ochiq.js";
import { schoolOf } from "../auth/session.js";
import { MANAGE, allow, type AuthUser } from "./access.js";
import { scan, type ScanMode, type ScanResult } from "./checkins.js";
import { plusMin, uzMoment, uzTime } from "./clock.js";
import { exitApprovedSql } from "./excuses.js";
import { classStarts, outTimes } from "./lessons.js";
import { otishYoz } from "./otishlar.js";
import { STAFF_GROUP, personFor } from "./people.js";
import { STAFF_LOG } from "./staff-checkins.js";
import { getSettings } from "./settings.js";
import { shiftRuns } from "../timetable/shifts.js";

const router: IRouter = Router();

// Tanish sifatiga ta'sir qilmaydi, sekin internetda hajm kamayadi
const compact = (v: number[]) => (Array.isArray(v) ? v.map((x) => Math.round(Number(x) * 1e4) / 1e4) : v);

// GET /faceid/descriptors — rozilik berganlarning yuz izlari va bugungi holati.
// ?light=1 — yuz izisiz, tez-tez yangilash uchun.
router.get("/faceid/descriptors", allow(MANAGE, async (u, req, res) => {
  const mid = schoolOf(u);
  const light = req.query["light"] === "1";
  const today = uzDateStr();
  const [rows, base, starts, out_from, runs] = await Promise.all([
    query<{ d: number[][] | null }>(
      `SELECT fp.student_login AS login,
              COALESCE(u.full_name, s.full_name) AS name,
              COALESCE(NULLIF(u.class_name, ''), $4) AS class_name,
              CASE WHEN $3 THEN NULL ELSE fp.descriptors END AS d,
              to_char(fc.checked_at AT TIME ZONE 'Asia/Tashkent', 'HH24:MI') AS arrived,
              (EXTRACT(EPOCH FROM fc.checked_at) * 1000)::float8 AS arrived_ms,
              to_char(fc.left_at AT TIME ZONE 'Asia/Tashkent', 'HH24:MI') AS "left",
              ${exitApprovedSql("fp.student_login", "$1::date")} AS permit
         FROM face_profiles fp
         LEFT JOIN users u ON u.login = fp.student_login
         LEFT JOIN staff s ON s.login = fp.student_login
         LEFT JOIN LATERAL (
           SELECT checked_at, left_at FROM face_checkins WHERE u.login IS NOT NULL AND student_login = u.login AND date = $1::date
           UNION ALL
           SELECT checked_at, left_at FROM ${STAFF_LOG} d WHERE u.login IS NULL AND d.login = s.login AND d.date = $1::date
         ) fc ON TRUE
        WHERE fp.consent AND (u.login IS NOT NULL OR s.login IS NOT NULL)
          AND ($2::int IS NULL OR fp.maktab_id = $2)`,
      [today, mid, light, STAFF_GROUP],
    ),
    getSettings(mid), classStarts(mid), outTimes(mid), mid === null ? [] : shiftRuns(mid),
  ]);
  // 2-smenada sinfi bor maktabda kiosk oxirgi smena tugaguncha ochiq turadi
  const closes = runs.at(-1)?.departAt ?? "";
  const settings = runs.length > 1 && closes > base.close_after ? { ...base, close_after: closes } : base;
  // Xodim uchun ekrandagi "kech" ham yaqin smenaning boshidan
  const second = runs.length > 1 ? runs[1]!.arrivedAt : "";
  if (second && uzTime() >= plusMin(second, -120)) starts[STAFF_GROUP] = second;
  const people = rows.map((r) => ({ ...r, d: (r.d ?? []).map(compact) }));
  const gz = zlib.gzipSync(JSON.stringify({ date: today, now: Date.now(), settings, starts, out_from, people }), { level: 6 });
  res.setHeader("Cache-Control", "no-store");
  res.setHeader("Content-Type", "application/json; charset=utf-8");
  res.setHeader("Content-Encoding", "gzip");
  res.setHeader("Content-Length", String(gz.length));
  res.end(gz);
}));

/**
 * Turniket/relay ga "ruxsat" signali (3 soniya kutiladi). Signal bormasa ham davomat yozuvi saqlanadi.
 */
async function openTurnstile(mid: number, event: "in" | "out", login: string, name: string): Promise<void> {
  const url = (await getSettings(mid)).turniket_url?.trim();
  if (!url) return;
  await fetch(url, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ event, student_login: login, name, at: new Date().toISOString() }),
    signal: AbortSignal.timeout(3000),
  });
}

const LATE_DELIVERY_MS = 60_000;

/**
 * Internet uzilganda kiosk belgini saqlab, keyin yuboradi (at — belgilangan payt, ms).
 * Kech yetib kelgan belgi o'z vaqti bilan yoziladi; o'tgan kunniki bugunga yozilmaydi.
 */
function markedTime(at: unknown): string | null {
  if (typeof at !== "number" || !Number.isFinite(at) || Math.abs(at) > 8e15 || Date.now() - at < LATE_DELIVERY_MS) return null;
  const { day, time } = uzMoment(at);
  if (day !== uzDateStr()) throw new Refusal(409, "Bu belgi o'tgan kunga tegishli");
  return time;
}

async function scanRequest(u: AuthUser, body: unknown, forced?: ScanMode): Promise<ScanResult> {
  if (!(await schoolActive(schoolOf(u)))) {
    throw new Refusal(409, "Bu maktab arxivda, Face ID yopiq.");
  }
  const b = (body ?? {}) as { student_login?: string; mode?: string; distance?: number; device?: string; at?: number; faqat_otish?: boolean };
  const person = await personFor(u, b.student_login);
  const mode = forced ?? (b.mode === "in" || b.mode === "out" ? b.mode : "auto");
  const time = markedTime(b.at);
  const now = Date.now(), ms = typeof b.at === "number" && Number.isFinite(b.at) ? Math.min(b.at, now) : now;
  // Bugun allaqachon belgilangan odam yana o'tdi: davomat o'zgarmaydi, faqat o'tish yoziladi
  if (b.faqat_otish === true) {
    await otishYoz(person, ms, "");
    return { event: "already_in", name: person.full_name, class_name: person.class_name, time: uzMoment(ms).time };
  }
  const r = await scan(person, mode, {
    distance: typeof b.distance === "number" ? b.distance : null,
    device: String(b.device ?? "").slice(0, 60),
    time,
  });
  void otishYoz(person, ms, r.event === "in" ? "keldi" : r.event === "out" ? "ketdi" : "");
  if (!time && (r.event === "in" || r.event === "out")) {
    void openTurnstile(person.maktab_id, r.event, person.login, r.name)
      .catch((err) => logger.warn({ err }, "turniket signali yuborilmadi"));
  }
  return r;
}

// POST /faceid/scan { student_login, mode: "auto" | "in" | "out", distance, device, at? }
router.post("/faceid/scan", allow(MANAGE, (u, req) => scanRequest(u, req.body)));

// POST /faceid/checkin — eski versiya bilan moslik (faqat "keldi")
router.post("/faceid/checkin", allow(MANAGE, async (u, req) => {
  const r = await scanRequest(u, req.body, "in");
  return { ...r, ok: r.event === "in", already: r.event === "already_in" };
}));

export default router;
