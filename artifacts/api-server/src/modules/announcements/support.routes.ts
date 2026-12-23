// Qo'llab-quvvatlash chati: foydalanuvchi yozadi, tuman admini javob beradi.
import { Router, type IRouter, type Request } from "express";
import { query, queryOne } from "../../lib/db.js";
import { isoUtc } from "../../lib/iso-utc.js";
import { Refusal, replyError } from "../../lib/reply-error.js";
import { getAuthUser } from "../auth/session.js";

const router: IRouter = Router();

const MESSAGE_COLUMNS = `id, user_id, user_name, user_role, message, is_from_admin, is_read, ${isoUtc("created_at")} AS created_at`;

function currentUser(req: Request) {
  const u = getAuthUser(req.headers.authorization);
  if (!u) throw new Refusal(401, "Ruxsat yo'q");
  return { id: String(u["id"]), name: String(u["full_name"] ?? "Foydalanuvchi"), role: String(u["role"] ?? "student") };
}

function requireAdmin(req: Request): void {
  if (currentUser(req).role !== "admin") throw new Refusal(403, "Faqat admin uchun");
}

function messageText(req: Request): string {
  const text = String((req.body as { message?: unknown } | undefined)?.message ?? "").trim();
  if (!text) throw new Refusal(400, "Xabar bo'sh bo'lmasligi kerak");
  return text;
}

/** Suhbatni qaytaradi va qarshi tomon xabarlarini o'qilgan deb belgilaydi. */
async function readChat(userId: string, reader: "admin" | "user") {
  const rows = await query(`SELECT ${MESSAGE_COLUMNS} FROM support_messages WHERE user_id = $1 ORDER BY support_messages.created_at`, [userId]);
  await query(
    "UPDATE support_messages SET is_read = TRUE WHERE user_id = $1 AND is_from_admin = $2 AND is_read = FALSE",
    [userId, reader === "user"]
  );
  return rows;
}

function addMessage(userId: string, name: string, role: string, message: string, fromAdmin: boolean) {
  return queryOne<{ id: string; created_at: string }>(
    `INSERT INTO support_messages (user_id, user_name, user_role, message, is_from_admin)
     VALUES ($1, $2, $3, $4, $5) RETURNING id, ${isoUtc("created_at")} AS created_at`,
    [userId, name, role, message, fromAdmin]
  );
}

// ─── Foydalanuvchi ───────────────────────────────────────────────────────────
router.get("/support/messages", async (req, res): Promise<void> => {
  try {
    res.json(await readChat(currentUser(req).id, "user"));
  } catch (err) {
    replyError(res, err);
  }
});

router.post("/support/messages", async (req, res): Promise<void> => {
  try {
    const u = currentUser(req);
    res.json({ ok: true, ...(await addMessage(u.id, u.name, u.role, messageText(req), false)) });
  } catch (err) {
    replyError(res, err);
  }
});

// Menyudagi son: adminga hamma suhbatdagi, boshqalarga o'ziga kelgan o'qilmagan xabarlar
router.get("/support/unread", async (req, res): Promise<void> => {
  if (!getAuthUser(req.headers.authorization)) { res.json({ count: 0 }); return; }
  try {
    const u = currentUser(req);
    const isAdmin = u.role === "admin";
    const row = await queryOne<{ count: number }>(
      `SELECT COUNT(*)::int AS count FROM support_messages
        WHERE is_read = FALSE AND is_from_admin = NOT $1::boolean AND ($1::boolean OR user_id = $2)`,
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
    res.json(await query(
      `SELECT c.user_id, c.user_name, c.user_role, c.last_message, ${isoUtc("c.last_at")} AS last_time,
              (SELECT COUNT(*)::int FROM support_messages m
                WHERE m.user_id = c.user_id AND m.is_from_admin = FALSE AND m.is_read = FALSE) AS unread_count
         FROM (SELECT DISTINCT ON (user_id) user_id, user_name, user_role, message AS last_message, created_at AS last_at
                 FROM support_messages ORDER BY user_id, created_at DESC) c
        ORDER BY c.last_at DESC`
    ));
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
    res.json({ ok: true, ...(await addMessage(userId, person.user_name, person.user_role, message, true)) });
  } catch (err) {
    replyError(res, err);
  }
});

export default router;
