// ═══════════════════════════════════════════════════════════════════════════
//  FACE ID — maktabga kirishda yuz orqali davomat
//
//  • Yuzni tanish BRAUZERDA (telefon kamerasi) bajariladi — server faqat
//    128 sonli "yuz izi"ni (descriptor) saqlaydi. RASM SAQLANMAYDI.
//  • Ro'yxatga olish faqat ota-ona roziligi belgilangan holda.
//  • Kiosk (eshikdagi telefon) o'quvchini tanisa → KELDI yoki KETDI:
//    - bugun hali kelmagan → "keldi" / "kech qoldi" (davomatga yoziladi)
//    - kelganiga min_stay daqiqadan ko'p bo'lgan → "ketdi"
//      (dars jadvalidagi oxirgi darsidan oldin bo'lsa → "erta ketdi")
//    + o'quvchiga Telegram xabar.
// ═══════════════════════════════════════════════════════════════════════════

import zlib from "zlib";
import { Router, type IRouter, type Request, type Response } from "express";
import { query, queryOne } from "../lib/db.js";
import { logger } from "../lib/logger.js";
import { getAuthUser, schoolOf } from "./auth.js";
import { schoolActive } from "./maktablar.js";
import { isHoliday } from "../lib/tatil.js";
import { notifyUser } from "../lib/notify.js";
import * as XLSX from "xlsx";
import { toNewUzbekAlphabet as alifbo } from "../lib/alifbo.js";
import { periodTimesFor } from "../lib/period-times.js";
import { isRealTelegramId, uzDateStr, uzHourMin, uzDay, sendToChat, sendDocumentToChat, esc, getClassChats, getChatsByPurpose, sleep, sendTrackedMessage, clearTrackedMessages } from "../lib/tg-shared.js";

const router: IRouter = Router();

const MANAGE = ["admin", "director", "zam_direktor", "zavuch"];
const ENROLL = [...MANAGE, "sinf_rahbari", "boshlangich_oqituvchi", "teacher"];
const DESCRIPTOR_LEN = 128;

// ─── Sxema (server ishga tushganda, idempotent) ─────────────────────────────
const FACE_SCHEMA_SQL = `
CREATE TABLE IF NOT EXISTS face_profiles (
  student_login TEXT PRIMARY KEY,
  descriptors   JSONB NOT NULL,
  consent       BOOLEAN NOT NULL DEFAULT FALSE,
  consent_by    TEXT NOT NULL DEFAULT '',
  enrolled_by   TEXT NOT NULL DEFAULT '',
  created_at    TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at    TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE TABLE IF NOT EXISTS face_checkins (
  id            UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  student_login TEXT NOT NULL,
  student_name  TEXT NOT NULL DEFAULT '',
  class_name    TEXT NOT NULL DEFAULT '',
  date          DATE NOT NULL,
  checked_at    TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  status        TEXT NOT NULL DEFAULT 'present',
  distance      REAL,
  device        TEXT NOT NULL DEFAULT '',
  UNIQUE (student_login, date)
);
CREATE INDEX IF NOT EXISTS idx_face_checkins_date ON face_checkins(date, class_name);
ALTER TABLE face_checkins ADD COLUMN IF NOT EXISTS left_at TIMESTAMPTZ;
ALTER TABLE face_checkins ADD COLUMN IF NOT EXISTS left_early BOOLEAN NOT NULL DEFAULT FALSE;
ALTER TABLE face_checkins ADD COLUMN IF NOT EXISTS excused BOOLEAN NOT NULL DEFAULT FALSE;
ALTER TABLE face_checkins ADD COLUMN IF NOT EXISTS excuse_reason TEXT NOT NULL DEFAULT '';
ALTER TABLE face_checkins ADD COLUMN IF NOT EXISTS excused_by TEXT NOT NULL DEFAULT '';
ALTER TABLE face_checkins ADD COLUMN IF NOT EXISTS truant BOOLEAN NOT NULL DEFAULT FALSE;
ALTER TABLE face_checkins ADD COLUMN IF NOT EXISTS club BOOLEAN NOT NULL DEFAULT FALSE;
ALTER TABLE face_checkins ALTER COLUMN checked_at DROP NOT NULL;
CREATE TABLE IF NOT EXISTS face_settings (
  id         SMALLINT PRIMARY KEY,
  data       JSONB NOT NULL DEFAULT '{}'::jsonb,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
-- Har maktab o'z sozlamasini (tugash vaqti va h.k.) belgilaydi; 2 smenali maktabda
-- har smenaga alohida. smena = 0 → maktabning umumiy (1 smenali yoki standart) sozlamasi.
CREATE TABLE IF NOT EXISTS face_settings_school (
  maktab_id  INTEGER  NOT NULL,
  smena      SMALLINT NOT NULL DEFAULT 0,
  data       JSONB    NOT NULL DEFAULT '{}'::jsonb,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  PRIMARY KEY (maktab_id, smena)
);
-- "Muntazam kelmaydigan" o'quvchilar — doimiy belgi (yil oxirigacha).
CREATE TABLE IF NOT EXISTS face_chronic (
  student_login TEXT PRIMARY KEY,
  class_name    TEXT NOT NULL DEFAULT '',
  note          TEXT NOT NULL DEFAULT '',
  marked_by     TEXT NOT NULL DEFAULT '',
  until         DATE,
  created_at    TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  maktab_id     INTEGER
);
-- #11: chorakda 36 soat chegarasidan o'tgan o'quvchilar — bir chorakda bir marta ogohlantiriladi.
CREATE TABLE IF NOT EXISTS hour_limit_alerts (
  student_login TEXT NOT NULL,
  quarter_start DATE NOT NULL,
  maktab_id     INTEGER,
  class_name    TEXT NOT NULL DEFAULT '',
  hours         INTEGER NOT NULL DEFAULT 0,
  created_at    TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  PRIMARY KEY (student_login, quarter_start)
);`;

void query(FACE_SCHEMA_SQL)
  .then(() => logger.info("Face ID jadvallari tayyor ✅"))
  .catch((err) => logger.error({ err }, "Face ID sxemasini yaratishda xato"));

// ─── Sozlamalar ─────────────────────────────────────────────────────────────

export interface FaceSettings {
  late_after: string; // "08:00" — shundan keyin kelsa "kech qoldi"
  paused?: boolean; // davomat xabarlari pauzada (global yoki shu maktab)
  notify: boolean; // o'quvchiga (ota-onasiga) shaxsiy Telegram xabar
  notify_group: boolean; // har bir o'quvchi kir/chiqishini O'Z SINF GURUHIGA darhol, alohida post qilish (vaqti bilan)
  threshold: number; // moslik chegarasi (kichik = qat'iyroq)
  min_stay: number; // kelganidan keyin necha daqiqadan so'ng skanerlash "ketdi" deb hisoblanadi
  default_end: string; // "13:30" — dars jadvali yo'q bo'lsa, darslar tugash vaqti (shundan oldin ketsa "erta")
  open_from: string; // "06:00" — Face ID shu vaqtdan boshlab ishlaydi
  close_after: string; // "14:30" — shu vaqtdan keyin Face ID yopiladi, kunlik faoliyat tugaydi
  late_until: string; // "10:00" — shu vaqtgacha kelsa "kech keldi" (lekin kelgan), keyin kelmagan hisoblanadi
  quarter_start: string; // "YYYY-MM-DD" — chorak boshlanishi (sababsiz dars soatlari shu sanadan hisoblanadi); bo'sh = avtomatik
  quarter_end: string;   // "YYYY-MM-DD" — chorak tugashi (#11: shu sanagача soat hisoblanadi); bo'sh = bugungi kun
  hour_limit: number;    // #11: chorakda ruxsat etilgan sababsiz qoldirilgan soat chegarasi (odatda 36)
  turniket_url: string;  // Turniket/relay manzili (http/https). Kirish/chiqishda shu manzilga signal yuboriladi. Bo'sh = o'chirilgan.
}

const DEFAULT_SETTINGS: FaceSettings = {
  late_after: "08:00", notify: true, notify_group: true, threshold: 0.48, min_stay: 20, default_end: "13:30",
  open_from: "06:00", close_after: "14:30", late_until: "10:00", quarter_start: "", quarter_end: "", hour_limit: 36, turniket_url: "",
};

// ── Davomat xabarlarini pauza qilish: maktab_id=0 → barcha maktablar (global, faqat admin)
void query(`CREATE TABLE IF NOT EXISTS face_msg_pause (
  maktab_id  INT PRIMARY KEY,
  paused     BOOLEAN NOT NULL DEFAULT FALSE,
  by_name    TEXT NOT NULL DEFAULT '',
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);`).catch(() => { /* migratsiya */ });

export async function isMsgPaused(mid: number | null | undefined): Promise<boolean> {
  const rows = await query<{ paused: boolean }>(
    "SELECT paused FROM face_msg_pause WHERE maktab_id IN (0, $1)", [mid ?? -1]).catch(() => [] as { paused: boolean }[]);
  return rows.some((r) => r.paused);
}

// Sozlamalar: DEFAULT → global(id=1) → maktab(smena=0) → maktab(smena).
// maktabId berilmasa — faqat global (orqaga mos: eski chaqiruvlar o'zgarmaydi).
async function getSettings(maktabId?: number | null, smena = 0): Promise<FaceSettings> {
  const base = await queryOne<{ data: Partial<FaceSettings> }>("SELECT data FROM face_settings WHERE id = 1").catch(() => null);
  let merged: FaceSettings = { ...DEFAULT_SETTINGS, ...(base?.data ?? {}) };
  if (maktabId != null) {
    const sch0 = await queryOne<{ data: Partial<FaceSettings> }>(
      "SELECT data FROM face_settings_school WHERE maktab_id = $1 AND smena = 0", [maktabId]).catch(() => null);
    if (sch0?.data) merged = { ...merged, ...sch0.data };
    if (smena && smena > 0) {
      const schS = await queryOne<{ data: Partial<FaceSettings> }>(
        "SELECT data FROM face_settings_school WHERE maktab_id = $1 AND smena = $2", [maktabId, smena]).catch(() => null);
      if (schS?.data) merged = { ...merged, ...schS.data };
    }
  }
  merged = { ...merged, paused: await isMsgPaused(maktabId ?? null) };
  return merged;
}

/** Sinfning smenasi (2 smenali maktab uchun) — 1 yoki 2, topilmasa/1 smenali bo'lsa 0. */
async function classSmena(className: string, maktabId: number | null): Promise<number> {
  if (maktabId == null || !className) return 0;
  const r = await queryOne<{ smena: number | null }>(
    "SELECT smena FROM classes WHERE name = $1 AND maktab_id = $2", [className, maktabId]).catch(() => null);
  return (r?.smena === 1 || r?.smena === 2) ? r.smena : 0;
}

// ─── Yordamchilar ───────────────────────────────────────────────────────────

type AuthUser = Record<string, unknown> & { role: string; login: string; class_name?: string | null; full_name?: string };

function authAs(req: Request, roles: string[]): AuthUser | null {
  const u = getAuthUser(req.headers.authorization) as AuthUser | null;
  if (!u || !roles.includes(String(u.role))) return null;
  return u;
}

function uzTime(): string {
  const { hour, min } = uzHourMin();
  return `${String(hour).padStart(2, "0")}:${String(min).padStart(2, "0")}`;
}

/**
 * Telegram xabarlari faqat o'quv kuni (Dushanba–Shanba) va faol oynada (06:00–14:30)
 * yuboriladi. Sinov paytida (kech/yakshanba) kamera ishlaydi, lekin hech qanday
 * xabar/post ketmaydi — guruhlar va ota-onalar bezovta bo'lmaydi.
 */
function messagingAllowed(s: FaceSettings): boolean {
  if (s.paused) return false;
  const day = uzDay(); // 0=Yakshanba ... 6=Shanba
  if (day === 0) return false; // Yakshanba — dam olish, xabar yo'q
  const hm = uzTime();
  return hm >= s.open_from && hm <= s.close_after;
}

/** O'quv yili oxiri (taxminiy, O'zbekiston): 1-sentabrdan keyin — kelgusi 31-may; aks holda shu yil 31-may. */
function schoolYearEnd(today: string): string {
  const [y, m] = today.split("-").map(Number) as [number, number];
  return m >= 9 ? `${y + 1}-05-31` : `${y}-05-31`;
}

function isDescriptor(d: unknown): d is number[] {
  return Array.isArray(d) && d.length === DESCRIPTOR_LEN && d.every((v) => typeof v === "number" && Number.isFinite(v));
}

function dist(a: number[], b: number[]): number {
  let s = 0;
  for (let i = 0; i < a.length; i++) {
    const d = a[i]! - b[i]!;
    s += d * d;
  }
  return Math.sqrt(s);
}

/** Sinf rahbari faqat o'z sinfini boshqaradi */
function canTouchClass(u: AuthUser, className: string): boolean {
  if (MANAGE.includes(u.role)) return true;
  return !!u.class_name && u.class_name === className;
}

// ── O'qituvchi/xodimlar Face ID uchun "Xodimlar" guruhi sifatida ko'rinadi ──
// (login baribir ID bilan; bu faqat eshikdagi davomat — keldi/ketdi uchun)
const STAFF_GROUP = "Xodimlar";

interface FacePerson { login: string; full_name: string; class_name: string; telegram_id: number | null; kind: "student" | "staff" }

/** Loginni avval o'quvchilardan (users), keyin xodimlardan (staff) qidiradi */
async function findPerson(login: string, mid: number | null = null): Promise<FacePerson | null> {
  const u = await queryOne<{ full_name: string; class_name: string; telegram_id: number | null }>(
    "SELECT full_name, class_name, telegram_id FROM users WHERE login = $1 AND ($2::int IS NULL OR maktab_id = $2)",
    [login, mid]
  );
  if (u) return { login, full_name: u.full_name, class_name: u.class_name, telegram_id: u.telegram_id, kind: "student" };
  const s = await queryOne<{ full_name: string; telegram_id: number | null }>(
    "SELECT full_name, telegram_id FROM staff WHERE login = $1 AND ($2::int IS NULL OR maktab_id = $2)",
    [login, mid]
  );
  if (s) return { login, full_name: s.full_name, class_name: STAFF_GROUP, telegram_id: s.telegram_id, kind: "staff" };
  return null;
}

// ═══════════════════════════════════════════════════════════════════════════
//  BOSHQARUV SAHIFASI
// ═══════════════════════════════════════════════════════════════════════════

