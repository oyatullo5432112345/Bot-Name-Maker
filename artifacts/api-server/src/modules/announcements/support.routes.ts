// Qo'llab-quvvatlash chati: savolga avval platformaning o'zi javob beradi, "Admin bilan bog'lanish" bosilsa, suhbat adminga o'tadi.
import { Router, type IRouter, type Request } from "express";
import { query, queryOne } from "../../lib/db.js";
import { isoUtc } from "../../lib/iso-utc.js";
import { logger } from "../../lib/logger.js";
import { Refusal, replyError } from "../../lib/reply-error.js";
import { korishda } from "../admin/korish.js";
import { getAuthUser } from "../auth/session.js";
import { isRateLimited } from "../../lib/rate-limit.js";
import { oquvchiTili } from "../../lib/til.js";
import { adminBilanmi, avtoSavollar, oxirgiSavol, yordamchiJavob } from "../yordamchi/suhbat.js";
import { mavzuYoli } from "../yordamchi/topish.js";
import { addSupportMessage, adminniOgohla, isWaiting, sendReplyToTelegram, supportTayyor } from "./support.js";

const router: IRouter = Router();

const MESSAGE_COLUMNS = `id, user_id, user_name, user_role, message, is_from_admin, is_read, yordamchi, mavzu, ${isoUtc("created_at")} AS created_at`;

function currentUser(req: Request) {
  const u = getAuthUser(req.headers.authorization);
  if (!u) throw new Refusal(401, "Ruxsat yo'q");
  return { id: String(u["id"]), name: String(u["full_name"] ?? "Foydalanuvchi"), role: String(u["role"] ?? "student"), login: String(u["login"] ?? ""), korish: korishda(u) };
}

function requireAdmin(req: Request): void {
  if (currentUser(req).role !== "admin") throw new Refusal(403, "Faqat admin uchun");
}

function messageText(req: Request): string {
  const text = String((req.body as { message?: unknown } | undefined)?.message ?? "").trim();
  if (!text) throw new Refusal(400, "Xabar bo'sh bo'lmasligi kerak");
  return text.slice(0, 2000);
}

/** Suhbatni adminga yozadi va uni Telegramda ogohlantiradi */
async function adminga(u: { id: string; name: string; role: string }, matn: string, mavzu = "") {
  const davomi = await isWaiting(u.id), r = await addSupportMessage(u.id, u.name, u.role, matn, false, mavzu);
  void adminniOgohla(u, matn, davomi).catch((err) => logger.warn({ err }, "Murojaat adminning Telegramiga yetmadi"));
  return r;
}

/** Suhbatni qaytaradi va qarshi tomon xabarlarini o'qilgan deb belgilaydi. */
async function readChat(userId: string, reader: "admin" | "user" | null) {
  await supportTayyor;
  const rows = await query<{ mavzu: string; yordamchi: boolean }>(`SELECT ${MESSAGE_COLUMNS} FROM support_messages WHERE user_id = $1 ORDER BY support_messages.created_at`, [userId]);
  if (reader) await query(
    "UPDATE support_messages SET is_read = TRUE WHERE user_id = $1 AND is_from_admin = $2 AND is_read = FALSE",
    [userId, reader === "user"]
  );
  return rows;
}

// ─── Foydalanuvchi ───────────────────────────────────────────────────────────
router.get("/support/messages", async (req, res): Promise<void> => {
  try {
    const { id, korish } = currentUser(req), xabarlar = (await readChat(id, korish ? null : "user")).map((x) => ({ ...x, yol: x.yordamchi ? mavzuYoli(x.mavzu) : undefined }));
    // Eski ilova faqat ro'yxatni kutadi
    res.json(req.query["v"] === "2" ? { xabarlar, admin: await adminBilanmi(id) } : xabarlar);
  } catch (err) {
    replyError(res, err);
  }
});

