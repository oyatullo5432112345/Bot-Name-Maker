// Bugungi davomatni qo'lda to'g'rilash.
import { oquvchiTili, tilda } from "../../lib/til.js";
import { Router, type IRouter } from "express";
import { inTransaction, query, queryOne } from "../../lib/db.js";
import { notifyUser } from "../../lib/notify.js";
import { Refusal } from "../../lib/reply-error.js";
import { clearTrackedMessages, isRealTelegramId, uzDateStr } from "../../lib/tg-shared.js";
import { schoolOf } from "../auth/session.js";
import { CLASS_AND_MANAGE, ENROLL, allow, assertClass, isManager, nameOf, type AuthUser } from "./access.js";
import { markIn, markOut, settingsFor } from "./checkins.js";
import { postClassGroupClub, postClassGroupExcused } from "./class-posts.js";
import { TIME_RE, schoolYearEnd } from "./clock.js";
import { excusedSql } from "./excuses.js";
import { STAFF_GROUP, personFor, type FacePerson } from "./people.js";
import { STAFF_LOG, clearStaffDay, staffExcused } from "./staff-checkins.js";
import { normalizeReason } from "./reasons.js";
import { messagingAllowed } from "./settings.js";
import { arizaTayyor } from "../ota-ona/ariza-schema.js";
import { xodimSorovi } from "../ota-ona/ariza.js";

const router: IRouter = Router();

// GET /faceid/today-list?class_name= — sinf (yoki "Xodimlar") bo'yicha bugungi holat.
// archived — "Arxiv" bo'limida: Face ID aniqlagan yoki qo'lda ishlov berilganlar.
const todayList = allow(CLASS_AND_MANAGE, async (u, req) => {
  const className = String(req.query["class_name"] ?? "");
  if (!className) throw new Refusal(400, "class_name kerak");
  assertClass(u, className);
  const staff = className === STAFF_GROUP;
  if (!staff) await arizaTayyor;
  const key = staff ? "login" : "student_login";
  return query(
    `SELECT p.login, p.full_name,
            to_char(fc.checked_at AT TIME ZONE 'Asia/Tashkent', 'HH24:MI') AS arrived,
            fc.status,
            to_char(fc.left_at AT TIME ZONE 'Asia/Tashkent', 'HH24:MI') AS "left",
            COALESCE(fc.left_early, FALSE) AS early,
            ${excusedSql("p.login", "$1::date")} AS excused,
            (fc.${key} IS NOT NULL AND fc.device <> 'manual') AS face_seen,
            COALESCE(fta.archived, fc.${key} IS NOT NULL AND fc.device <> 'manual') AS archived,
            (ch.student_login IS NOT NULL) AS chronic,
            ${staff ? "FALSE" : `EXISTS (SELECT 1 FROM kelmaslik_arizalari a WHERE a.login = p.login AND a.holat = 'kutilmoqda' AND $1::date BETWEEN a.boshi AND a.oxiri)`} AS kutadi
       FROM ${staff ? "staff" : "users"} p
       LEFT JOIN ${staff ? STAFF_LOG : "face_checkins"} fc ON fc.${key} = p.login AND fc.date = $1::date
       LEFT JOIN face_today_archive fta ON fta.student_login = p.login AND fta.date = $1::date
       LEFT JOIN face_chronic ch ON ch.student_login = p.login AND (ch.until IS NULL OR ch.until >= $1::date)
      WHERE ($2::int IS NULL OR p.maktab_id = $2) ${staff ? "" : "AND p.class_name = $3"}
      ORDER BY p.full_name`,
    staff ? [uzDateStr(), schoolOf(u)] : [uzDateStr(), schoolOf(u), className],
  );
});
router.get("/faceid/today-list", todayList);
router.get("/faceid/today", todayList); // eski manzil