// GET /api/faceid/overview — bugungi holat (sinflar kesimida)
router.get("/faceid/overview", async (req, res): Promise<void> => {
  const u = authAs(req, MANAGE);
  if (!u) { res.status(403).json({ error: "Ruxsat yo'q" }); return; }
  const mid = schoolOf(u);
  try {
    const today = uzDateStr();
    const [settings, classes, recent, totals] = await Promise.all([
      getSettings(mid),
      mid !== null
        ? query<{ class_name: string; total: number; enrolled: number; arrived: number; late: number; left: number; early: number }>(
            `SELECT u.class_name,
                    COUNT(*)::int AS total,
                    COUNT(fp.student_login)::int AS enrolled,
                    COUNT(fc.checked_at)::int AS arrived,
                    COUNT(fc.checked_at) FILTER (WHERE fc.status = 'late')::int AS late,
                    COUNT(fc.left_at)::int AS left,
                    COUNT(fc.left_at) FILTER (WHERE fc.left_early)::int AS early
               FROM users u
               LEFT JOIN face_profiles fp ON fp.student_login = u.login AND fp.consent
               LEFT JOIN face_checkins fc ON fc.student_login = u.login AND fc.date = $1::date
              WHERE u.class_name <> '' AND u.maktab_id = $2
              GROUP BY u.class_name`,
            [today, mid]
          )
        : query<{ class_name: string; total: number; enrolled: number; arrived: number; late: number; left: number; early: number }>(
            `SELECT u.class_name,
                    COUNT(*)::int AS total,
                    COUNT(fp.student_login)::int AS enrolled,
                    COUNT(fc.checked_at)::int AS arrived,
                    COUNT(fc.checked_at) FILTER (WHERE fc.status = 'late')::int AS late,
                    COUNT(fc.left_at)::int AS left,
                    COUNT(fc.left_at) FILTER (WHERE fc.left_early)::int AS early
               FROM users u
               LEFT JOIN face_profiles fp ON fp.student_login = u.login AND fp.consent
               LEFT JOIN face_checkins fc ON fc.student_login = u.login AND fc.date = $1::date
              WHERE u.class_name <> ''
              GROUP BY u.class_name`,
            [today]
          ),
      mid !== null
        ? query<{ student_name: string; class_name: string; kind: string; status: string; time: string }>(
            `SELECT student_name, class_name, kind, status, to_char(ts AT TIME ZONE 'Asia/Tashkent', 'HH24:MI') AS time
               FROM (
                 SELECT student_name, class_name, 'in' AS kind, status, checked_at AS ts
                   FROM face_checkins WHERE date = $1::date AND checked_at IS NOT NULL AND maktab_id = $2
                 UNION ALL
                 SELECT student_name, class_name, 'out' AS kind,
                        CASE WHEN excused THEN 'excused' WHEN left_early THEN 'early' ELSE 'normal' END, left_at
                   FROM face_checkins WHERE date = $1::date AND left_at IS NOT NULL AND maktab_id = $2
               ) e
              ORDER BY ts DESC LIMIT 25`,
            [today, mid]
          )
        : query<{ student_name: string; class_name: string; kind: string; status: string; time: string }>(
            `SELECT student_name, class_name, kind, status, to_char(ts AT TIME ZONE 'Asia/Tashkent', 'HH24:MI') AS time
               FROM (
                 SELECT student_name, class_name, 'in' AS kind, status, checked_at AS ts
                   FROM face_checkins WHERE date = $1::date AND checked_at IS NOT NULL
                 UNION ALL
                 SELECT student_name, class_name, 'out' AS kind,
                        CASE WHEN excused THEN 'excused' WHEN left_early THEN 'early' ELSE 'normal' END, left_at
                   FROM face_checkins WHERE date = $1::date AND left_at IS NOT NULL
               ) e
              ORDER BY ts DESC LIMIT 25`,
            [today]
          ),
      mid !== null
        ? queryOne<{ students: number; enrolled: number }>(
            `SELECT (SELECT COUNT(*) FROM users WHERE maktab_id = $1)::int AS students,
                    (SELECT COUNT(*) FROM face_profiles WHERE consent AND maktab_id = $1)::int AS enrolled`,
            [mid]
          )
        : queryOne<{ students: number; enrolled: number }>(
            `SELECT (SELECT COUNT(*) FROM users)::int AS students,
                    (SELECT COUNT(*) FROM face_profiles WHERE consent)::int AS enrolled`
          ),
    ]);
    classes.sort((x, y) => x.class_name.localeCompare(y.class_name, "uz", { numeric: true }));
    // Xodimlar (o'qituvchilar) — eshik davomati bo'yicha alohida qator
    const staffAgg = mid !== null
      ? await queryOne<{ total: number; enrolled: number; arrived: number; late: number; left: number; early: number }>(
          `SELECT COUNT(*)::int AS total,
                  COUNT(fp.student_login) FILTER (WHERE fp.consent)::int AS enrolled,
                  COUNT(fc.checked_at)::int AS arrived,
                  COUNT(fc.checked_at) FILTER (WHERE fc.status = 'late')::int AS late,
                  COUNT(fc.left_at)::int AS left,
                  COUNT(fc.left_at) FILTER (WHERE fc.left_early)::int AS early
             FROM staff st
             LEFT JOIN face_profiles fp ON fp.student_login = st.login AND fp.consent
             LEFT JOIN face_checkins fc ON fc.student_login = st.login AND fc.date = $1::date
            WHERE st.maktab_id = $2`,
          [today, mid]
        ).catch(() => null)
      : await queryOne<{ total: number; enrolled: number; arrived: number; late: number; left: number; early: number }>(
          `SELECT COUNT(*)::int AS total,
                  COUNT(fp.student_login) FILTER (WHERE fp.consent)::int AS enrolled,
                  COUNT(fc.checked_at)::int AS arrived,
                  COUNT(fc.checked_at) FILTER (WHERE fc.status = 'late')::int AS late,
                  COUNT(fc.left_at)::int AS left,
                  COUNT(fc.left_at) FILTER (WHERE fc.left_early)::int AS early
             FROM staff st
             LEFT JOIN face_profiles fp ON fp.student_login = st.login AND fp.consent
             LEFT JOIN face_checkins fc ON fc.student_login = st.login AND fc.date = $1::date`,
          [today]
        ).catch(() => null);
    if (staffAgg && staffAgg.total > 0) classes.push({ class_name: STAFF_GROUP, ...staffAgg });
    const sum = (k: "arrived" | "late" | "left" | "early") =>
      classes.filter((c) => c.class_name !== STAFF_GROUP).reduce((acc, c) => acc + c[k], 0);
    res.json({
      date: today,
      time: uzTime(),
      settings,
      students: totals?.students ?? 0,
      enrolled: totals?.enrolled ?? 0,
      arrived: sum("arrived"),
      late: sum("late"),
      left: sum("left"),
      early: sum("early"),
      classes,
      recent,
    });
  } catch (err) {
    logger.error({ err }, "faceid/overview");
    res.status(500).json({ error: (err as Error).message });
  }
});

// GET/POST /api/faceid/settings  (?smena=1|2 — 2 smenali maktabda har smenaga alohida)
router.get("/faceid/settings", async (req, res): Promise<void> => {
  const u = authAs(req, MANAGE);
  if (!u) { res.status(403).json({ error: "Ruxsat yo'q" }); return; }
  const mid = schoolOf(u);
  const smena = Number(req.query.smena) === 1 || Number(req.query.smena) === 2 ? Number(req.query.smena) : 0;
  res.json(await getSettings(mid, smena));
});

router.post("/faceid/settings", async (req, res): Promise<void> => {
  const u = authAs(req, MANAGE);
  if (!u) { res.status(403).json({ error: "Ruxsat yo'q" }); return; }
  const mid = schoolOf(u);
  const b = req.body as Partial<FaceSettings> & { smena?: number };
  const smena = Number(b.smena) === 1 || Number(b.smena) === 2 ? Number(b.smena) : 0;
  const cur = await getSettings(mid, smena);
  const next: FaceSettings = {
    late_after: typeof b.late_after === "string" && /^([01]\d|2[0-3]):[0-5]\d$/.test(b.late_after) ? b.late_after : cur.late_after,
    notify: typeof b.notify === "boolean" ? b.notify : cur.notify,
    notify_group: typeof b.notify_group === "boolean" ? b.notify_group : cur.notify_group,
    threshold: typeof b.threshold === "number" && b.threshold >= 0.3 && b.threshold <= 0.65 ? b.threshold : cur.threshold,
    min_stay: typeof b.min_stay === "number" && b.min_stay >= 1 && b.min_stay <= 480 ? Math.round(b.min_stay) : cur.min_stay,
    default_end: typeof b.default_end === "string" && /^([01]\d|2[0-3]):[0-5]\d$/.test(b.default_end) ? b.default_end : cur.default_end,
    open_from: typeof b.open_from === "string" && /^([01]\d|2[0-3]):[0-5]\d$/.test(b.open_from) ? b.open_from : cur.open_from,
    close_after: typeof b.close_after === "string" && /^([01]\d|2[0-3]):[0-5]\d$/.test(b.close_after) ? b.close_after : cur.close_after,
    late_until: typeof b.late_until === "string" && /^([01]\d|2[0-3]):[0-5]\d$/.test(b.late_until) ? b.late_until : cur.late_until,
    quarter_start: typeof b.quarter_start === "string" && (/^\d{4}-\d{2}-\d{2}$/.test(b.quarter_start) || b.quarter_start === "") ? b.quarter_start : cur.quarter_start,
    quarter_end: typeof b.quarter_end === "string" && (/^\d{4}-\d{2}-\d{2}$/.test(b.quarter_end) || b.quarter_end === "") ? b.quarter_end : cur.quarter_end,
    hour_limit: typeof b.hour_limit === "number" && b.hour_limit >= 1 && b.hour_limit <= 500 ? Math.round(b.hour_limit) : cur.hour_limit,
    turniket_url: typeof b.turniket_url === "string"
      ? (b.turniket_url.trim() === "" ? "" : (/^https?:\/\/[^\s]{3,250}$/.test(b.turniket_url.trim()) ? b.turniket_url.trim() : cur.turniket_url))
      : cur.turniket_url,
  };
  if (mid == null) {
    // Super-admin — global standart (barcha maktablar uchun asos)
    await query(
      `INSERT INTO face_settings (id, data, updated_at) VALUES (1, $1, NOW())
       ON CONFLICT (id) DO UPDATE SET data = EXCLUDED.data, updated_at = NOW()`,
      [JSON.stringify(next)]
    );
  } else {
    // Maktab rahbariyati — o'z maktabi (va smenasi) uchun
    await query(
      `INSERT INTO face_settings_school (maktab_id, smena, data, updated_at) VALUES ($1, $2, $3, NOW())
       ON CONFLICT (maktab_id, smena) DO UPDATE SET data = EXCLUDED.data, updated_at = NOW()`,
      [mid, smena, JSON.stringify(next)]
    );
  }
  res.json(next);
});

/** Hisobot uchun maktab. Admin maktab tanlamagan bo'lsa — 400 qaytaradi va null beradi. */
function chosenSchool(u: AuthUser, res: Response): number | null {
  const mid = schoolOf(u);
  if (mid === null) res.status(400).json({ error: "Avval maktabni tanlang" });
  return mid;
}
/** Guruhlarga xabar yuborishdan oldin: maktab tanlanganmi va xabarlar pauzada emasmi */
async function schoolForMessages(u: AuthUser, res: Response): Promise<number | null> {
  const mid = chosenSchool(u, res);
  if (mid === null) return null;
  if (await isMsgPaused(mid)) {
    res.status(409).json({ error: "Davomat xabarlari pauzada. Avval pauzani o'chiring" });
    return null;
  }
  return mid;
}

// ── Davomat xabarlari pauzasi: holatini olish va o'zgartirish
router.get("/faceid/msg-pause", async (req, res): Promise<void> => {
  const au = authAs(req, MANAGE);
  if (!au) { res.status(403).json({ error: "Ruxsat yo'q" }); return; }
  const a = au as Record<string, unknown>;
  const mid = schoolOf(au);
  const g = await queryOne<{ paused: boolean }>("SELECT paused FROM face_msg_pause WHERE maktab_id = 0", []).catch(() => null);
  const sc = mid === null ? null : await queryOne<{ paused: boolean }>("SELECT paused FROM face_msg_pause WHERE maktab_id = $1", [mid]).catch(() => null);
  res.json({ global: !!g?.paused, school: !!sc?.paused, can_global: a["role"] === "admin", has_school: mid !== null });
});

router.post("/faceid/msg-pause", async (req, res): Promise<void> => {
  const au = authAs(req, MANAGE);
  if (!au) { res.status(403).json({ error: "Ruxsat yo'q" }); return; }
  const a = au as Record<string, unknown>;
  const { scope, paused } = req.body as { scope?: string; paused?: boolean };
  if (typeof paused !== "boolean") { res.status(400).json({ error: "paused (true/false) kerak" }); return; }
  const by = String(a["full_name"] ?? a["login"] ?? "");
  try {
    if (scope === "global") {
      if (a["role"] !== "admin") { res.status(403).json({ error: "Umumiy pauzani faqat admin qila oladi" }); return; }
      await query(
        `INSERT INTO face_msg_pause (maktab_id, paused, by_name, updated_at) VALUES (0, $1, $2, NOW())
         ON CONFLICT (maktab_id) DO UPDATE SET paused = EXCLUDED.paused, by_name = EXCLUDED.by_name, updated_at = NOW()`,
        [paused, by]);
    } else if (scope === "school") {
      const mid = schoolOf(au);
      if (mid === null) { res.status(400).json({ error: "Maktab tanlanmagan. Admin: avval maktabni 'ko'rish' rejimiga o'tkazing" }); return; }
      await query(
        `INSERT INTO face_msg_pause (maktab_id, paused, by_name, updated_at) VALUES ($1, $2, $3, NOW())
         ON CONFLICT (maktab_id) DO UPDATE SET paused = EXCLUDED.paused, by_name = EXCLUDED.by_name, updated_at = NOW()`,
        [mid, paused, by]);
    } else {
      res.status(400).json({ error: "scope: 'global' yoki 'school' bo'lsin" }); return;
    }
    res.json({ ok: true, paused });
  } catch (err) {
    res.status(500).json({ error: (err as Error).message });
  }
});

// POST /api/faceid/notify-absent — kelmaganlar ro'yxatini sinf rahbarlariga (Telegram)
router.post("/faceid/notify-absent", async (req, res): Promise<void> => {
  const u = authAs(req, MANAGE);
  if (!u) { res.status(403).json({ error: "Ruxsat yo'q" }); return; }
  const mid = await schoolForMessages(u, res);
  if (mid === null) return;
  try {
    const today = uzDateStr();
    const rows = mid !== null
      ? await query<{ class_name: string; full_name: string }>(
          `SELECT u.class_name, u.full_name FROM users u
            WHERE u.class_name <> '' AND u.maktab_id = $2
              AND NOT EXISTS (SELECT 1 FROM face_checkins fc
                               WHERE fc.student_login = u.login AND fc.date = $1::date AND fc.checked_at IS NOT NULL)
            ORDER BY u.class_name, u.full_name`,
          [today, mid]
        )
      : await query<{ class_name: string; full_name: string }>(
          `SELECT u.class_name, u.full_name FROM users u
            WHERE u.class_name <> ''
              AND NOT EXISTS (SELECT 1 FROM face_checkins fc
                               WHERE fc.student_login = u.login AND fc.date = $1::date AND fc.checked_at IS NOT NULL)
            ORDER BY u.class_name, u.full_name`,
          [today]
        );
    const byClass = new Map<string, string[]>();
    for (const r of rows) byClass.set(r.class_name, [...(byClass.get(r.class_name) ?? []), r.full_name]);

    let sent = 0;
    for (const [className, names] of byClass) {
      const heads = mid !== null
        ? await query<{ telegram_id: number }>(
            `SELECT s.telegram_id FROM staff s JOIN classes c ON c.id = s.class_id
              WHERE c.name = $1 AND s.telegram_id IS NOT NULL AND c.maktab_id = $2`,
            [className, mid]
          )
        : await query<{ telegram_id: number }>(
            `SELECT s.telegram_id FROM staff s JOIN classes c ON c.id = s.class_id
              WHERE c.name = $1 AND s.telegram_id IS NOT NULL`,
            [className]
          );
      if (heads.length === 0) continue;
      const text =
        `🚪 <b>${esc(className)} — Face ID orqali kelmaganlar</b> (${today.split("-").reverse().join(".")}, ${uzTime()})\n\n` +
        names.slice(0, 60).map((n, i) => `${i + 1}. ${esc(n)}`).join("\n") +
        `\n\n<i>Face ID'da ro'yxatdan o'tmaganlar ham shu ro'yxatda bo'lishi mumkin.</i>`;
      for (const h of heads) if (await sendToChat(h.telegram_id, text)) sent++;
    }

    // Direktorga va adminga umumiy xulosa (Face ID direktorga ham "ulangan")
    const summary =
      `🚪 <b>Face ID — bugungi umumiy holat</b> (${today.split("-").reverse().join(".")}, ${uzTime()})\n\n` +
      `Hali kelmaganlar: <b>${rows.length}</b> ta (${byClass.size} sinf)\n` +
      `Sinf rahbarlariga xabar yuborildi: ${sent} ta`;
    const dirs = mid !== null
      ? await query<{ telegram_id: number }>(
          "SELECT telegram_id FROM staff WHERE role = 'director' AND telegram_id IS NOT NULL AND maktab_id = $1",
          [mid]
        ).catch(() => [] as { telegram_id: number }[])
      : await query<{ telegram_id: number }>(
          "SELECT telegram_id FROM staff WHERE role = 'director' AND telegram_id IS NOT NULL"
        ).catch(() => [] as { telegram_id: number }[]);
    for (const dd of dirs) await sendToChat(dd.telegram_id, summary);
    const adminId = Number(process.env["ADMIN_ID"] ?? 0);
    if (isRealTelegramId(adminId)) await sendToChat(adminId, summary);

    res.json({ ok: true, classes: byClass.size, sent });
  } catch (err) {
    logger.error({ err }, "faceid/notify-absent");
    res.status(500).json({ error: (err as Error).message });
  }
});

// ═══════════════════════════════════════════════════════════════════════════
//  RO'YXATGA OLISH
// ═══════════════════════════════════════════════════════════════════════════