router.post("/support/messages", async (req, res): Promise<void> => {
  try {
    const u = currentUser(req);
    const matn = messageText(req);
    if (isRateLimited(`yordam:${u.id}`, 40, 10 * 60_000)) throw new Refusal(429, "Juda ko'p xabar yozildi. Birozdan keyin yozing.");
    if (req.body?.kimga !== "platforma" && await adminBilanmi(u.id)) { res.json({ ok: true, ...(await adminga(u, matn)) }); return; }
    const j = await yordamchiJavob(u, matn, req.body?.til === "ru" ? "ru" : u.role === "student" ? await oquvchiTili(u.login) : "uz");
    if (j.xavfli) void adminniOgohla(u, `❗ ${matn}`, false).catch((err) => logger.warn({ err }, "Murojaat adminning Telegramiga yetmadi"));
    res.json({ ok: true, javob: j.matn });
  } catch (err) {
    replyError(res, err);
  }
});

// Platforma javobi yetarli bo'lmadi: oxirgi savoli adminga boradi
router.post("/support/admin", async (req, res): Promise<void> => {
  try {
    const u = currentUser(req);
    if (!(await adminBilanmi(u.id))) {
      const savol = await oxirgiSavol(u.id);
      if (!savol) throw new Refusal(400, "Avval savolingizni yozing");
      await adminga(u, savol, "adminga");
    }
    res.json({ ok: true });
  } catch (err) {
    replyError(res, err);
  }
});

// Menyudagi son: adminga hamma suhbatdagi, boshqalarga o'ziga kelgan o'qilmagan xabarlar
router.get("/support/unread", async (req, res): Promise<void> => {
  if (!getAuthUser(req.headers.authorization)) { res.json({ count: 0 }); return; }
  try {
    const u = currentUser(req);
    await supportTayyor;
    const isAdmin = u.role === "admin";
    const row = await queryOne<{ count: number }>(
      `SELECT COUNT(*)::int AS count FROM support_messages
        WHERE is_read = FALSE AND NOT yordamchi AND is_from_admin = NOT $1::boolean AND ($1::boolean OR user_id = $2)`,
      [isAdmin, u.id]
    );
    res.json({ count: row?.count ?? 0 });
  } catch (err) {
    replyError(res, err);
  }
});

// ─── Admin ───────────────────────────────────────────────────────────────────
router.get("/support/chats", async (req, res): Promise<void> => {
  try {
    requireAdmin(req);
    await supportTayyor;
    res.json(await query(
      `SELECT c.user_id, c.user_name, c.user_role, c.last_message, ${isoUtc("c.last_at")} AS last_time,
              (SELECT COUNT(*)::int FROM support_messages m
                WHERE m.user_id = c.user_id AND m.is_from_admin = FALSE AND m.is_read = FALSE AND NOT m.yordamchi) AS unread_count
         FROM (SELECT DISTINCT ON (user_id) user_id, user_name, user_role, message AS last_message, created_at AS last_at
                 FROM support_messages WHERE NOT yordamchi AND mavzu <> 'xavfli' ORDER BY user_id, created_at DESC) c
        ORDER BY c.last_at DESC`
    ));
  } catch (err) {
    replyError(res, err);
  }
});

// Platforma o'zi javob bergan savollar: ?holat=topilmadi | adminga
router.get("/support/avto", async (req, res): Promise<void> => {
  try {
    requireAdmin(req);
    res.json(await avtoSavollar(String(req.query["holat"] ?? "")));
  } catch (err) {
    replyError(res, err);
  }
});

router.get("/support/chats/:userId", async (req, res): Promise<void> => {
  try {
    requireAdmin(req);
    res.json(await readChat(req.params.userId, "admin"));
  } catch (err) {
    replyError(res, err);
  }
});

router.post("/support/chats/:userId/reply", async (req, res): Promise<void> => {
  try {
    requireAdmin(req);
    const { userId } = req.params;
    const message = messageText(req);
    const person = await queryOne<{ user_name: string; user_role: string }>(
      "SELECT user_name, user_role FROM support_messages WHERE user_id = $1 ORDER BY created_at DESC LIMIT 1", [userId]
    );
    if (!person) throw new Refusal(404, "Foydalanuvchi topilmadi");
    res.json({ ok: true, ...(await addSupportMessage(userId, person.user_name, person.user_role, message, true)) });
    void sendReplyToTelegram(userId, message).catch((err) => logger.warn({ err }, "Yordam javobi Telegramga yuborilmadi"));
  } catch (err) {
    replyError(res, err);
  }
});

export default router;