// POST /faceid/today-archive { student_login, archived: true|false|null } — null: odatdagi holatiga
router.post("/faceid/today-archive", allow(CLASS_AND_MANAGE, async (u, req) => {
  const { student_login, archived } = (req.body ?? {}) as { student_login?: string; archived?: boolean | null };
  if (archived !== null && typeof archived !== "boolean") throw new Refusal(400, "Noto'g'ri so'rov");
  const person = await personFor(u, student_login);
  if (archived === null) {
    await query("DELETE FROM face_today_archive WHERE student_login = $1 AND date = $2::date", [person.login, uzDateStr()]);
  } else {
    await query(
      `INSERT INTO face_today_archive (student_login, date, archived, by_name, updated_at)
       VALUES ($1, $2::date, $3, $4, NOW())
       ON CONFLICT (student_login, date) DO UPDATE SET
         archived = EXCLUDED.archived, by_name = EXCLUDED.by_name, updated_at = NOW()`,
      [person.login, uzDateStr(), archived, nameOf(u)],
    );
  }
  return { ok: true };
}));

// ─── Qo'lda belgilash ───────────────────────────────────────────────────────

interface Mark { person: FacePerson; user: AuthUser; time: string | null; reason: string }

const managersOnly = (u: AuthUser) => {
  if (!isManager(u)) {
    throw new Refusal(403, "Keldi/ketdi va ruxsat bilan ketishni faqat maktab rahbariyati belgilaydi. Sinf rahbari 'sababli' uchun so'rov yuboradi.");
  }
};

const ACTIONS: Record<string, (m: Mark) => Promise<Record<string, unknown>>> = {
  async in({ person, user, time }) {
    managersOnly(user);
    const r = await markIn(person, await settingsFor(person), { time, device: "manual", manualBy: nameOf(user) });
    return { status: r.status };
  },

  async out({ person, user, time }) {
    managersOnly(user);
    const { early, excused, lessons_end } =
      await markOut(person, await settingsFor(person), { time, device: "manual", manualBy: nameOf(user) });
    return { early, excused, lessons_end };
  },

  async out_excused({ person, user, time }) {
    managersOnly(user);
    const { early, excused, lessons_end } =
      await markOut(person, await settingsFor(person), { time, device: "manual", manualBy: nameOf(user), excused: true });
    return { early, excused, lessons_end };
  },

  // Bugungi belgi butunlay olib tashlanadi: hisobot arxivi, jurnalga Face ID yozgani va yuborilgan xabarlar ham
  async clear({ person }) {
    if (person.kind === "staff") await clearStaffDay(person.login);
    const key = [person.login, uzDateStr()];
    await inTransaction(async (tx) => {
      await tx("DELETE FROM face_checkins WHERE student_login = $1 AND date = $2::date", key);
      await tx("DELETE FROM face_checkins_arxiv WHERE student_login = $1 AND date = $2::date", key);
      await tx("DELETE FROM face_otishlar WHERE login = $1 AND sana = $2::date", key);
      await tx("DELETE FROM absence_notices WHERE student_login = $1 AND date = $2::date", key);
      await tx("DELETE FROM attendance WHERE student_login = $1 AND date = $2::date AND teacher_login = 'faceid'", key);
    });
    void clearTrackedMessages(person.login, uzDateStr());
    return {};
  },

  // To'garakda qoldi: chiqishi belgilanmasa ham kun yakunida "ruxsatsiz ketgan" bo'lmaydi
  async club({ person, user, time }) {
    if (person.kind === "staff") throw new Refusal(400, "To'garak belgisi faqat o'quvchilar uchun");
    const day = uzDateStr();
    await query(
      `INSERT INTO face_checkins (student_login, student_name, class_name, date, checked_at, status, device, club, maktab_id)
       VALUES ($1, $2, $3, $4::date, COALESCE($5::timestamptz, NOW()), 'present', 'manual', TRUE, $6)
       ON CONFLICT (student_login, date) DO UPDATE SET club = TRUE`,
      [person.login, person.full_name, person.class_name, day, time && `${day}T${time}:00+05:00`, person.maktab_id],
    );
    const s = await settingsFor(person);
    if (messagingAllowed(s) && s.notify_group) void postClassGroupClub(person, nameOf(user));
    return { club: true };
  },

  async absent_excused({ person, user, reason }) {
    const by = nameOf(user);
    // Sababli deb faqat rahbariyat belgilaydi: sinf rahbarining so'rovi uning tasdig'iga boradi
    if (!isManager(user)) {
      if (person.kind === "staff") throw new Refusal(403, "Xodimni faqat maktab rahbariyati belgilaydi");
      if (reason.length < 3) throw new Refusal(400, "Sababini yozing");
      if (await queryOne("SELECT 1 FROM face_checkins WHERE student_login = $1 AND date = $2::date AND checked_at IS NOT NULL", [person.login, uzDateStr()])) {
        throw new Refusal(409, "Bu o'quvchi bugun kelgan deb yozilgan. Xato bo'lsa, rahbariyatga ayting.");
      }
      await xodimSorovi(person, uzDateStr(), reason, by);
      return { kutadi: true };
    }
    if (person.kind === "staff") {
      if (!(await staffExcused(person, reason, by))) throw new Refusal(409, "Bu xodim bugun kelgan deb yozilgan. Xato bo'lsa, avval belgini tozalang.");
      return { excused: true, reason, by };
    }
    const saved = await query(
      `INSERT INTO face_checkins (student_login, student_name, class_name, date, checked_at, status, device, excused, excuse_reason, excused_by, maktab_id)
       VALUES ($1, $2, $3, $4::date, NULL, 'excused', 'manual', TRUE, $5, $6, $7)
       ON CONFLICT (student_login, date) DO UPDATE SET
         excused = TRUE, status = 'excused', excuse_reason = EXCLUDED.excuse_reason, excused_by = EXCLUDED.excused_by
         WHERE face_checkins.checked_at IS NULL
       RETURNING student_login`,
      [person.login, person.full_name, person.class_name, uzDateStr(), reason, by, person.maktab_id],
    );
    if (!saved.length) throw new Refusal(409, "Bu o'quvchi bugun kelgan deb yozilgan. Xato bo'lsa, avval belgini tozalang.");
    if (messagingAllowed(await settingsFor(person))) {
      void postClassGroupExcused(person, reason, by);
      if (isRealTelegramId(person.telegram_id)) {
        void oquvchiTili(person.login).then((til) => notifyUser(person.telegram_id,
          `📝 ${tilda(til)("Bugun siz sababli (ruxsat bilan) deb belgilandingiz", "Сегодня отмечено отсутствие по уважительной причине")}${reason ? ` — ${reason}` : ""}.\n👤 ${by}`)).catch(() => {});
      }
    }
    return { excused: true, reason, by };
  },
};