// GET /api/faceid/students?class_name=7-B
router.get("/faceid/students", async (req, res): Promise<void> => {
  const u = authAs(req, ENROLL);
  if (!u) { res.status(403).json({ error: "Ruxsat yo'q" }); return; }
  const className = String(req.query["class_name"] ?? "");
  if (!className) { res.status(400).json({ error: "class_name kerak" }); return; }
  if (!canTouchClass(u, className)) { res.status(403).json({ error: "Bu sinf sizga biriktirilmagan" }); return; }
  const mid = schoolOf(u);
  // Xodimlar (o'qituvchilar) guruhi — faqat rahbariyat
  if (className === STAFF_GROUP) {
    const staffRows = mid !== null
      ? await query<{ login: string; full_name: string; enrolled: boolean; samples: number; updated_at: string | null }>(
          `SELECT s.login, s.full_name,
                  (fp.student_login IS NOT NULL AND fp.consent) AS enrolled,
                  COALESCE(jsonb_array_length(fp.descriptors), 0)::int AS samples,
                  fp.updated_at::text AS updated_at
             FROM staff s LEFT JOIN face_profiles fp ON fp.student_login = s.login
            WHERE s.maktab_id = $1
            ORDER BY s.full_name`,
          [mid]
        )
      : await query<{ login: string; full_name: string; enrolled: boolean; samples: number; updated_at: string | null }>(
          `SELECT s.login, s.full_name,
                  (fp.student_login IS NOT NULL AND fp.consent) AS enrolled,
                  COALESCE(jsonb_array_length(fp.descriptors), 0)::int AS samples,
                  fp.updated_at::text AS updated_at
             FROM staff s LEFT JOIN face_profiles fp ON fp.student_login = s.login
            ORDER BY s.full_name`
        );
    res.json(staffRows);
    return;
  }
  const rows = mid !== null
    ? await query<{ login: string; full_name: string; enrolled: boolean; samples: number; updated_at: string | null }>(
        `SELECT u.login, u.full_name,
                (fp.student_login IS NOT NULL AND fp.consent) AS enrolled,
                COALESCE(jsonb_array_length(fp.descriptors), 0)::int AS samples,
                fp.updated_at::text AS updated_at
           FROM users u LEFT JOIN face_profiles fp ON fp.student_login = u.login
          WHERE u.class_name = $1 AND u.maktab_id = $2 ORDER BY u.full_name`,
        [className, mid]
      )
    : await query<{ login: string; full_name: string; enrolled: boolean; samples: number; updated_at: string | null }>(
        `SELECT u.login, u.full_name,
                (fp.student_login IS NOT NULL AND fp.consent) AS enrolled,
                COALESCE(jsonb_array_length(fp.descriptors), 0)::int AS samples,
                fp.updated_at::text AS updated_at
           FROM users u LEFT JOIN face_profiles fp ON fp.student_login = u.login
          WHERE u.class_name = $1 ORDER BY u.full_name`,
        [className]
      );
  res.json(rows);
});

// GET /api/faceid/classes — ro'yxatga olish va qo'lda tuzatish uchun sinflar.
// Manba: classes jadvali (o'quvchisi yo'q sinf ham chiqadi), har maktab doirasida.
// Bir xil nomli sinflar (turli maktablarda) bitta chipga birlashtiriladi, sonlari qo'shiladi.
router.get("/faceid/classes", async (req, res): Promise<void> => {
  const u = authAs(req, ENROLL);
  if (!u) { res.status(403).json({ error: "Ruxsat yo'q" }); return; }
  const mid = schoolOf(u);
  const rows = await query<{ class_name: string; total: number; enrolled: number }>(
    `SELECT c.name AS class_name,
            COUNT(u.login)::int AS total,
            COUNT(fp.student_login) FILTER (WHERE fp.consent)::int AS enrolled
       FROM classes c
       LEFT JOIN users u ON u.class_name = c.name AND u.maktab_id = c.maktab_id
       LEFT JOIN face_profiles fp ON fp.student_login = u.login
      WHERE c.name <> ''${mid !== null ? " AND c.maktab_id = $1" : ""}
      GROUP BY c.id, c.name`,
    mid !== null ? [mid] : []
  );

  // Bir xil nom (turli maktab) — bitta chip, sonlari qo'shiladi
  const byName = new Map<string, { class_name: string; total: number; enrolled: number }>();
  for (const r of rows) {
    if (!canTouchClass(u, r.class_name)) continue;
    const prev = byName.get(r.class_name);
    if (prev) { prev.total += r.total; prev.enrolled += r.enrolled; }
    else byName.set(r.class_name, { class_name: r.class_name, total: r.total, enrolled: r.enrolled });
  }
  const list = [...byName.values()].sort((a, b) => a.class_name.localeCompare(b.class_name, "uz", { numeric: true }));

  // Xodimlar (o'qituvchilar) guruhini oxiriga qo'shamiz — faqat rahbariyat uchun
  if (MANAGE.includes(u.role)) {
    const s = mid !== null
      ? await queryOne<{ total: number; enrolled: number }>(
          `SELECT COUNT(*)::int AS total,
                  COUNT(fp.student_login) FILTER (WHERE fp.consent)::int AS enrolled
             FROM staff st LEFT JOIN face_profiles fp ON fp.student_login = st.login
            WHERE st.maktab_id = $1`,
          [mid]
        )
      : await queryOne<{ total: number; enrolled: number }>(
          `SELECT COUNT(*)::int AS total,
                  COUNT(fp.student_login) FILTER (WHERE fp.consent)::int AS enrolled
             FROM staff st LEFT JOIN face_profiles fp ON fp.student_login = st.login`
        );
    if (s && s.total > 0) list.push({ class_name: STAFF_GROUP, total: s.total, enrolled: s.enrolled });
  }
  res.json(list);
});

// ── Boshqa o'quvchiga o'xshashlik (ro'yxatga olish va jonli tekshiruv uchun) ──
type SimilarHit = { name: string; class_name: string; distance: number };
async function findSimilar(login: string, mid: number | null, ds: number[][]): Promise<SimilarHit | null> {
  // Faqat to'g'ri va biroz burilgan (birinchi 3 ta) namunalar solishtiriladi — yon namunalar
  // har xil odamlarda ham bir-biriga yaqinroq bo'ladi va keraksiz ogohlantirish beradi.
  const front = ds.slice(0, 3);
  type Other = { student_login: string; descriptors: number[][]; full_name: string; class_name: string };
  const others = mid !== null
    ? await query<Other>(
        `SELECT fp.student_login, fp.descriptors, u.full_name, u.class_name
           FROM face_profiles fp JOIN users u ON u.login = fp.student_login
          WHERE fp.student_login <> $1 AND fp.consent AND fp.maktab_id = $2`,
        [login, mid]
      )
    : await query<Other>(
        `SELECT fp.student_login, fp.descriptors, u.full_name, u.class_name
           FROM face_profiles fp JOIN users u ON u.login = fp.student_login
          WHERE fp.student_login <> $1 AND fp.consent`,
        [login]
      );
  let best: { name: string; class_name: string; d: number } | null = null;
  for (const o of others) {
    for (const od of (o.descriptors ?? []).slice(0, 3)) {
      if (!isDescriptor(od)) continue;
      for (const d of front) {
        const v = dist(d, od);
        if (!best || v < best.d) best = { name: o.full_name, class_name: o.class_name, d: v };
      }
    }
  }
  if (best && best.d < 0.4) {
    return { name: best.name, class_name: best.class_name, distance: Number(best.d.toFixed(3)) };
  }
  return null;
}

// POST /api/faceid/match-check { student_login, descriptors } — ro'yxatga olish paytida jonli o'xshashlik
router.post("/faceid/match-check", async (req, res): Promise<void> => {
  const u = authAs(req, ENROLL);
  if (!u) { res.status(403).json({ error: "Ruxsat yo'q" }); return; }
  const { student_login, descriptors } = req.body as { student_login?: string; descriptors?: unknown };
  if (!student_login) { res.status(400).json({ error: "student_login kerak" }); return; }
  if (!Array.isArray(descriptors) || descriptors.length < 1 || descriptors.length > 8 || !descriptors.every(isDescriptor)) {
    res.status(400).json({ error: "Yuz namunalari noto'g'ri" }); return;
  }
  try {
    const similar = await findSimilar(student_login, schoolOf(u), descriptors as number[][]);
    res.json({ similar });
  } catch (err) {
    res.status(500).json({ error: (err as Error).message });
  }
});

// POST /api/faceid/enroll { student_login, descriptors: number[][], consent: true, force?: boolean }
router.post("/faceid/enroll", async (req, res): Promise<void> => {
  const u = authAs(req, ENROLL);
  if (!u) { res.status(403).json({ error: "Ruxsat yo'q" }); return; }
  const { student_login, descriptors, consent, force } = req.body as {
    student_login?: string; descriptors?: unknown; consent?: boolean; force?: boolean;
  };
  if (!student_login) { res.status(400).json({ error: "student_login kerak" }); return; }
  if (consent !== true) {
    res.status(400).json({ error: "Ota-ona roziligi belgilanmagan — yuz ma'lumoti saqlanmaydi" });
    return;
  }
  if (!Array.isArray(descriptors) || descriptors.length < 1 || descriptors.length > 8 || !descriptors.every(isDescriptor)) {
    res.status(400).json({ error: "Yuz namunalari noto'g'ri (1–8 ta, har biri 128 son)" });
    return;
  }
  const mid = schoolOf(u);
  const student = await findPerson(student_login, mid);
  if (!student) { res.status(404).json({ error: "Foydalanuvchi topilmadi" }); return; }
  if (!canTouchClass(u, student.class_name)) { res.status(403).json({ error: "Bu sizga biriktirilmagan" }); return; }

  // Namunalarning o'zi bir-biriga mosmi (kadrda boshqa odam bo'lib qolmaganmi).
  // Namunalar turli burchakdan (to'g'ri → yon) olinadi, shuning uchun "zanjir" tekshiruvi:
  // har bir yangi namuna oldingilaridan biriga yaqin, va to'g'ri qarangan namunadan juda uzoq emas.
  const ds = descriptors as number[][];
  for (let i = 1; i < ds.length; i++) {
    let near = Infinity;
    for (let j = 0; j < i; j++) near = Math.min(near, dist(ds[j]!, ds[i]!));
    if (near > 0.65 || dist(ds[0]!, ds[i]!) > 0.9) {
      res.status(422).json({ error: "Namunalar bir-biriga o'xshamadi — kadrda faqat bitta o'quvchi bo'lsin va qayta urinib ko'ring" });
      return;
    }
  }

  if (!force) {
    const sim = await findSimilar(student_login, mid, ds);
    if (sim) { res.status(409).json({ error: "similar", similar: sim }); return; }
  }

  const rounded = ds.map((d) => d.map((v) => Math.round(v * 1e5) / 1e5));
  await query(
    `INSERT INTO face_profiles (student_login, descriptors, consent, consent_by, enrolled_by, updated_at, maktab_id)
     VALUES ($1, $2, TRUE, $3, $3, NOW(), $4)
     ON CONFLICT (student_login) DO UPDATE SET
       descriptors = EXCLUDED.descriptors, consent = TRUE, consent_by = EXCLUDED.consent_by,
       enrolled_by = EXCLUDED.enrolled_by, updated_at = NOW()`,
    [student_login, JSON.stringify(rounded), String(u.login), mid ?? 3]
  );
  res.json({ ok: true, name: student.full_name, samples: rounded.length });
});

// DELETE /api/faceid/enroll/:login — yuz ma'lumotini butunlay o'chirish
router.delete("/faceid/enroll/:login", async (req, res): Promise<void> => {
  const u = authAs(req, ENROLL);
  if (!u) { res.status(403).json({ error: "Ruxsat yo'q" }); return; }
  const login = String(req.params["login"] ?? "");
  const person = await findPerson(login, schoolOf(u));
  if (!person) { res.status(404).json({ error: "Foydalanuvchi topilmadi" }); return; }
  if (!canTouchClass(u, person.class_name)) { res.status(403).json({ error: "Bu sizga biriktirilmagan" }); return; }
  await query("DELETE FROM face_profiles WHERE student_login = $1", [login]);
  res.json({ ok: true });
});

// POST /api/faceid/reset — HAMMA yuz ma'lumotlarini o'chirish (faqat admin)
// Eski (3 namunali) ro'yxatdan o'tganlarni tozalash uchun — keyin yangi 7 burchak bilan qayta olinadi.
router.post("/faceid/reset", async (req, res): Promise<void> => {
  const au = authAs(req, ["admin"]);
  if (!au) { res.status(403).json({ error: "Faqat admin" }); return; }
  const rows = await query<{ student_login: string }>(
    "DELETE FROM face_profiles WHERE ($1::int IS NULL OR maktab_id = $1) RETURNING student_login",
    [schoolOf(au)]
  );
  logger.info({ deleted: rows.length }, "Face ID: hamma yuz ma'lumoti o'chirildi");
  res.json({ ok: true, deleted: rows.length });
});

// ═══════════════════════════════════════════════════════════════════════════
//  KIOSK (eshikdagi telefon)
// ═══════════════════════════════════════════════════════════════════════════

// GET /api/faceid/descriptors — kiosk uchun hamma yuz izlari (faqat rozilik bilan) + bugungi holat
router.get("/faceid/descriptors", async (req, res): Promise<void> => {
  const au = authAs(req, MANAGE);
  if (!au) { res.status(403).json({ error: "Ruxsat yo'q" }); return; }
  const mid = schoolOf(au);
  const today = uzDateStr();
  const rows = mid !== null
    ? await query<{
        login: string; name: string; class_name: string; d: number[][];
        arrived: string | null; arrived_ms: number | null; left: string | null;
      }>(
        `SELECT fp.student_login AS login,
                COALESCE(u.full_name, s.full_name) AS name,
                COALESCE(NULLIF(u.class_name, ''), '${STAFF_GROUP}') AS class_name,
                fp.descriptors AS d,
                to_char(fc.checked_at AT TIME ZONE 'Asia/Tashkent', 'HH24:MI') AS arrived,
                (EXTRACT(EPOCH FROM fc.checked_at) * 1000)::float8 AS arrived_ms,
                to_char(fc.left_at AT TIME ZONE 'Asia/Tashkent', 'HH24:MI') AS left
           FROM face_profiles fp
           LEFT JOIN users u ON u.login = fp.student_login
           LEFT JOIN staff s ON s.login = fp.student_login
           LEFT JOIN face_checkins fc ON fc.student_login = fp.student_login AND fc.date = $1::date
          WHERE fp.consent AND (u.login IS NOT NULL OR s.login IS NOT NULL) AND fp.maktab_id = $2`,
        [today, mid]
      )
    : await query<{
        login: string; name: string; class_name: string; d: number[][];
        arrived: string | null; arrived_ms: number | null; left: string | null;
      }>(
        `SELECT fp.student_login AS login,
                COALESCE(u.full_name, s.full_name) AS name,
                COALESCE(NULLIF(u.class_name, ''), '${STAFF_GROUP}') AS class_name,
                fp.descriptors AS d,
                to_char(fc.checked_at AT TIME ZONE 'Asia/Tashkent', 'HH24:MI') AS arrived,
                (EXTRACT(EPOCH FROM fc.checked_at) * 1000)::float8 AS arrived_ms,
                to_char(fc.left_at AT TIME ZONE 'Asia/Tashkent', 'HH24:MI') AS left
           FROM face_profiles fp
           LEFT JOIN users u ON u.login = fp.student_login
           LEFT JOIN staff s ON s.login = fp.student_login
           LEFT JOIN face_checkins fc ON fc.student_login = fp.student_login AND fc.date = $1::date
          WHERE fp.consent AND (u.login IS NOT NULL OR s.login IS NOT NULL)`,
        [today]
      );
  const [settings, starts, out_from] = await Promise.all([getSettings(mid), classStarts(mid), outTimes(mid)]);
  // Sekin internetda hajmni kamaytiramiz: yuz izlari 4 xonagacha (tanish sifatiga ta'siri ~0),
  // javob esa gzip bilan siqiladi (brauzer o'zi ochadi).
  // light=1 — faqat holat (kelgan/ketgan vaqt), yuz izisiz: tez-tez yangilash uchun arzon
  const light = req.query["light"] === "1";
  const people = rows.map((r) => ({
    ...r,
    d: light ? [] : (r.d ?? []).map((v) => (Array.isArray(v) ? v.map((x) => Math.round(Number(x) * 1e4) / 1e4) : v)),
  }));
  const body = Buffer.from(JSON.stringify({ date: today, now: Date.now(), settings, starts, out_from, people }));
  const gz = zlib.gzipSync(body, { level: 6 });
  res.setHeader("Cache-Control", "no-store");
  res.setHeader("Content-Type", "application/json; charset=utf-8");
  res.setHeader("Content-Encoding", "gzip");
  res.setHeader("Content-Length", String(gz.length));
  res.end(gz);
});

