// Yordam suhbati: sayt va Telegram bot bitta jadvalga (support_messages) yozadi.
import { query, queryOne } from "../../lib/db.js";
import { isoUtc } from "../../lib/iso-utc.js";
import { esc, isRealTelegramId, sendToChat } from "../../lib/tg-shared.js";

export function addSupportMessage(userId: string, name: string, role: string, message: string, fromAdmin: boolean) {
  return queryOne<{ id: string; created_at: string }>(
    `INSERT INTO support_messages (user_id, user_name, user_role, message, is_from_admin)
     VALUES ($1, $2, $3, $4, $5) RETURNING id, ${isoUtc("created_at")} AS created_at`,
    [userId, name, role, message, fromAdmin]
  );
}

// Hisobi ulanmagan odamning suhbati: user_id = "tg:<Telegram ID>"
export const GUEST_ROLE = "guest";
export const guestId = (tgId: number): string => `tg:${tgId}`;
const guestTelegramId = (userId: string): number | null => (/^tg:\d+$/.test(userId) ? Number(userId.slice(3)) : null);

/** Bot o'zi bergan javob suhbatda shu belgi bilan turadi */
export const AUTO_MARK = "🤖 Avtomatik javob";

// Oxirgi so'z odamda qolgan suhbatlar
const WAITING = `
  SELECT m.user_id, m.user_name, m.message, m.created_at,
         CASE WHEN m.user_id ~ '^tg:[0-9]+$' THEN substr(m.user_id, 4)::bigint ELSE COALESCE(u.telegram_id, s.telegram_id) END AS telegram_id
    FROM (SELECT DISTINCT ON (user_id) user_id, user_name, message, is_from_admin, created_at
            FROM support_messages ORDER BY user_id, created_at DESC) m
    LEFT JOIN users u ON u.id::text = m.user_id
    LEFT JOIN staff s ON s.id::text = m.user_id
   WHERE NOT m.is_from_admin`;

/** Javob kutayotganlar: eng uzoq kutgani birinchi */
export function unansweredChats(limit: number) {
  return query<{ user_id: string; user_name: string; message: string; telegram_id: number | null }>(
    `SELECT user_id, user_name, message, telegram_id FROM (${WAITING}) w ORDER BY created_at LIMIT $1`, [limit]);
}

export async function unansweredCount(): Promise<{ n: number; hours: number }> {
  const row = await queryOne<{ n: number; hours: number }>(
    `SELECT COUNT(*)::int AS n, COALESCE(FLOOR(EXTRACT(EPOCH FROM NOW() - MIN(created_at)) / 3600), 0)::int AS hours FROM (${WAITING}) w`);
  return row ?? { n: 0, hours: 0 };
}

export async function chatName(userId: string): Promise<string | undefined> {
  return (await queryOne<{ user_name: string }>(
    "SELECT user_name FROM support_messages WHERE user_id = $1 ORDER BY created_at DESC LIMIT 1", [userId]))?.user_name;
}

/** Shu suhbatda oxirgi so'z odamdami? */
export async function isWaiting(userId: string): Promise<boolean> {
  const row = await queryOne<{ is_from_admin: boolean }>(
    "SELECT is_from_admin FROM support_messages WHERE user_id = $1 ORDER BY created_at DESC LIMIT 1", [userId]);
  return row?.is_from_admin === false;
}

export const supportReplyText = (reply: string): string => `📬 <b>Yordam xizmati javobi:</b>\n\n${esc(reply)}`;
export const REPLY_AGAIN = { reply_markup: { inline_keyboard: [[{ text: "✍️ Yana yozish", callback_data: "support_ask" }]] } };

/** Admin saytda javob berdi: odamning Telegrami ma'lum bo'lsa, o'sha yerga ham yuboramiz */
export async function sendReplyToTelegram(userId: string, reply: string): Promise<void> {
  const tgId = guestTelegramId(userId) ?? (await queryOne<{ telegram_id: number | null }>(
    `SELECT telegram_id FROM users WHERE id::text = $1
     UNION ALL SELECT telegram_id FROM staff WHERE id::text = $1 LIMIT 1`, [userId]))?.telegram_id;
  if (tgId && isRealTelegramId(tgId)) await sendToChat(Number(tgId), supportReplyText(reply), REPLY_AGAIN);
}