// POST /faceid/manual { student_login, action, time?: "HH:MM", reason? }
router.post("/faceid/manual", allow(ENROLL, async (user, req) => {
  const { student_login, action, time, reason } = (req.body ?? {}) as Record<string, unknown>;
  const run = Object.hasOwn(ACTIONS, String(action)) ? ACTIONS[String(action)] : undefined;
  if (!run) throw new Refusal(400, "Noto'g'ri so'rov");
  const person = await personFor(user, student_login);
  return {
    ok: true,
    ...(await run({
      person, user,
      time: typeof time === "string" && TIME_RE.test(time) ? time : null,
      reason: normalizeReason(String(reason ?? "")).slice(0, 300),
    })),
  };
}));

// POST /faceid/chronic { student_login, on, note? } — "Muntazam kelmaydigan" belgisi (o'quv yili oxirigacha)
router.post("/faceid/chronic", allow(ENROLL, async (u, req) => {
  const { student_login, on, note } = (req.body ?? {}) as { student_login?: string; on?: boolean; note?: string };
  const person = await personFor(u, student_login);
  if (on === false) {
    await query("DELETE FROM face_chronic WHERE student_login = $1", [person.login]);
    return { ok: true, chronic: false };
  }
  const until = schoolYearEnd(uzDateStr());
  await query(
    `INSERT INTO face_chronic (student_login, class_name, note, marked_by, until, maktab_id)
     VALUES ($1, $2, $3, $4, $5::date, $6)
     ON CONFLICT (student_login) DO UPDATE SET
       class_name = EXCLUDED.class_name, note = EXCLUDED.note, marked_by = EXCLUDED.marked_by, until = EXCLUDED.until`,
    [person.login, person.class_name, String(note ?? "").trim().slice(0, 300), nameOf(u), until, person.maktab_id],
  );
  return { ok: true, chronic: true, until };
}));

export default router;