/** Bugun har bir sinfning birinchi darsi boshlanish vaqti — kechikish shundan hisoblanadi (2 smena uchun ham) */
async function classStarts(mid: number | null): Promise<Record<string, string>> {
  const day = uzDay();
  if (day === 0) return {};
  const PERIOD_TIMES = await periodTimesFor(mid);
  const rows = await query<{ class_name: string; p: number }>(
    `SELECT c.name AS class_name, MIN(t.period)::int AS p FROM timetable t JOIN classes c ON c.id = t.class_id
      WHERE t.day_of_week = $1 AND ($2::int IS NULL OR c.maktab_id = $2) GROUP BY c.name`,
    [day, mid]
  ).catch(() => [] as { class_name: string; p: number }[]);
  const out: Record<string, string> = {};
  for (const r of rows) {
    const start = PERIOD_TIMES[r.p]?.split("–")[0];
    if (start) out[r.class_name] = start;
  }
  return out;
}

/** Sinfning bugungi oxirgi darsi tugash vaqti (dars jadvalidan), masalan "13:30".
 *  Jadval bo'lmasa — standart (default_end, odatda "13:30"). */
// Sabab matnini bir xil ko'rinishga keltiradi: "kasl", "KASAL", " kasal " -> "Kasal".
// Ma'lum sinonimlar birlashtiriladi, qolganlari faqat bosh harf va bo'shliq bo'yicha tozalanadi.
const REASON_SYNONYMS: Record<string, string> = {
  kasal: "Kasal", kasl: "Kasal", kasallik: "Kasal", xasta: "Kasal", "kasal bo'lib": "Kasal",
  sababli: "Sababli", "oilaviy": "Oilaviy sabab",
};
export function normalizeReason(raw: string | null | undefined): string {
  const cleaned = String(raw ?? "").replace(/\s+/g, " ").trim();
  if (!cleaned) return "";
  const key = cleaned.toLowerCase().replace(/[`‘’]/g, "'");
  if (REASON_SYNONYMS[key]) return REASON_SYNONYMS[key]!;
  return cleaned.charAt(0).toUpperCase() + cleaned.slice(1).toLowerCase();
}

async function lessonsEnd(className: string, fallback: string, mid: number | null): Promise<string | null> {
  const day = uzDay();
  if (day === 0) return fallback; // yakshanba — jadval yo'q, standart
  const PERIOD_TIMES = await periodTimesFor(mid);
  const r = await queryOne<{ p: number | null }>(
    `SELECT MAX(t.period)::int AS p FROM timetable t JOIN classes c ON c.id = t.class_id
      WHERE c.name = $1 AND t.day_of_week = $2 AND ($3::int IS NULL OR c.maktab_id = $3)`,
    [className, day, mid]
  ).catch(() => null);
  const range = r?.p ? PERIOD_TIMES[r.p] : undefined;
  const end = range ? range.split("–")[1] : undefined;
  return end ?? fallback; // jadval topilmasa — standart vaqt
}

type ScanMode = "auto" | "in" | "out";
type ScanResult = {
  event: "in" | "out" | "already_in" | "already_out" | "closed";
  name: string;
  class_name: string;
  time: string;
  status?: string; // in: present | late
  early?: boolean; // out: dars tugashidan oldin
  arrived?: string | null;
  lessons_end?: string | null;
  reason?: "before" | "after"; // closed: hali boshlanmagan | kun tugagan
};

/**
 * Bitta o'quvchining kir/chiqishini O'Z SINF GURUHIGA darhol, alohida xabar qilib
 * yuboradi (vaqti bilan). Faqat o'quvchilar uchun — xodimlar (kind="staff") o'tkazib
 * yuboriladi. Sinf guruhi ulanmagan bo'lsa — jim o'tadi. Fire-and-forget (javobni
 * kutmaydi), shuning uchun kiosk tez ishlayveradi.
 */
async function postClassGroup(
  st: FacePerson,
  mid: number | null,
  kind: "in" | "out",
  time: string,
  flags: { late?: boolean; early?: boolean; excused?: boolean; manualBy?: string } = {}
): Promise<void> {
  if (st.kind !== "student" || !st.class_name) return;
  const cls = mid !== null
    ? await queryOne<{ id: string }>("SELECT id FROM classes WHERE name = $1 AND maktab_id = $2", [st.class_name, mid])
    : await queryOne<{ id: string }>("SELECT id FROM classes WHERE name = $1", [st.class_name]);
  if (!cls) return;
  const chats = await getClassChats(cls.id);
  if (chats.length === 0) return;
  // Qo'lda belgilangan bo'lsa — Face ID tanimagani va kim qo'yganini bildiramiz
  const manualNote = flags.manualBy ? `\n<i>ℹ️ Face ID aniqlamagani uchun ${esc(flags.manualBy)} qo'lda belgiladi</i>` : "";
  const text = (kind === "in"
    ? `${flags.late ? "⏰" : "✅"} <b>${esc(st.full_name)}</b> maktabga keldi — <b>${time}</b>${flags.late ? " (kech qoldi)" : ""}`
    : `🏠 <b>${esc(st.full_name)}</b> maktabdan ketdi — <b>${time}</b>${flags.excused ? " (ruxsat bilan)" : flags.early ? " (erta)" : ""}`) + manualNote;
  const today = uzDateStr();
  for (const ch of chats) {
    // Qo'lda tuzatilsa — shu o'quvchining shu kungi "kirish/chiqish" xabari almashadi (eski o'chadi/tahrirlanadi)
    await sendTrackedMessage(ch.chat_id, text, { login: st.login, date: today, kind });
    await sleep(50);
  }
}

/**
 * Sinf guruhiga: o'quvchi bugun sababli kela olmasligi — darhol, kim belgilaganini
 * ko'rsatib. Fire-and-forget. Faqat o'quvchilar uchun.
 */
async function postClassGroupExcused(
  st: FacePerson,
  mid: number | null,
  reason: string,
  by: string
): Promise<void> {
  if (st.kind !== "student" || !st.class_name) return;
  const cls = mid !== null
    ? await queryOne<{ id: string }>("SELECT id FROM classes WHERE name = $1 AND maktab_id = $2", [st.class_name, mid])
    : await queryOne<{ id: string }>("SELECT id FROM classes WHERE name = $1", [st.class_name]);
  if (!cls) return;
  const chats = await getClassChats(cls.id);
  if (chats.length === 0) return;
  const text =
    `📝 <b>${esc(st.full_name)}</b> bugun maktabga kela olmaydi (sababli)` +
    (reason ? `\n📌 Sabab: ${esc(reason)}` : "") +
    `\n👤 Belgiladi: ${esc(by)} · ${uzTime()}`;
  const today = uzDateStr();
  for (const ch of chats) {
    await sendTrackedMessage(ch.chat_id, text, { login: st.login, date: today, kind: "excused" });
    await sleep(50);
  }
}

/**
 * #10: Sinf guruhiga — o'quvchi maktab to'garig'ida qoldi. Fire-and-forget.
 */
async function postClassGroupClub(
  st: FacePerson,
  mid: number | null,
  by: string
): Promise<void> {
  if (st.kind !== "student" || !st.class_name) return;
  const cls = mid !== null
    ? await queryOne<{ id: string }>("SELECT id FROM classes WHERE name = $1 AND maktab_id = $2", [st.class_name, mid])
    : await queryOne<{ id: string }>("SELECT id FROM classes WHERE name = $1", [st.class_name]);
  if (!cls) return;
  const chats = await getClassChats(cls.id);
  if (chats.length === 0) return;
  const text =
    `🎨 <b>${esc(st.full_name)}</b> bugun maktab to'garig'ida qoldi` +
    `\n👤 Belgiladi: ${esc(by)} · ${uzTime()}`;
  const today = uzDateStr();
  for (const ch of chats) {
    await sendTrackedMessage(ch.chat_id, text, { login: st.login, date: today, kind: "club" });
    await sleep(50);
  }
}

// 2 smena: ketish faqat smena tugashiga yaqin yoziladi (daqiqa)
const OUT_LEAD_MIN = 15;
async function isTwoShift(mid: number | null): Promise<boolean> {
  if (mid === null) return false;
  const row = await queryOne<{ ikki: boolean }>(
    "SELECT COALESCE(ikki_smena, false) AS ikki FROM maktablar WHERE id = $1", [mid]).catch(() => null);
  return !!row?.ikki;
}
/** 2 smenali maktabda "ketdi" shu vaqtdan boshlab yoziladi ("HH:MM") */
function outFrom(s: FaceSettings): string {
  const [h, m] = String(s.default_end || "13:30").split(":").map(Number);
  const t = Math.max(0, (h || 0) * 60 + (m || 0) - OUT_LEAD_MIN);
  return `${String(Math.floor(t / 60)).padStart(2, "0")}:${String(t % 60).padStart(2, "0")}`;
}
/** Kiosk uchun: sinf → "ketdi" yoziladigan vaqt. "*" — qolganlar. 1 smenali maktabda null. */
async function outTimes(mid: number | null): Promise<Record<string, string> | null> {
  if (mid === null || !(await isTwoShift(mid))) return null;
  const [s0, s1, s2, classes] = await Promise.all([
    getSettings(mid, 0), getSettings(mid, 1), getSettings(mid, 2),
    query<{ name: string; smena: number }>(
      "SELECT name, smena FROM classes WHERE maktab_id = $1 AND smena IN (1, 2)", [mid]),
  ]);
  const out: Record<string, string> = { "*": outFrom(s0) };
  for (const c of classes) out[c.name] = outFrom(c.smena === 2 ? s2 : s1);
  return out;
}

async function handleScan(
  login: string,
  mode: ScanMode,
  distance: number | null,
  device: string,
  mid: number | null
): Promise<ScanResult | null> {
  const st = await findPerson(login, mid);
  if (!st) return null;

  const today = uzDateStr();
  const time = uzTime();
  // Shu o'quvchi/sinf qaysi smenada — shunga qarab maktabning (va smenaning) sozlamasi olinadi.
  const smena = await classSmena(st.class_name, mid);
  const settings = await getSettings(mid, smena);
  // Kamera istalgan vaqt ishlaydi (sinov uchun), lekin xabarlar faqat faol oynada ketadi.
  const canMsg = messagingAllowed(settings);
  const row = await queryOne<{ arrived: string | null; arrived_ms: number | null; left: string | null; left_ms: number | null; status: string }>(
    `SELECT to_char(checked_at AT TIME ZONE 'Asia/Tashkent', 'HH24:MI') AS arrived,
            (EXTRACT(EPOCH FROM checked_at) * 1000)::float8 AS arrived_ms,
            to_char(left_at AT TIME ZONE 'Asia/Tashkent', 'HH24:MI') AS left,
            (EXTRACT(EPOCH FROM left_at) * 1000)::float8 AS left_ms,
            status
       FROM face_checkins WHERE student_login = $1 AND date = $2::date`,
    [login, today]
  );
  const base = { name: st.full_name, class_name: st.class_name };
  // "Keldidan keyin 10/20 daqiqa" (min_stay) mantig'i olib tashlandi. O'rniga faqat
  // tasodifiy darhol qayta skanni "ketdi" deb hisoblamaslik uchun qisqa (1 daqiqa) himoya.
  const RESCAN_GUARD_MS = 60_000;

  // Maktab 2 smenali bo'lsa — ikki smena bir vaqtda almashsa ham har kim o'z smenasi bo'yicha yoziladi
  const twoShift = await isTwoShift(mid);

  // ── Qaror: keldi yoki ketdi
  let action: "in" | "out";
  if (twoShift) {
    if (!row?.arrived) action = "in";
    else if (row.left) return { ...base, event: "already_out", time: row.left };
    else if (row.arrived_ms && Date.now() - row.arrived_ms < RESCAN_GUARD_MS) {
      return { ...base, event: "already_in", time: row.arrived, status: row.status };
    } else if (time >= outFrom(settings)) action = "out";
    else return { ...base, event: "already_in", time: row.arrived, status: row.status };
  } else if (mode === "in") {
    if (row?.arrived) return { ...base, event: "already_in", time: row.arrived, status: row.status };
    action = "in";
  } else if (mode === "out" && !row?.arrived) {
    // Kiosk "ketdi" deb yuborgan, lekin bu o'quvchi bugun hali kelmagan (birinchi ko'rinish).
    // Kelish yozuvisiz "ketdi" yozilmasligi uchun — bu holda "keldi" deb hisoblanadi.
    action = "in";
  } else if (mode === "out") {
    if (row?.left_ms && Date.now() - row.left_ms < 10 * 60_000) return { ...base, event: "already_out", time: row.left ?? time };
    action = "out";
  } else if (!row?.arrived) {
    action = "in";
  } else if (row.left) {
    return { ...base, event: "already_out", time: row.left };
  } else if (row.arrived_ms && Date.now() - row.arrived_ms < RESCAN_GUARD_MS) {
    return { ...base, event: "already_in", time: row.arrived, status: row.status };
  } else {
    action = "out";
  }

  if (action === "in") {
    const startsAt = (await classStarts(mid))[st.class_name] ?? settings.late_after;
    // Tatil kunida kechikish belgilanmaydi
    const status = !(await isHoliday(mid)) && time > startsAt ? "late" : "present";
    await query(
      `INSERT INTO face_checkins (student_login, student_name, class_name, date, checked_at, status, distance, device, maktab_id)
       VALUES ($1, $2, $3, $4::date, NOW(), $5, $6, $7, $8)
       ON CONFLICT (student_login, date) DO UPDATE SET
         checked_at = COALESCE(face_checkins.checked_at, EXCLUDED.checked_at),
         status = CASE WHEN face_checkins.checked_at IS NULL THEN EXCLUDED.status ELSE face_checkins.status END`,
      [login, st.full_name, st.class_name, today, status, distance, device, mid ?? 3]
    );
    // Davomat (sinf jurnali) faqat O'QUVCHILAR uchun. Xodimlar (o'qituvchi) —
    // faqat eshik davomati (face_checkins), sinf jurnaliga yozilmaydi.
    if (st.kind === "student") {
      const cls = await queryOne<{ id: string }>("SELECT id FROM classes WHERE name = $1 AND maktab_id = $2", [st.class_name, mid ?? 3]);
      await query(
        `INSERT INTO attendance (class_id, class_name, student_login, student_name, date, status, note, teacher_login, maktab_id)
         VALUES ($1, $2, $3, $4, $5::date, $6, $7, 'faceid', $8)
         ON CONFLICT (student_login, date) DO UPDATE
           SET status = EXCLUDED.status, note = EXCLUDED.note, teacher_login = 'faceid'
           WHERE attendance.status = 'absent'`,
        [cls?.id ?? null, st.class_name, login, st.full_name, today, status, `Face ID: keldi ${time}`, mid ?? 3]
      ).catch((err) => logger.warn({ err }, "Face ID: davomatga yozilmadi"));
    }

    if (canMsg && settings.notify && isRealTelegramId(st.telegram_id)) {
      const pText = status === "late"
        ? `⏰ Maktabga keldingiz: ${time} (kechikish — dars ${startsAt} da boshlanadi)`
        : `✅ Maktabga keldingiz: ${time}. Xayrli kun!`;
      void sendTrackedMessage(st.telegram_id!, pText, { login: st.login, date: today, kind: "in" });
    }
    if (canMsg && settings.notify_group) void postClassGroup(st, mid, "in", time, { late: status === "late" });
    return { ...base, event: "in", time, status };
  }

  // action === "out"
  const end = await lessonsEnd(st.class_name, settings.default_end, mid);
  const early = !!end && time < end;
  await query(
    `INSERT INTO face_checkins (student_login, student_name, class_name, date, checked_at, status, distance, device, left_at, left_early, maktab_id)
     VALUES ($1, $2, $3, $4::date, NULL, 'present', $5, $6, NOW(), $7, $8)
     ON CONFLICT (student_login, date) DO UPDATE SET left_at = NOW(), left_early = EXCLUDED.left_early`,
    [login, st.full_name, st.class_name, today, distance, device, early, mid ?? 3]
  );
  if (st.kind === "student") {
    await query(
      `UPDATE attendance SET note = CASE WHEN note = '' THEN $1 ELSE note || ' · ' || $1 END
        WHERE student_login = $2 AND date = $3::date`,
      [`ketdi ${time}${early ? " (erta)" : ""}`, login, today]
    ).catch(() => {});
  }

  if (canMsg && settings.notify && isRealTelegramId(st.telegram_id)) {
    void sendTrackedMessage(st.telegram_id!, `🏠 Maktabdan chiqdingiz: ${time}${early ? ` (darslar ${end} da tugaydi)` : ""}. Yaxshi dam oling!`, { login: st.login, date: today, kind: "out" });
  }
  if (canMsg && settings.notify_group) void postClassGroup(st, mid, "out", time, { early });
  return { ...base, event: "out", time, early, arrived: row?.arrived ?? null, lessons_end: end };
}

// POST /api/faceid/scan { student_login, mode: "auto" | "in" | "out", distance, device }
/**
 * Turniket/relay ga signal. Oddiy HTTP so'rov: GET/POST manzil, 3 soniya ichida javob kutiladi.
 * Ulanish sxemasi qurilmaga bog'liq; bu funksiya faqat "kirish ruxsat etildi" signalini beradi.
 * Xato bo'lsa — davomat yozuvi baribir saqlanadi (signal muvaffaqiyatsiz bo'lsa ham).
 */
async function openTurnstile(mid: number | null, event: "in" | "out", login: string, name: string): Promise<void> {
  const url = (await getSettings(mid)).turniket_url?.trim();
  if (!url) return;
  try {
    const ctrl = new AbortController();
    const timer = setTimeout(() => ctrl.abort(), 3000);
    await fetch(url, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ event, student_login: login, name, at: new Date().toISOString() }),
      signal: ctrl.signal,
    });
    clearTimeout(timer);
  } catch (err) {
    logger.warn({ err, url }, "turniket signali yuborilmadi");
  }
}

