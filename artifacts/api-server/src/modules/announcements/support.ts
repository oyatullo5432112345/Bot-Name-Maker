// Yordam suhbati: sayt va Telegram bot bitta jadvalga (support_messages) yozadi.
import { queryOne } from "../../lib/db.js";
import { isoUtc } from "../../lib/iso-utc.js";
import { esc, isRealTelegramId, sendToChat } from "../../lib/tg-shared.js";

export function addSupportMessage(userId: string, name: string, role: string, message: string, fromAdmin: boolean) {
  return queryOne<{ id: string; created_at: string }>(
    `INSERT INTO support_messages (user_id, user_name, user_role, message, is_from_admin)
     VALUES ($1, $2, $3, $4, $5) RETURNING id, ${isoUtc("created_at")} AS created_at`,
    [userId, name, role, message, fromAdmin]
  );
}

export const supportReplyText = (reply: string): string => `📬 <b>Admin javobi:</b>\n\n${esc(reply)}`;

/** Admin saytda javob berdi: odamning Telegrami ulangan bo'lsa, o'sha yerga ham yuboramiz */
export async function sendReplyToTelegram(userId: string, reply: string): Promise<void> {
  const person = await queryOne<{ telegram_id: number | null }>(
    `SELECT telegram_id FROM users WHERE id::text = $1
     UNION ALL SELECT telegram_id FROM staff WHERE id::text = $1 LIMIT 1`, [userId]);
  if (person?.telegram_id && isRealTelegramId(person.telegram_id)) await sendToChat(Number(person.telegram_id), supportReplyText(reply));
}
