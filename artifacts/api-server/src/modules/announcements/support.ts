// Yordam suhbati: sayt va Telegram bot bitta jadvalga (support_messages) yozadi.
import { query, queryOne } from "../../lib/db.js";
import { isoUtc } from "../../lib/iso-utc.js";
import { logger } from "../../lib/logger.js";
import { siteUrl } from "../../lib/site-url.js";
import { esc, isRealTelegramId, sendToChat } from "../../lib/tg-shared.js";

// migrations/055_yordamchi.sql bilan bir xil
export const supportTayyor = query(`ALTER TABLE support_messages
  ADD COLUMN IF NOT EXISTS yordamchi BOOLEAN NOT NULL DEFAULT FALSE,
  ADD COLUMN IF NOT EXISTS mavzu     TEXT    NOT NULL DEFAULT '';
CREATE INDEX IF NOT EXISTS support_messages_yordamchi ON support_messages (created_at DESC) WHERE yordamchi;`)
  .then(() => undefined).catch((err) => logger.error({ err }, "support_messages ustunlarini qo'shishda xato"));

/** Adminga boradigan xabar yoki adminning javobi */
export function addSupportMessage(userId: string, name: string, role: string, message: string, fromAdmin: boolean, mavzu = "") {
  return queryOne<{ id: string; created_at: string }>(
    `INSERT INTO support_messages (user_id, user_name, user_role, message, is_from_admin, mavzu)
     VALUES ($1, $2, $3, $4, $5, $6) RETURNING id, ${isoUtc("created_at")} AS created_at`,
    [userId, name, role, message, fromAdmin, mavzu]
  );
}

// Hisobi ulanmagan odamning suhbati: user_id = "tg:<Telegram ID>"
export const GUEST_ROLE = "guest";
export const guestId = (tgId: number): string => `tg:${tgId}`;
const guestTelegramId = (userId: string): number | null => (/^tg:\d+$/.test(userId) ? Number(userId.slice(3)) : null);

// Adminga yozilgan va oxirgi so'z odamda qolgan suhbatlar. Platforma o'zi javob bergan savollar bunga kirmaydi
const WAITING = `
  SELECT m.user_id, m.user_name, m.message, m.created_at,
         CASE WHEN m.user_id ~ '^tg:[0-9]+$' THEN substr(m.user_id, 4)::bigint ELSE COALESCE(u.telegram_id, s.telegram_id) END AS telegram_id
    FROM (SELECT DISTINCT ON (user_id) user_id, user_name, message, is_from_admin, created_at
            FROM support_messages WHERE NOT yordamchi AND mavzu <> 'xavfli' ORDER BY user_id, created_at DESC) m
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
    "SELECT is_from_admin FROM support_messages WHERE user_id = $1 AND NOT yordamchi AND mavzu <> 'xavfli' ORDER BY created_at DESC LIMIT 1", [userId]);
  return row?.is_from_admin === false;
}

export const supportReplyText = (reply: string): string => `📬 <b>Yordam xizmati javobi:</b>\n\n${esc(reply)}`;
export const REPLY_AGAIN = { reply_markup: { inline_keyboard: [[{ text: "✍️ Yana yozish", callback_data: "support_ask" }]] } };

export async function telegrami(userId: string): Promise<number | null> {
  const tgId = guestTelegramId(userId) ?? (await queryOne<{ telegram_id: number | null }>(
    `SELECT telegram_id FROM users WHERE id::text = $1
     UNION ALL SELECT telegram_id FROM staff WHERE id::text = $1 LIMIT 1`, [userId]))?.telegram_id;
  return tgId && isRealTelegramId(tgId) ? Number(tgId) : null;
}

/** Admin saytda javob berdi: odamning Telegrami ma'lum bo'lsa, o'sha yerga ham yuboramiz */
export async function sendReplyToTelegram(userId: string, reply: string): Promise<void> {
  const tgId = await telegrami(userId);
  if (tgId) await sendToChat(tgId, supportReplyText(reply), REPLY_AGAIN);
}

/** Saytdan adminga yozildi: adminning Telegramiga ham boradi. davomi — javob kutib turib yozilgani, ovozsiz */
export async function adminniOgohla(p: { id: string; name: string }, matn: string, davomi: boolean): Promise<void> {
  const admin = Number(process.env["ADMIN_ID"] ?? "0"), tgId = await telegrami(p.id);
  if (!(admin > 0)) return;
  await sendToChat(admin, `📩 <b>${davomi ? "Suhbat davomi" : "Yangi murojaat"}</b> (saytdan)\n\n👤 <b>${esc(p.name)}</b>\n\n💬 ${esc(matn.slice(0, 3000))}`, {
    disable_notification: davomi,
    reply_markup: { inline_keyboard: [[tgId ? { text: "💬 Javob berish", callback_data: `reply_support:${tgId}` } : { text: "Saytda javob berish", url: `${siteUrl()}/chat` }]] },
  });
}