router.post("/faceid/scan", async (req, res): Promise<void> => {
  const au = authAs(req, MANAGE);
  if (!au) { res.status(403).json({ error: "Ruxsat yo'q" }); return; }
  const mid = schoolOf(au);
  // #5: obuna tugagan bo'lsa — Face ID yopiq
  if (!(await schoolActive(mid))) {
    res.status(402).json({ error: "Maktab obunasi tugagan. Face ID vaqtincha yopiq — to'lovni amalga oshiring." });
    return;
  }
  const { student_login, mode, distance, device } = req.body as { student_login?: string; mode?: string; distance?: number; device?: string };
  if (!student_login) { res.status(400).json({ error: "student_login kerak" }); return; }
  const m: ScanMode = mode === "in" || mode === "out" ? mode : "auto";
  try {
    const r = await handleScan(student_login, m, typeof distance === "number" ? distance : null, String(device ?? "").slice(0, 60), mid);
    if (!r) { res.status(404).json({ error: "O'quvchi topilmadi" }); return; }
    res.json(r);
    if (r.event === "in" || r.event === "out") void openTurnstile(mid, r.event, student_login, r.name);
  } catch (err) {
    logger.error({ err }, "faceid/scan");
    res.status(500).json({ error: (err as Error).message });
  }
});

// ═══════════════════════════════════════════════════════════════════════════
//  QO'LDA TO'G'RILASH (bugungi keldi/ketdi)
// ═══════════════════════════════════════════════════════════════════════════

// GET /api/faceid/today?class_name= — bir sinf (yoki "Xodimlar") uchun bugungi holat
router.get("/faceid/today", async (req, res): Promise<void> => {
  const u = authAs(req, ENROLL);
  if (!u) { res.status(403).json({ error: "Ruxsat yo'q" }); return; }
  const className = String(req.query["class_name"] ?? "");
  if (!className) { res.status(400).json({ error: "class_name kerak" }); return; }
  if (!canTouchClass(u, className)) { res.status(403).json({ error: "Bu sizga biriktirilmagan" }); return; }
  const today = uzDateStr();
  const mid = schoolOf(u);
  const isStaff = className === STAFF_GROUP;
  const where = isStaff
    ? (mid !== null ? "WHERE s.maktab_id = $2" : "")
    : (mid !== null ? "WHERE s.class_name = $2 AND s.maktab_id = $3" : "WHERE s.class_name = $2");
  const params: unknown[] = isStaff
    ? (mid !== null ? [today, mid] : [today])
    : (mid !== null ? [today, className, mid] : [today, className]);
  const sql =
    `SELECT s.login, s.full_name,
            to_char(fc.checked_at AT TIME ZONE 'Asia/Tashkent', 'HH24:MI') AS arrived,
            fc.status,
            to_char(fc.left_at AT TIME ZONE 'Asia/Tashkent', 'HH24:MI') AS "left",
            COALESCE(fc.left_early, false) AS early,
            COALESCE(fc.excused, false) AS excused,
            (ch.student_login IS NOT NULL) AS chronic
       FROM ${isStaff ? "staff" : "users"} s
       LEFT JOIN face_checkins fc ON fc.student_login = s.login AND fc.date = $1::date
       LEFT JOIN face_chronic ch ON ch.student_login = s.login AND (ch.until IS NULL OR ch.until >= $1::date)
      ${where}
      ORDER BY s.full_name`;
  const rows = await query(sql, params);
  res.json(rows);
});

// POST /api/faceid/manual { student_login, action: "in"|"out"|"out_excused"|"clear", time?: "HH:MM" }
router.post("/faceid/manual", async (req, res): Promise<void> => {
  const u = authAs(req, ENROLL);
  if (!u) { res.status(403).json({ error: "Ruxsat yo'q" }); return; }
  const { student_login, action, time, reason } = req.body as { student_login?: string; action?: string; time?: string; reason?: string };
  if (!student_login || !["in", "out", "out_excused", "clear", "absent_excused", "club"].includes(String(action))) {
    res.status(400).json({ error: "Noto'g'ri so'rov" }); return;
  }
  // #8: keldi/ketdi va "ruxsat bilan ketish" ni faqat maktab rahbariyati qo'lda qo'yadi.
  // Sinf rahbari faqat "sababli" (absent_excused) va "clear" qila oladi — keldi/ketdiga aralashmaydi.
  const MANUAL_MARK_ROLES = ["admin", "director", "zam_direktor", "zavuch"];
  const act = String(action);
  if ((act === "in" || act === "out" || act === "out_excused") && !MANUAL_MARK_ROLES.includes(String(u.role))) {
    res.status(403).json({ error: "Keldi/ketdi va ruxsat bilan ketishni faqat maktab rahbariyati belgilaydi. Sinf rahbari faqat 'sababli' qila oladi." });
    return;
  }
  const mid = schoolOf(u);
  const person = await findPerson(student_login, mid);
  if (!person) { res.status(404).json({ error: "Topilmadi" }); return; }
  if (!canTouchClass(u, person.class_name)) { res.status(403).json({ error: "Bu sizga biriktirilmagan" }); return; }
  const byName = String(u.full_name ?? u.login ?? "O'qituvchi").trim();
  const excuseReason = normalizeReason(String(reason ?? "")).slice(0, 300);

  const today = uzDateStr();
  const settings = await getSettings(mid);
  const t = typeof time === "string" && /^([01]\d|2[0-3]):[0-5]\d$/.test(time) ? time : null;
  const ts = t ? `${today}T${t}:00+05:00` : null; // O'zbekiston = UTC+5
  const shownTime = t ?? uzTime();

  if (action === "clear") {
    await query("DELETE FROM face_checkins WHERE student_login = $1 AND date = $2::date", [student_login, today]);
    // Belgi bekor qilinsa — shu o'quvchining shu kungi barcha yuborilgan xabarlari
    // (guruhdagi va o'zining chatidagi) ham o'chiriladi.
    void clearTrackedMessages(student_login, today);
    res.json({ ok: true });
    return;
  }

  // #10: "Maktab to'garig'ida qoldi" — o'quvchi darsdan keyin to'garakda qoladi.
  //   Kech chiqsa yoki chiqishi belgilanmasa ham 14:30 yakunida "qochgan" deb belgilanmaydi.
  //   Sinf rahbari ham, rahbariyat ham qo'ya oladi (to'garakni olib boruvchi biladi).
  if (action === "club") {
    await query(
      `INSERT INTO face_checkins (student_login, student_name, class_name, date, checked_at, status, device, club, maktab_id)
       VALUES ($1, $2, $3, $4::date, COALESCE($5::timestamptz, NOW()), 'present', 'manual', TRUE, $6)
       ON CONFLICT (student_login, date) DO UPDATE SET
         club = TRUE, student_name = EXCLUDED.student_name`,
      [student_login, person.full_name, person.class_name, today, ts, mid ?? 3]
    );
    if (messagingAllowed(settings) && settings.notify_group && person.kind === "student") {
      void postClassGroupClub(person, mid, byName);
    }
    res.json({ ok: true, club: true });
    return;
  }

  // Sababli kelmagan (ruxsat bilan yo'q) — "sababsizlar" ro'yxatidan chiqadi.
  // Sabab va kim belgilagani saqlanadi; sinf guruhiga va o'quvchiga darhol xabar.
  if (action === "absent_excused") {
    // #9: "Sababli" ni sinf rahbari faqat ertalab (soat 9:00 gacha) qo'ya oladi;
    //     maktab rahbariyati vaqt chegarasisiz qo'ya oladi. (excuse_until sozlamadan olinadi, bo'lmasa 09:00)
    const excuseUntil = String((settings as unknown as Record<string, unknown>).excuse_until || "09:00");
    if (!MANUAL_MARK_ROLES.includes(String(u.role)) && uzTime() > excuseUntil) {
      res.status(403).json({ error: `Sababli belgilashni sinf rahbari soat ${excuseUntil} gacha qila oladi. Undan keyin faqat maktab rahbariyati belgilaydi.` });
      return;
    }
    await query(
      `INSERT INTO face_checkins (student_login, student_name, class_name, date, checked_at, status, device, excused, excuse_reason, excused_by, maktab_id)
       VALUES ($1, $2, $3, $4::date, NULL, 'excused', 'manual', TRUE, $5, $6, $7)
       ON CONFLICT (student_login, date) DO UPDATE SET
         excused = TRUE, status = 'excused', student_name = EXCLUDED.student_name,
         excuse_reason = EXCLUDED.excuse_reason, excused_by = EXCLUDED.excused_by`,
      [student_login, person.full_name, person.class_name, today, excuseReason, byName, mid ?? 3]
    );
    if (messagingAllowed(settings) && person.kind === "student") {
      void postClassGroupExcused(person, mid, excuseReason, byName);
      if (isRealTelegramId(person.telegram_id)) {
        void notifyUser(
          person.telegram_id,
          `📝 Bugun siz sababli (ruxsat bilan) deb belgilandingiz${excuseReason ? ` — ${excuseReason}` : ""}.\n👤 ${byName}`
        );
      }
    }
    res.json({ ok: true, excused: true, reason: excuseReason, by: byName });
    return;
  }

  if (action === "in") {
    const startsAt = person.kind === "student" ? ((await classStarts(mid))[person.class_name] ?? settings.late_after) : settings.late_after;
    // Tatil kunida kechikish belgilanmaydi
    const status = !(await isHoliday(mid)) && shownTime > startsAt ? "late" : "present";
    await query(
      `INSERT INTO face_checkins (student_login, student_name, class_name, date, checked_at, status, device, maktab_id)
       VALUES ($1, $2, $3, $4::date, COALESCE($5::timestamptz, NOW()), $6, 'manual', $7)
       ON CONFLICT (student_login, date) DO UPDATE SET
         checked_at = COALESCE($5::timestamptz, NOW()), status = $6, student_name = EXCLUDED.student_name`,
      [student_login, person.full_name, person.class_name, today, ts, status, mid ?? 3]
    );
    if (messagingAllowed(settings) && person.kind === "student") {
      if (settings.notify_group) void postClassGroup(person, mid, "in", shownTime, { late: status === "late", manualBy: byName });
      // O'quvchining o'z chatidagi xabar ham almashadi (eski "keldi/ketdi" o'chadi/tahrirlanadi)
      if (settings.notify && isRealTelegramId(person.telegram_id)) {
        const pText = status === "late"
          ? `⏰ Maktabga keldingiz: ${shownTime} (kechikish)`
          : `✅ Maktabga keldingiz: ${shownTime}. Xayrli kun!`;
        void sendTrackedMessage(person.telegram_id!, pText, { login: student_login, date: today, kind: "in" });
      }
    }
    res.json({ ok: true, status });
    return;
  }

  // out yoki out_excused
  const excused = action === "out_excused";
  const end = await lessonsEnd(person.class_name, settings.default_end, mid);
  const early = !!end && shownTime < end;
  await query(
    `INSERT INTO face_checkins (student_login, student_name, class_name, date, checked_at, status, device, left_at, left_early, excused, maktab_id)
     VALUES ($1, $2, $3, $4::date, NULL, 'present', 'manual', COALESCE($5::timestamptz, NOW()), $6, $7, $8)
     ON CONFLICT (student_login, date) DO UPDATE SET
       left_at = COALESCE($5::timestamptz, NOW()), left_early = $6, excused = $7`,
    [student_login, person.full_name, person.class_name, today, ts, early, excused, mid ?? 3]
  );
  if (messagingAllowed(settings) && person.kind === "student") {
    if (settings.notify_group) void postClassGroup(person, mid, "out", shownTime, { early, excused, manualBy: byName });
    // O'quvchining o'z chatidagi "ketish" xabari ham almashadi (eski o'chadi/tahrirlanadi)
    if (settings.notify && isRealTelegramId(person.telegram_id)) {
      void sendTrackedMessage(
        person.telegram_id!,
        `🏠 Maktabdan chiqdingiz: ${shownTime}${excused ? " (ruxsat bilan)" : early ? ` (darslar ${end} da tugaydi)` : ""}. Yaxshi dam oling!`,
        { login: student_login, date: today, kind: "out" }
      );
    }
  }
  res.json({ ok: true, early, excused, lessons_end: end });
});

// POST /api/faceid/chronic { student_login, on, note? } — "Muntazam kelmaydigan" belgisi (yil oxirigacha)
router.post("/faceid/chronic", async (req, res): Promise<void> => {
  const u = authAs(req, ENROLL);
  if (!u) { res.status(403).json({ error: "Ruxsat yo'q" }); return; }
  const { student_login, on, note } = req.body as { student_login?: string; on?: boolean; note?: string };
  if (!student_login) { res.status(400).json({ error: "student_login kerak" }); return; }
  const mid = schoolOf(u);
  const person = await findPerson(student_login, mid);
  if (!person) { res.status(404).json({ error: "Topilmadi" }); return; }
  if (!canTouchClass(u, person.class_name)) { res.status(403).json({ error: "Bu sizga biriktirilmagan" }); return; }
  if (on === false) {
    await query("DELETE FROM face_chronic WHERE student_login = $1", [student_login]);
    res.json({ ok: true, chronic: false });
    return;
  }
  const until = schoolYearEnd(uzDateStr());
  await query(
    `INSERT INTO face_chronic (student_login, class_name, note, marked_by, until, maktab_id)
     VALUES ($1, $2, $3, $4, $5::date, $6)
     ON CONFLICT (student_login) DO UPDATE SET
       class_name = EXCLUDED.class_name, note = EXCLUDED.note, marked_by = EXCLUDED.marked_by, until = EXCLUDED.until`,
    [student_login, person.class_name, String(note ?? "").trim().slice(0, 300), String(u.full_name ?? u.login ?? ""), until, mid ?? 3]
  );
  res.json({ ok: true, chronic: true, until });
});

// POST /api/faceid/checkin — eski versiya bilan moslik (faqat "keldi")
router.post("/faceid/checkin", async (req, res): Promise<void> => {
  const au = authAs(req, MANAGE);
  if (!au) { res.status(403).json({ error: "Ruxsat yo'q" }); return; }
  const mid = schoolOf(au);
  const { student_login, distance, device } = req.body as { student_login?: string; distance?: number; device?: string };
  if (!student_login) { res.status(400).json({ error: "student_login kerak" }); return; }
  try {
    const r = await handleScan(student_login, "in", typeof distance === "number" ? distance : null, String(device ?? "").slice(0, 60), mid);
    if (!r) { res.status(404).json({ error: "O'quvchi topilmadi" }); return; }
    res.json({ ...r, ok: r.event === "in", already: r.event === "already_in" });
  } catch (err) {
    res.status(500).json({ error: (err as Error).message });
  }
});

// ─── Bir sinfdagi har bir o'quvchining bugungi holati ───────────────────────
type StudentState = "present" | "late" | "excused" | "unexcused";
interface RosterRow { full_name: string; state: StudentState; reason: string }
async function classRoster(className: string, today: string, mid: number): Promise<RosterRow[]> {
  const rows = await query<{ full_name: string; arrived: boolean; status: string; excused: boolean; reason: string }>(
    `SELECT u.full_name,
            (fc.checked_at IS NOT NULL) AS arrived,
            COALESCE(fc.status, '') AS status,
            COALESCE(fc.excused, false) AS excused,
            COALESCE(fc.excuse_reason, '') AS reason
       FROM users u
       LEFT JOIN face_checkins fc ON fc.student_login = u.login AND fc.date = $2::date
      WHERE u.class_name = $1 AND u.maktab_id = $3
      ORDER BY u.full_name`,
    [className, today, mid]
  );
  return rows.map((r) => ({
    full_name: r.full_name,
    reason: r.reason,
    state: r.arrived ? (r.status === "late" ? "late" : "present") : r.excused ? "excused" : "unexcused",
  }));
}

// ═══════════════════════════════════════════════════════════════════════════
//  #7 — TUMAN KUNLIK DAVOMAT GURUHI
//  Barcha maktablarning kunlik davomat xulosasi YAGONA tuman guruhiga tushadi
//  (har bir maktab nomi bilan belgilanadi). Tuman guruhi ulanmagan bo'lsa —
//  eski "maktab guruhi" (mid bo'yicha) ga tushadi (orqaga moslik).
// ═══════════════════════════════════════════════════════════════════════════
async function schoolName(mid: number | null): Promise<string> {
  if (mid === null) return "Maktab";
  const r = await queryOne<{ nom: string }>("SELECT nom FROM maktablar WHERE id = $1", [mid]).catch(() => null);
  return (r?.nom && r.nom.trim()) || `${mid}-maktab`;
}
async function dailyAttendanceChats(mid: number | null) {
  const tuman = await getChatsByPurpose("tuman").catch(() => []);
  if (tuman.length) return tuman;
  return getChatsByPurpose("school", mid);
}

// ═══════════════════════════════════════════════════════════════════════════
//  08:00 — MAKTAB GURUHIGA: shu paytgacha kelganlar soni (qisqa snapshot)
// ═══════════════════════════════════════════════════════════════════════════
export async function faceidArrivedCount(mid: number): Promise<{ sent: number; arrived: number; total: number }> {
  if (await isMsgPaused(mid)) return { sent: 0, arrived: 0, total: 0 };
  const today = uzDateStr();
  const dateStr = today.split("-").reverse().join(".");
  const agg = await queryOne<{ total: number; arrived: number; late: number }>(
    `SELECT COUNT(*)::int AS total,
            COUNT(fc.checked_at)::int AS arrived,
            COUNT(fc.checked_at) FILTER (WHERE fc.status = 'late')::int AS late
       FROM users u LEFT JOIN face_checkins fc ON fc.student_login = u.login AND fc.date = $1::date
      WHERE u.class_name <> '' AND u.maktab_id = $2`,
    [today, mid]
  );
  const total = agg?.total ?? 0, arrived = agg?.arrived ?? 0, late = agg?.late ?? 0;
  const schoolChats = await dailyAttendanceChats(mid);
  const sName = await schoolName(mid);
  let sent = 0;
  const text =
    `🏫 <b>${esc(sName)} — darslar boshlandi (08:00)</b> (${dateStr})\n\n` +
    `✅ Hozirgacha kelganlar: <b>${arrived}</b>/${total}` +
    (late ? `\n⏰ Shundan kech kelganlar: ${late}` : "") +
    `\n\n<i>To'liq ro'yxat (kech/sababli/sababsiz) soat 10:00 da chiqadi.</i>`;
  for (const ch of schoolChats) { if (await sendToChat(ch.chat_id, text)) sent++; await sleep(80); }
  return { sent, arrived, total };
}

// ═══════════════════════════════════════════════════════════════════════════
//  10:00 — TO'LIQ KUNLIK XULOSA
//   • Har bir SINF GURUHIGA: keldi/kech + sababli ro'yxat + sababsiz ro'yxat
//   • MAKTAB GURUHIGA: umumiy sonlar + sababli va sababsizlar ro'yxati (sinflar kesimida)
//  Har bir o'quvchiga (ota-onasiga) alohida xabar handleScan ichida darhol boradi.
// ═══════════════════════════════════════════════════════════════════════════
export async function faceidGroupSummary(mid: number): Promise<{ classes: number; sent: number }> {
  if (await isMsgPaused(mid)) return { classes: 0, sent: 0 };
  const today = uzDateStr();
  const dateStr = today.split("-").reverse().join(".");
  const classes = await query<{ id: string; name: string }>("SELECT id, name FROM classes WHERE name <> '' AND maktab_id = $1 ORDER BY name", [mid]);
  let sent = 0, done = 0;
  let sTotal = 0, sArrived = 0, sLate = 0, sExcused = 0, sUnexcused = 0;
  const schoolExcused: string[] = [];   // "7-A — Ism F. (sabab)"
  const schoolUnexcused: string[] = []; // "7-A — Ism F."

  for (const c of classes) {
    const roster = await classRoster(c.name, today, mid);
    if (roster.length === 0) continue;
    const present = roster.filter((r) => r.state === "present");
    const late = roster.filter((r) => r.state === "late");
    const excused = roster.filter((r) => r.state === "excused");
    const unexcused = roster.filter((r) => r.state === "unexcused");
    sTotal += roster.length; sArrived += present.length + late.length;
    sLate += late.length; sExcused += excused.length; sUnexcused += unexcused.length;
    for (const e of excused) schoolExcused.push(`${c.name} — ${e.full_name}${e.reason ? ` (${e.reason})` : ""}`);
    for (const e of unexcused) schoolUnexcused.push(`${c.name} — ${e.full_name}`);

    const chats = await getClassChats(c.id);
    if (chats.length === 0) continue;
    const lines: string[] = [
      `🚪 <b>${esc(c.name)} — bugungi davomat</b> (${dateStr}, soat ${uzTime()})`,
      ``,
      `✅ Keldi: <b>${present.length + late.length}</b>/${roster.length}` + (late.length ? ` · ⏰ kech: ${late.length}` : ""),
    ];
    if (excused.length) {
      lines.push(``, `📝 <b>Sababli kelmaganlar (${excused.length}):</b>`);
      excused.slice(0, 60).forEach((e, i) => lines.push(`${i + 1}. ${esc(e.full_name)}${e.reason ? ` — ${esc(e.reason)}` : ""}`));
    }
    if (unexcused.length) {
      lines.push(``, `⛔️ <b>Sababsiz kelmaganlar (${unexcused.length}):</b>`);
      unexcused.slice(0, 80).forEach((e, i) => lines.push(`${i + 1}. ${esc(e.full_name)}`));
      lines.push(``, `<i>Sababli bo'lsa — platformada "Sababli" deb belgilang, darhol shu guruhga yoziladi.</i>`);
    } else if (excused.length === 0) {
      lines.push(``, `🎉 Hamma keldi!`);
    }
    const text = lines.join("\n");
    for (const ch of chats) { if (await sendToChat(ch.chat_id, text)) sent++; done++; await sleep(80); }
  }

  // ── Tuman/maktab guruhiga — umumiy holat + sababli/sababsiz ro'yxatlar
  const schoolChats = await dailyAttendanceChats(mid);
  if (schoolChats.length) {
    const sName = await schoolName(mid);
    const lines: string[] = [
      `🏫 <b>${esc(sName)} — bugungi davomat (Face ID, 10:00)</b> (${dateStr})`,
      ``,
      `👥 Jami: <b>${sTotal}</b>`,
      `✅ Keldi: <b>${sArrived}</b>${sLate ? ` (shundan kech: ${sLate})` : ""}`,
      `📝 Sababli kelmaganlar: <b>${sExcused}</b>`,
      `⛔️ Sababsiz kelmaganlar: <b>${sUnexcused}</b>`,
    ];
    if (schoolExcused.length) {
      lines.push(``, `📝 <b>Sababli kelmaganlar:</b>`);
      schoolExcused.slice(0, 100).forEach((s, i) => lines.push(`${i + 1}. ${esc(s)}`));
    }
    if (schoolUnexcused.length) {
      lines.push(``, `⛔️ <b>Sababsiz kelmaganlar:</b>`);
      schoolUnexcused.slice(0, 120).forEach((s, i) => lines.push(`${i + 1}. ${esc(s)}`));
    }
    const text = lines.join("\n");
    for (const ch of schoolChats) { if (await sendToChat(ch.chat_id, text)) sent++; done++; await sleep(80); }
  }
  return { classes: done, sent };
}

// ═══════════════════════════════════════════════════════════════════════════
//  10:00 — "MUNTAZAM KELMAYDIGAN" o'quvchilar har kuni sinf guruhiga eslatiladi
// ═══════════════════════════════════════════════════════════════════════════
export async function faceidChronicNotify(mid: number): Promise<{ classes: number; sent: number }> {
  if (await isMsgPaused(mid)) return { classes: 0, sent: 0 };
  const today = uzDateStr();
  const classes = await query<{ id: string; name: string }>("SELECT id, name FROM classes WHERE name <> '' AND maktab_id = $1 ORDER BY name", [mid]);
  let sent = 0, done = 0;
  for (const c of classes) {
    const chats = await getClassChats(c.id);
    if (chats.length === 0) continue;
    const rows = await query<{ full_name: string; note: string }>(
      `SELECT u.full_name, COALESCE(ch.note, '') AS note
         FROM face_chronic ch JOIN users u ON u.login = ch.student_login
        WHERE ch.class_name = $1 AND (ch.until IS NULL OR ch.until >= $2::date) AND u.maktab_id = $3
        ORDER BY u.full_name`,
      [c.name, today, mid]
    );
    if (rows.length === 0) continue;
    const text =
      `🔁 <b>${esc(c.name)} — muntazam kelmaydigan o'quvchilar (nazoratda)</b>\n\n` +
      rows.slice(0, 60).map((r, i) => `${i + 1}. ${esc(r.full_name)}${r.note ? ` — ${esc(r.note)}` : ""}`).join("\n") +
      `\n\n<i>Bu o'quvchilarga alohida e'tibor qarating.</i>`;
    for (const ch of chats) { if (await sendToChat(ch.chat_id, text)) sent++; done++; await sleep(80); }
  }
  return { classes: done, sent };
}

// POST /api/faceid/group-summary — qo'lda yuborish (rahbariyat)
router.post("/faceid/group-summary", async (req, res): Promise<void> => {
  const u = authAs(req, MANAGE);
  if (!u) { res.status(403).json({ error: "Ruxsat yo'q" }); return; }
  const mid = await schoolForMessages(u, res);
  if (mid === null) return;
  try {
    const r = await faceidGroupSummary(mid);
    res.json({ ok: true, ...r });
  } catch (err) {
    logger.error({ err }, "faceid/group-summary");
    res.status(500).json({ error: (err as Error).message });
  }
});

// ═══════════════════════════════════════════════════════════════════════════
//  14:30 — KUN OXIRI: KETGANLAR / QOCHIB KETGANLAR / JAVOB SO'RAGANLAR
//   • Avval "qochib ketish" tozalanishi: kelgan, lekin Face ID'dan chiqib
//     ketmagan (left_at yo'q) va sababli bo'lmaganlar → qochgan (truant) deb belgilanadi.
//   • Har SINF GURUHIGA: ketganlar, qochib/erta ketganlar, javob so'raganlar ro'yxati.
//   • MAKTAB GURUHIGA: umumiy sonlar + qochib ketganlar va javob so'raganlar ro'yxati.
//   • Qochib ketganlarga shaxsiy chatga ham eslatma (ota-onasiga).
//   • Shundan so'ng kunlik faoliyat yopiladi (14:30 dan keyin Face ID ishlamaydi).
// ═══════════════════════════════════════════════════════════════════════════
export async function faceidDepartureSummary(mid: number): Promise<{ classes: number; sent: number; truants: number }> {
  if (await isMsgPaused(mid)) return { classes: 0, sent: 0, truants: 0 };
  const today = uzDateStr();
  const dateStr = today.split("-").reverse().join(".");

  // 1) Qochib ketish: kelgan, lekin chiqishi belgilanmagan va sababli bo'lmaganlar
  const swept = await query<{ student_login: string; student_name: string; class_name: string; telegram_id: number | null }>(
    `UPDATE face_checkins fc
        SET left_at = NOW(), left_early = TRUE, truant = TRUE
       FROM users u
      WHERE fc.student_login = u.login
        AND fc.date = $1::date AND fc.checked_at IS NOT NULL AND fc.left_at IS NULL
        AND fc.excused = FALSE AND COALESCE(fc.club, FALSE) = FALSE
        AND fc.class_name <> $2 AND u.maktab_id = $3
      RETURNING fc.student_login, fc.student_name, fc.class_name, u.telegram_id`,
    [today, STAFF_GROUP, mid]
  ).catch(() => [] as { student_login: string; student_name: string; class_name: string; telegram_id: number | null }[]);

  const classes = await query<{ id: string; name: string }>("SELECT id, name FROM classes WHERE name <> '' AND maktab_id = $1 ORDER BY name", [mid]);
  let sent = 0, done = 0;
  const schoolTruant: string[] = [];   // "7-A — Ism F. (chiqishi belgilanmagan)"
  const schoolExcusedOut: string[] = []; // "7-A — Ism F. — 12:30"

  for (const c of classes) {
    const chats = await getClassChats(c.id);
    const left = await query<{ full_name: string; t: string; excused: boolean; early: boolean; truant: boolean }>(
      `SELECT u.full_name,
              to_char(fc.left_at AT TIME ZONE 'Asia/Tashkent', 'HH24:MI') AS t,
              COALESCE(fc.excused, false) AS excused,
              COALESCE(fc.left_early, false) AS early,
              COALESCE(fc.truant, false) AS truant
         FROM face_checkins fc JOIN users u ON u.login = fc.student_login
        WHERE fc.class_name = $1 AND fc.date = $2::date AND fc.left_at IS NOT NULL AND fc.maktab_id = $3
        ORDER BY fc.left_at`,
      [c.name, today, mid]
    );
    const normal = left.filter((r) => !r.excused && !r.early);
    const runaway = left.filter((r) => !r.excused && r.early);       // erta yoki qochib ketgan
    const excusedOut = left.filter((r) => r.excused);                 // javob so'ragan (ruxsat bilan)
    for (const r of runaway) schoolTruant.push(`${c.name} — ${r.full_name}${r.truant ? " (chiqishi belgilanmagan)" : ` (${r.t})`}`);
    for (const r of excusedOut) schoolExcusedOut.push(`${c.name} — ${r.full_name} — ${r.t}`);

    // #10: bugun maktab to'garig'ida qolganlar (qochgan deb belgilanmaydi).
    const clubRows = await query<{ full_name: string }>(
      `SELECT u.full_name
         FROM face_checkins fc JOIN users u ON u.login = fc.student_login
        WHERE fc.class_name = $1 AND fc.date = $2::date AND COALESCE(fc.club, FALSE) = TRUE AND fc.maktab_id = $3
        ORDER BY u.full_name`,
      [c.name, today, mid]
    ).catch(() => [] as { full_name: string }[]);

    if (chats.length === 0 || (left.length === 0 && clubRows.length === 0)) continue;
    const lines: string[] = [`🏁 <b>${esc(c.name)} — kun yakuni (Face ID, 14:30)</b> (${dateStr})`];
    if (normal.length) {
      lines.push(``, `🏠 <b>Ketganlar (${normal.length}):</b>`);
      normal.slice(0, 80).forEach((r, i) => lines.push(`${i + 1}. ${esc(r.full_name)} — ${r.t}`));
    }
    if (runaway.length) {
      lines.push(``, `🏃 <b>Erta / ruxsatsiz ketganlar (${runaway.length}):</b>`);
      runaway.slice(0, 80).forEach((r, i) => lines.push(`${i + 1}. ${esc(r.full_name)}${r.truant ? " — chiqishi belgilanmagan" : ` — ${r.t} (erta)`}`));
    }
    if (excusedOut.length) {
      lines.push(``, `📝 <b>Javob so'raganlar (ruxsat bilan, ${excusedOut.length}):</b>`);
      excusedOut.slice(0, 80).forEach((r, i) => lines.push(`${i + 1}. ${esc(r.full_name)} — ${r.t}`));
    }
    if (clubRows.length) {
      lines.push(``, `🎨 <b>Maktab to'garig'ida qolganlar (${clubRows.length}):</b>`);
      clubRows.slice(0, 80).forEach((r, i) => lines.push(`${i + 1}. ${esc(r.full_name)}`));
    }
    const text = lines.join("\n");
    for (const ch of chats) { if (await sendToChat(ch.chat_id, text)) sent++; done++; await sleep(80); }
  }

  // 2) Qochib ketganlarga shaxsiy eslatma (ota-onasiga)
  for (const s of swept) {
    if (isRealTelegramId(s.telegram_id)) {
      void notifyUser(s.telegram_id!, `🏃 Bugun maktabdan chiqish (Face ID) belgilanmadi — darsdan ruxsatsiz ketilgan deb qayd etildi. Xato bo'lsa sinf rahbaringizga murojaat qiling.`);
      await sleep(30);
    }
  }

  // 3) Tuman/maktab guruhiga umumiy yakun
  const schoolChats = await dailyAttendanceChats(mid);
  if (schoolChats.length) {
    const sName = await schoolName(mid);
    const lines: string[] = [
      `🏫 <b>${esc(sName)} — kun yakuni (Face ID, 14:30)</b> (${dateStr})`,
      ``,
      `🏃 Erta / ruxsatsiz ketganlar: <b>${schoolTruant.length}</b>`,
      `📝 Javob so'raganlar (ruxsat bilan): <b>${schoolExcusedOut.length}</b>`,
    ];
    if (schoolTruant.length) {
      lines.push(``, `🏃 <b>Erta / ruxsatsiz ketganlar:</b>`);
      schoolTruant.slice(0, 120).forEach((s, i) => lines.push(`${i + 1}. ${esc(s)}`));
    }
    if (schoolExcusedOut.length) {
      lines.push(``, `📝 <b>Javob so'raganlar:</b>`);
      schoolExcusedOut.slice(0, 120).forEach((s, i) => lines.push(`${i + 1}. ${esc(s)}`));
    }
    lines.push(``, `🔒 <i>Kunlik Face ID yopildi. Ertaga 06:00 dan qayta ochiladi.</i>`);
    const text = lines.join("\n");
    for (const ch of schoolChats) { if (await sendToChat(ch.chat_id, text)) sent++; done++; await sleep(80); }
  }

  return { classes: done, sent, truants: swept.length };
}

// ═══════════════════════════════════════════════════════════════════════════
//  SABABSIZ KELMAGANLAR — sinf rahbari, fan o'qituvchilari, direktor, MMTB, zavuch
//  "Sababsiz" = bugun kelmagan VA "Sababli" deb belgilanmagan o'quvchilar.
// ═══════════════════════════════════════════════════════════════════════════

/** Bitta sinf uchun xabar oluvchilar: sinf rahbari + fan o'qituvchilari (tartib bo'yicha). */
async function classRecipients(className: string, mid: number): Promise<number[]> {
  const ids: number[] = [];
  const seen = new Set<number>();
  const add = (tid: number | null | undefined) => {
    if (tid != null && isRealTelegramId(tid) && !seen.has(tid)) { seen.add(tid); ids.push(tid); }
  };
  // 1) Sinf rahbari
  const rahbar = await query<{ telegram_id: number | null }>(
    `SELECT s.telegram_id FROM classes c JOIN staff s ON s.id = c.teacher_id
      WHERE c.name = $1 AND c.maktab_id = $2 AND s.telegram_id IS NOT NULL`,
    [className, mid]
  ).catch(() => [] as { telegram_id: number | null }[]);
  for (const r of rahbar) add(r.telegram_id);
  // 2) Fan o'qituvchilari (shu sinfga biriktirilgan)
  const fan = await query<{ telegram_id: number | null }>(
    `SELECT DISTINCT s.telegram_id FROM teacher_subjects ts
       JOIN classes c ON c.id = ts.class_id JOIN staff s ON s.id = ts.teacher_id
      WHERE c.name = $1 AND c.maktab_id = $2 AND s.telegram_id IS NOT NULL`,
    [className, mid]
  ).catch(() => [] as { telegram_id: number | null }[]);
  for (const r of fan) add(r.telegram_id);
  return ids;
}

/** Rahbariyat: direktor, MMTB (zam_direktor), zavuch — faqat shu maktabniki. */
async function mgmtRecipients(mid: number): Promise<number[]> {
  const rows = await query<{ telegram_id: number | null }>(
    `SELECT telegram_id FROM staff
      WHERE role IN ('director', 'zam_direktor', 'zavuch') AND telegram_id IS NOT NULL AND maktab_id = $1`,
    [mid]
  ).catch(() => [] as { telegram_id: number | null }[]);
  const out: number[] = [];
  for (const r of rows) if (r.telegram_id != null && isRealTelegramId(r.telegram_id)) out.push(r.telegram_id);
  return out;
}

export async function faceidUnexcusedNotify(mid: number): Promise<{ classes: number; recipients: number }> {
  if (await isMsgPaused(mid)) return { classes: 0, recipients: 0 };
  const today = uzDateStr();
  const dateStr = today.split("-").reverse().join(".");
  const classes = await query<{ name: string }>(
    "SELECT DISTINCT class_name AS name FROM users WHERE class_name <> '' AND maktab_id = $1 ORDER BY class_name",
    [mid]
  );
  let recipients = 0;
  let affected = 0;
  const schoolLines: string[] = [];

  for (const c of classes) {
    const absent = await query<{ full_name: string }>(
      `SELECT u.full_name FROM users u
        WHERE u.class_name = $1 AND u.maktab_id = $3
          AND NOT EXISTS (
            SELECT 1 FROM face_checkins fc
             WHERE fc.student_login = u.login AND fc.date = $2::date
               AND (fc.checked_at IS NOT NULL OR fc.excused = TRUE)
          )
        ORDER BY u.full_name`,
      [c.name, today, mid]
    );
    if (absent.length === 0) continue;
    affected++;
    schoolLines.push(`• <b>${esc(c.name)}</b>: ${absent.length} ta`);
    const text =
      `⛔️ <b>${esc(c.name)} — sababsiz kelmaganlar</b> (${dateStr}, ${uzTime()})\n\n` +
      absent.slice(0, 80).map((a, i) => `${i + 1}. ${esc(a.full_name)}`).join("\n") +
      `\n\n<i>Sababli bo'lsa — platformada "Sababli" deb belgilang, ro'yxatdan chiqadi.</i>`;
    const to = await classRecipients(c.name, mid);
    for (const id of to) { if (await sendToChat(id, text)) recipients++; await sleep(60); }
  }

  // Rahbariyatga (direktor, MMTB, zavuch) — umumiy xulosa
  if (schoolLines.length) {
    const total = schoolLines.length;
    const text =
      `⛔️ <b>Maktab — bugungi sababsiz kelmaganlar</b> (${dateStr}, ${uzTime()})\n\n` +
      schoolLines.join("\n") +
      `\n\n<b>Jami:</b> ${total} sinfda sababsiz kelmaganlar bor.`;
    for (const id of await mgmtRecipients(mid)) { if (await sendToChat(id, text)) recipients++; await sleep(60); }
  }
  return { classes: affected, recipients };
}

// POST /api/faceid/notify-unexcused — qo'lda yuborish (rahbariyat)
router.post("/faceid/notify-unexcused", async (req, res): Promise<void> => {
  const u = authAs(req, MANAGE);
  if (!u) { res.status(403).json({ error: "Ruxsat yo'q" }); return; }
  const mid = await schoolForMessages(u, res);
  if (mid === null) return;
  try {
    const r = await faceidUnexcusedNotify(mid);
    res.json({ ok: true, ...r });
  } catch (err) {
    logger.error({ err }, "faceid/notify-unexcused");
    res.status(500).json({ error: (err as Error).message });
  }
});

// ═══════════════════════════════════════════════════════════════════════════
//  O'QUVCHI — O'Z DAVOMATI (bosh sahifada "qachon keldi/ketdi")
// ═══════════════════════════════════════════════════════════════════════════
// GET /api/faceid/my — kirgan foydalanuvchining o'z kir/chiqishi (bugun + oxirgi 14 kun)
router.get("/faceid/my", async (req, res): Promise<void> => {
  const u = getAuthUser(req.headers.authorization) as AuthUser | null;
  if (!u) { res.status(401).json({ error: "Avtorizatsiya talab qilinadi" }); return; }
  const login = String(u.login ?? "");
  if (!login) { res.json({ today: null, recent: [] }); return; }
  const today = uzDateStr();
  const rows = await query<{ date: string; arrived: string | null; left: string | null; status: string; early: boolean; excused: boolean }>(
    `SELECT to_char(date, 'YYYY-MM-DD') AS date,
            to_char(checked_at AT TIME ZONE 'Asia/Tashkent', 'HH24:MI') AS arrived,
            to_char(left_at AT TIME ZONE 'Asia/Tashkent', 'HH24:MI') AS "left",
            status,
            COALESCE(left_early, false) AS early,
            COALESCE(excused, false) AS excused
       FROM face_checkins
      WHERE student_login = $1
      ORDER BY date DESC LIMIT 14`,
    [login]
  ).catch(() => [] as { date: string; arrived: string | null; left: string | null; status: string; early: boolean; excused: boolean }[]);
  const todayRow = rows.find((r) => r.date === today) ?? null;
  res.setHeader("Cache-Control", "no-store");
  res.json({ today: todayRow, recent: rows });
});

// ═══════════════════════════════════════════════════════════════════════════
//  KUNLIK DAVOMAT ARXIVI (Word .doc — kutubxonasiz, HTML asosida)
//  Word .doc fayl HTML'ni to'liq ochadi; shuning uchun hisobotni HTML hujjat
//  sifatida yasaymiz va .doc nomi bilan beramiz (Render'da qo'shimcha paket shart emas).
// ═══════════════════════════════════════════════════════════════════════════

/** Chorak boshlanishi: sozlamada bo'lsa — o'sha; bo'lmasa oy bo'yicha taxminiy (O'zbekiston chorak taqvimi). */
function autoQuarterStart(today: string, configured: string): string {
  if (/^\d{4}-\d{2}-\d{2}$/.test(configured)) return configured;
  const [y, m] = today.split("-").map(Number) as [number, number];
  if (m >= 9 && m <= 10) return `${y}-09-01`;
  if (m === 11 || m === 12) return `${y}-11-01`;
  if (m >= 1 && m <= 3) return `${y}-01-01`;
  if (m >= 4 && m <= 6) return `${y}-04-01`;
  // yoz (7–8) — oldingi chorakdan davom etmaydi, oxirgi 90 kun
  const d = new Date(`${today}T00:00:00Z`); d.setUTCDate(d.getUTCDate() - 90);
  return d.toISOString().slice(0, 10);
}

interface ArchiveData {
  date: string;
  counts: { total: number; arrived: number; excusedAbsent: number; unexcusedAbsent: number; leftEarly: number; excusedOut: number };
  excused: { class_name: string; full_name: string; reason: string }[];
  unexcused: { class_name: string; full_name: string; hours: number }[];
  chronic: { class_name: string; full_name: string; note: string }[];
  quarterStart: string;
}

/**
 * Sababsiz qoldirilgan dars soatlari — Face ID manbasidan (face_checkins).
 * Har o'quvchi uchun: [from, to] oralig'idagi har bir o'quv kunida, agar u kelmagan
 * (check-in yo'q) va sababli belgilanmagan bo'lsa, o'sha kunning dars soni (timetable) qo'shiladi.
 * Bayram kunlari (maktab_tatillar) hisobga olinmaydi.
 */
async function absentHoursInRange(mid: number, from: string, to: string): Promise<Map<string, number>> {
  const out = new Map<string, number>();
  const rows = await query<{ login: string; hours: number }>(
    `WITH days AS (
       SELECT d::date AS date, EXTRACT(DOW FROM d)::int AS dow
         FROM generate_series($2::date, $3::date, INTERVAL '1 day') AS d
        WHERE EXTRACT(DOW FROM d) BETWEEN 1 AND 6
        AND NOT EXISTS (SELECT 1 FROM maktab_tatillar th WHERE th.maktab_id = $1 AND th.sana = d.date)
     ),
     lc AS (
       SELECT c.name AS class_name, t.day_of_week AS dow, COUNT(*)::int AS n
         FROM timetable t JOIN classes c ON c.id = t.class_id
        WHERE c.maktab_id = $1 GROUP BY c.name, t.day_of_week
     )
     SELECT u.login, COALESCE(SUM(lc.n), 0)::int AS hours
       FROM users u
       CROSS JOIN days d
       JOIN lc ON lc.class_name = u.class_name AND lc.dow = d.dow
       LEFT JOIN face_checkins fc ON fc.student_login = u.login AND fc.date = d.date
      WHERE u.maktab_id = $1 AND u.class_name <> ''
        AND fc.checked_at IS NULL
        AND COALESCE(fc.excused, FALSE) = FALSE
      GROUP BY u.login`,
    [mid, from, to]
  ).catch(() => [] as { login: string; hours: number }[]);
  for (const r of rows) out.set(r.login, r.hours);
  return out;
}

/** Arxiv uchun ma'lumotlarni yig'adi (bitta sana bo'yicha, butun maktab). */
async function collectArchive(date: string, mid: number): Promise<ArchiveData> {
  const settings = await getSettings(mid);
  const quarterStart = autoQuarterStart(date, settings.quarter_start);

  const counts = await queryOne<{ total: number; arrived: number; excused_absent: number; left_early: number; excused_out: number }>(
    `SELECT
       (SELECT COUNT(*) FROM users WHERE class_name <> '' AND maktab_id = $2)::int AS total,
       (SELECT COUNT(*) FROM face_checkins WHERE date = $1::date AND checked_at IS NOT NULL AND class_name <> '${STAFF_GROUP}' AND maktab_id = $2)::int AS arrived,
       (SELECT COUNT(*) FROM face_checkins WHERE date = $1::date AND excused = TRUE AND checked_at IS NULL AND class_name <> '${STAFF_GROUP}' AND maktab_id = $2)::int AS excused_absent,
       (SELECT COUNT(*) FROM face_checkins WHERE date = $1::date AND left_early = TRUE AND excused = FALSE AND class_name <> '${STAFF_GROUP}' AND maktab_id = $2)::int AS left_early,
       (SELECT COUNT(*) FROM face_checkins WHERE date = $1::date AND excused = TRUE AND left_at IS NOT NULL AND class_name <> '${STAFF_GROUP}' AND maktab_id = $2)::int AS excused_out`,
    [date, mid]
  );
  const total = counts?.total ?? 0;
  const arrived = counts?.arrived ?? 0;
  const excusedAbsent = counts?.excused_absent ?? 0;

  // Sababli kelmaganlar (ism + sabab)
  const excused = await query<{ class_name: string; full_name: string; reason: string }>(
    `SELECT fc.class_name, fc.student_name AS full_name, COALESCE(fc.excuse_reason, '') AS reason
       FROM face_checkins fc
      WHERE fc.date = $1::date AND fc.excused = TRUE AND fc.checked_at IS NULL AND fc.class_name <> '${STAFF_GROUP}' AND fc.maktab_id = $2
      ORDER BY fc.class_name, fc.student_name`,
    [date, mid]
  );

  // Sababsiz kelmaganlar (bugun kelmagan va sababli emas) — har biriga chorakdagi qoldirilgan soat
  const unexcusedRows = await query<{ class_name: string; login: string; full_name: string }>(
    `SELECT u.class_name, u.login, u.full_name FROM users u
      WHERE u.class_name <> '' AND u.maktab_id = $2
        AND NOT EXISTS (
          SELECT 1 FROM face_checkins fc
           WHERE fc.student_login = u.login AND fc.date = $1::date
             AND (fc.checked_at IS NOT NULL OR fc.excused = TRUE)
        )
      ORDER BY u.class_name, u.full_name`,
    [date, mid]
  );
  // Chorakdagi qoldirilgan soat — Face ID manbasidan
  const hoursByLogin = await absentHoursInRange(mid, quarterStart, date);
  const unexcused = unexcusedRows.map((r) => ({ class_name: r.class_name, full_name: r.full_name, hours: hoursByLogin.get(r.login) ?? 0 }));

  // Muntazam kelmaydigan o'quvchilar (yil oxirigacha faol belgi)
  const chronic = await query<{ class_name: string; full_name: string; note: string }>(
    `SELECT ch.class_name, u.full_name, COALESCE(ch.note, '') AS note
       FROM face_chronic ch JOIN users u ON u.login = ch.student_login
      WHERE (ch.until IS NULL OR ch.until >= $1::date) AND u.maktab_id = $2
      ORDER BY ch.class_name, u.full_name`,
    [date, mid]
  ).catch(() => [] as { class_name: string; full_name: string; note: string }[]);

  return {
    date,
    quarterStart,
    chronic,
    counts: {
      total, arrived, excusedAbsent,
      unexcusedAbsent: Math.max(0, total - arrived - excusedAbsent),
      leftEarly: counts?.left_early ?? 0,
      excusedOut: counts?.excused_out ?? 0,
    },
    excused,
    unexcused,
  };
}

/** Word ochadigan HTML hujjat (.doc). */
function renderArchiveDoc(a: ArchiveData): string {
  const dateStr = a.date.split("-").reverse().join(".");
  const qStr = a.quarterStart.split("-").reverse().join(".");
  const row = (cells: string[]) => `<tr>${cells.map((c) => `<td>${c}</td>`).join("")}</tr>`;
  const head = (cells: string[]) => `<tr>${cells.map((c) => `<th>${c}</th>`).join("")}</tr>`;

  const countTable =
    `<table class="box"><tbody>` +
    row([`<b>Maktabdagi jami o'quvchi</b>`, String(a.counts.total)]) +
    row([`Bugun kelganlar`, String(a.counts.arrived)]) +
    row([`Sababli kelmaganlar`, String(a.counts.excusedAbsent)]) +
    row([`Sababsiz kelmaganlar`, String(a.counts.unexcusedAbsent)]) +
    row([`Erta / ruxsatsiz ketganlar`, String(a.counts.leftEarly)]) +
    row([`Sababli (ruxsat bilan) ketganlar`, String(a.counts.excusedOut)]) +
    `</tbody></table>`;

  const excusedTable = a.excused.length
    ? `<table class="list">${head(["#", "Sinf", "Familya, ism", "Sabab"])}` +
      a.excused.map((e, i) => row([String(i + 1), esc(e.class_name), esc(e.full_name), esc(normalizeReason(e.reason) || "—")])).join("") +
      `</table>`
    : `<p class="muted">Sababli kelmaganlar yo'q.</p>`;

  const unexcusedTable = a.unexcused.length
    ? `<table class="list">${head(["#", "Sinf", "Familya, ism", "Chorakda qoldirilgan soat"])}` +
      a.unexcused.map((e, i) => row([String(i + 1), esc(e.class_name), esc(e.full_name), String(e.hours)])).join("") +
      `</table>`
    : `<p class="muted">Sababsiz kelmaganlar yo'q.</p>`;

  const chronicTable = a.chronic.length
    ? `<table class="list">${head(["#", "Sinf", "Familya, ism", "Izoh"])}` +
      a.chronic.map((e, i) => row([String(i + 1), esc(e.class_name), esc(e.full_name), esc(e.note || "—")])).join("") +
      `</table>`
    : `<p class="muted">Muntazam kelmaydigan deb belgilangan o'quvchilar yo'q.</p>`;

  return `<!doctype html>
<html xmlns:o="urn:schemas-microsoft-com:office:office" xmlns:w="urn:schemas-microsoft-com:office:word" xmlns="http://www.w3.org/TR/REC-html40">
<head><meta charset="utf-8"><title>Davomat ${dateStr}</title>
<style>
  body { font-family: "Times New Roman", serif; font-size: 12pt; color: #111; }
  h1 { font-size: 16pt; text-align: center; margin: 0 0 2pt; }
  h2 { font-size: 13pt; margin: 18pt 0 6pt; border-bottom: 1px solid #999; padding-bottom: 3pt; }
  .sub { text-align: center; color: #555; margin: 0 0 12pt; }
  table { border-collapse: collapse; width: 100%; margin: 6pt 0; }
  table.box td { border: 1px solid #bbb; padding: 4pt 8pt; }
  table.box td:last-child { text-align: center; width: 90pt; font-weight: bold; }
  table.list th, table.list td { border: 1px solid #bbb; padding: 4pt 6pt; font-size: 11pt; }
  table.list th { background: #eee; }
  table.list td:first-child { text-align: center; width: 28pt; }
  .muted { color: #777; font-style: italic; }
  .foot { margin-top: 20pt; color: #777; font-size: 10pt; }
</style></head>
<body>
  <h1>Kunlik davomat hisoboti</h1>
  <div class="sub">Face ID · ${dateStr}</div>
  ${countTable}
  <h2>Sababli kelmaganlar</h2>
  ${excusedTable}
  <h2>Sababsiz kelmaganlar (chorakda qoldirilgan soat — ${qStr} dan)</h2>
  ${unexcusedTable}
  <h2>Muntazam kelmaydigan o'quvchilar (nazoratda)</h2>
  ${chronicTable}
  <div class="foot">Avtomatik yaratildi — Ta'lim platformasi, Face ID davomat tizimi.</div>
</body></html>`;
}

// GET /api/faceid/archive?date=YYYY-MM-DD — Word (.doc) hisobotni yuklab olish
/** Kunlik davomat — Excel (.xlsx) fayl. Ma'lumot collectArchive dan, ya'ni .doc bilan bir xil manba. */
function renderArchiveXlsx(a: ArchiveData): Buffer {
  const wb = XLSX.utils.book_new();
  const dateLabel = a.date.split("-").reverse().join(".");

  const summary = [
    ["Kunlik davomat hisoboti", dateLabel],
    [],
    ["Ko'rsatkich", "Soni"],
    ["Maktabdagi jami o'quvchi", a.counts.total],
    ["Bugun kelganlar", a.counts.arrived],
    ["Sababli kelmaganlar", a.counts.excusedAbsent],
    ["Sababsiz kelmaganlar", a.counts.unexcusedAbsent],
    ["Erta / ruxsatsiz ketganlar", a.counts.leftEarly],
    ["Sababli (ruxsat bilan) ketganlar", a.counts.excusedOut],
  ];
  XLSX.utils.book_append_sheet(wb, XLSX.utils.aoa_to_sheet(summary), "Xulosa");

  const excused = [["#", "Sinf", "F.I.Sh.", "Sabab"],
    ...a.excused.map((e, i) => [i + 1, alifbo(e.class_name), alifbo(e.full_name), alifbo(normalizeReason(e.reason)) || "—"])];
  XLSX.utils.book_append_sheet(wb, XLSX.utils.aoa_to_sheet(excused), "Sababli");

  const unexcused = [["#", "Sinf", "F.I.Sh.", "Chorakda qoldirilgan soat"],
    ...a.unexcused.map((e, i) => [i + 1, alifbo(e.class_name), alifbo(e.full_name), e.hours])];
  XLSX.utils.book_append_sheet(wb, XLSX.utils.aoa_to_sheet(unexcused), "Sababsiz");

  const chronic = [["#", "Sinf", "F.I.Sh.", "Izoh"],
    ...a.chronic.map((e, i) => [i + 1, alifbo(e.class_name), alifbo(e.full_name), alifbo(e.note)])];
  XLSX.utils.book_append_sheet(wb, XLSX.utils.aoa_to_sheet(chronic), "Muntazam");

  // Ustun kengliklari — ochilganda matn kesilmasin
  for (const ws of Object.values(wb.Sheets)) {
    ws["!cols"] = [{ wch: 32 }, { wch: 12 }, { wch: 36 }, { wch: 30 }];
  }
  return Buffer.from(XLSX.write(wb, { type: "buffer", bookType: "xlsx" }) as Uint8Array);
}

router.get("/faceid/archive.xlsx", async (req, res): Promise<void> => {
  const u = authAs(req, MANAGE);
  if (!u) { res.status(403).json({ error: "Ruxsat yo'q" }); return; }
  const q = String(req.query["date"] ?? "");
  const date = /^\d{4}-\d{2}-\d{2}$/.test(q) ? q : uzDateStr();
  const mid = chosenSchool(u, res);
  if (mid === null) return;
  try {
    const data = await collectArchive(date, mid);
    const buf = renderArchiveXlsx(data);
    res.setHeader("Content-Type", "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet");
    res.setHeader("Content-Disposition", `attachment; filename="davomat-${date}.xlsx"`);
    res.send(buf);
  } catch (err) {
    logger.error({ err }, "faceid/archive.xlsx");
    res.status(500).json({ error: (err as Error).message });
  }
});

router.get("/faceid/archive", async (req, res): Promise<void> => {
  const u = authAs(req, MANAGE);
  if (!u) { res.status(403).json({ error: "Ruxsat yo'q" }); return; }
  const q = String(req.query["date"] ?? "");
  const date = /^\d{4}-\d{2}-\d{2}$/.test(q) ? q : uzDateStr();
  const mid = chosenSchool(u, res);
  if (mid === null) return;
  try {
    const data = await collectArchive(date, mid);
    const html = renderArchiveDoc(data);
    res.setHeader("Content-Type", "application/msword; charset=utf-8");
    res.setHeader("Content-Disposition", `attachment; filename="davomat-${date}.doc"`);
    res.send(html);
  } catch (err) {
    logger.error({ err }, "faceid/archive");
    res.status(500).json({ error: (err as Error).message });
  }
});

/** 14:30 da — kunlik arxivni Telegramga (maktab guruhi + rahbariyat) hujjat sifatida yuboradi. */
export async function faceidArchiveToTelegram(mid: number, date = uzDateStr()): Promise<{ sent: number }> {
  if (await isMsgPaused(mid)) return { sent: 0 };
  const data = await collectArchive(date, mid);
  const buf = Buffer.from(renderArchiveDoc(data), "utf-8");
  const fname = `davomat-${date}.doc`;
  const dateStr = date.split("-").reverse().join(".");
  const sName = await schoolName(mid);
  const caption =
    `🗂 <b>${esc(sName)} — kunlik davomat hisoboti</b> (${dateStr})\n` +
    `✅ Keldi: ${data.counts.arrived}/${data.counts.total} · ` +
    `📝 sababli: ${data.counts.excusedAbsent} · ⛔️ sababsiz: ${data.counts.unexcusedAbsent}`;
  let sent = 0;
  const schoolChats = await dailyAttendanceChats(mid);
  for (const ch of schoolChats) { if (await sendDocumentToChat(ch.chat_id, buf, fname, caption)) sent++; await sleep(120); }
  for (const id of await mgmtRecipients(mid)) { if (await sendDocumentToChat(id, buf, fname, caption)) sent++; await sleep(120); }
  return { sent };
}

// ═══════════════════════════════════════════════════════════════════════════
//  #11 — CHORAKDA SABABSIZ QOLDIRILGAN SOAT CHEGARASI (odatda 36 soat)
//  Har o'quvchining chorakdagi (quarter_start → quarter_end/bugun) sababsiz
//  qoldirilgan dars soatlari hisoblanadi. Chegaraga yetganda — o'quvchiga,
//  sinf guruhiga (sinf rahbari), rahbariyatga va tuman guruhiga xabar + Word
//  hisobot (maktab/sinf/FISH/soat). Har o'quvchi har chorakda bir marta.
// ═══════════════════════════════════════════════════════════════════════════
interface HourOffender { login: string; class_name: string; full_name: string; telegram_id: number | null; hours: number }

async function quarterOffenders(mid: number, quarterStart: string, quarterEnd: string, limit: number): Promise<HourOffender[]> {
  const hours = await absentHoursInRange(mid, quarterStart, quarterEnd);
  const over = [...hours.entries()].filter(([, h]) => h >= limit).map(([login]) => login);
  if (!over.length) return [];
  const users = await query<{ login: string; class_name: string; full_name: string; telegram_id: number | null }>(
    `SELECT login, class_name, full_name, telegram_id FROM users WHERE login = ANY($1::text[]) AND maktab_id = $2`,
    [over, mid]
  );
  return users
    .map((u) => ({ login: u.login, class_name: u.class_name, full_name: u.full_name, telegram_id: u.telegram_id, hours: hours.get(u.login) ?? 0 }))
    .sort((a, b) => b.hours - a.hours);
}

export async function checkHourLimits(mid: number): Promise<{ newly: number }> {
  if (await isMsgPaused(mid)) return { newly: 0 };
  const settings = await getSettings(mid);
  const today = uzDateStr();
  const quarterStart = autoQuarterStart(today, settings.quarter_start);
  const quarterEnd = /^\d{4}-\d{2}-\d{2}$/.test(settings.quarter_end) && settings.quarter_end < today ? settings.quarter_end : today;
  const limit = settings.hour_limit > 0 ? settings.hour_limit : 36;

  const offenders = await quarterOffenders(mid, quarterStart, quarterEnd, limit);
  if (offenders.length === 0) return { newly: 0 };

  // Bu chorakda allaqachon ogohlantirilganlar — qayta xabar bermaymiz (idempotent).
  const already = await query<{ student_login: string }>(
    "SELECT student_login FROM hour_limit_alerts WHERE quarter_start = $1::date AND maktab_id = $2",
    [quarterStart, mid]
  ).catch(() => [] as { student_login: string }[]);
  const alertedSet = new Set(already.map((r) => r.student_login));
  const fresh = offenders.filter((o) => !alertedSet.has(o.login));
  if (fresh.length === 0) return { newly: 0 };

  const qStr = quarterStart.split("-").reverse().join(".");
  const sName = await schoolName(mid);

  for (const o of fresh) {
    await query(
      `INSERT INTO hour_limit_alerts (student_login, quarter_start, maktab_id, class_name, hours)
       VALUES ($1, $2::date, $3, $4, $5)
       ON CONFLICT (student_login, quarter_start) DO NOTHING`,
      [o.login, quarterStart, mid, o.class_name, o.hours]
    ).catch(() => {});

    // 1) o'quvchiga (ota-onasiga)
    if (isRealTelegramId(o.telegram_id)) {
      void notifyUser(o.telegram_id!,
        `⚠️ <b>Diqqat!</b> Bu chorakda sababsiz qoldirilgan dars soatlaringiz <b>${o.hours} soat</b>ga yetdi (chegara: ${limit} soat).\n` +
        `Iltimos, sinf rahbaringiz bilan bog'laning.`);
      await sleep(40);
    }
    // 2) sinf guruhiga — sinf rahbari va ota-onalar ko'radi
    const cls = await queryOne<{ id: string }>("SELECT id FROM classes WHERE name = $1 AND maktab_id = $2", [o.class_name, mid]).catch(() => null);
    if (cls) {
      for (const ch of await getClassChats(cls.id)) {
        await sendToChat(ch.chat_id,
          `⚠️ <b>${esc(o.full_name)}</b> (${esc(o.class_name)}) — bu chorakda sababsiz <b>${o.hours} soat</b> dars qoldirdi (chegara: ${limit} soat).\nSinf rahbari e'tiboriga.`);
        await sleep(40);
      }
    }
  }

  // 3) rahbariyatga + 4) tuman guruhiga — umumiy Word hisobot
  const buf = Buffer.from(renderHourLimitDoc(fresh, sName, quarterStart, limit), "utf-8");
  const fname = `${limit}-soat-chegara-${today}.doc`;
  const caption = `🚨 <b>${esc(sName)} — ${limit} soat chegarasidan o'tganlar</b> (chorak: ${qStr} dan)\nYangi: ${fresh.length} ta o'quvchi`;
  for (const id of await mgmtRecipients(mid)) { await sendDocumentToChat(id, buf, fname, caption); await sleep(120); }
  for (const ch of await dailyAttendanceChats(mid)) { await sendDocumentToChat(ch.chat_id, buf, fname, caption); await sleep(120); }

  return { newly: fresh.length };
}

function renderHourLimitDoc(rows: HourOffender[], sName: string, quarterStart: string, limit: number): string {
  const qStr = quarterStart.split("-").reverse().join(".");
  const row = (cells: string[]) => `<tr>${cells.map((c) => `<td>${c}</td>`).join("")}</tr>`;
  const head = (cells: string[]) => `<tr>${cells.map((c) => `<th>${c}</th>`).join("")}</tr>`;
  const table =
    `<table class="list">${head(["#", "Maktab", "Sinf", "Familya, ism", "Qoldirilgan soat"])}` +
    rows.map((r, i) => row([String(i + 1), esc(sName), esc(r.class_name), esc(r.full_name), String(r.hours)])).join("") +
    `</table>`;
  return `<!doctype html>
<html xmlns:o="urn:schemas-microsoft-com:office:office" xmlns:w="urn:schemas-microsoft-com:office:word" xmlns="http://www.w3.org/TR/REC-html40">
<head><meta charset="utf-8"><title>${limit} soat chegara</title>
<style>
  body { font-family: "Times New Roman", serif; font-size: 12pt; color: #111; }
  h1 { font-size: 16pt; text-align: center; margin: 0 0 2pt; }
  .sub { text-align: center; color: #555; margin: 0 0 12pt; }
  table { border-collapse: collapse; width: 100%; margin: 6pt 0; }
  table.list th, table.list td { border: 1px solid #bbb; padding: 4pt 6pt; font-size: 11pt; }
  table.list th { background: #eee; }
  table.list td:first-child { text-align: center; width: 28pt; }
  table.list td:last-child { text-align: center; font-weight: bold; }
</style></head>
<body>
  <h1>${limit} soat chegarasidan o'tgan o'quvchilar</h1>
  <div class="sub">${esc(sName)} · chorak: ${qStr} dan</div>
  ${table}
</body></html>`;
}

export default router;
