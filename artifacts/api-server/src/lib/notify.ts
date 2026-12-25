// Telegram orqali bildirishnoma yuborish — routes (grades, attendance,
// announcements va h.k.) ichidan chaqiriladi. bot.ts'dan mustaqil ishlaydi,
// shuning uchun aylanma import (circular import) muammosi bo'lmaydi.

import { logger } from "./logger.js";
import { tgApi } from "./telegram-api.js";
import { fanRu } from "./fanlar-ru.js";
import { tilda, type Til } from "./til.js";

/**
 * Bitta foydalanuvchiga Telegram xabar yuboradi.
 * Xato bo'lsa (masalan, foydalanuvchi botni bloklagan) — jim o'tkazib yuboradi,
 * asosiy so'rovni (baho qo'yish, davomat belgilash) buzmaydi.
 */
export async function notifyUser(telegramId: number | null | undefined, text: string): Promise<void> {
  if (!tgApi || !telegramId) return;
  try {
    await tgApi.sendMessage(telegramId, text, { parse_mode: "Markdown" });
  } catch (err) {
    logger.warn({ err, telegramId }, "Telegram bildirishnoma yuborilmadi");
  }
}

export function gradeNotificationText(subject: string, grade: number, teacherName?: string, til: Til = "uz"): string {
  const L = tilda(til);
  const emoji = grade >= 5 ? "🌟" : grade >= 4 ? "✅" : grade >= 3 ? "📘" : "⚠️";
  return (
    `${emoji} *${L("Yangi baho", "Новая оценка")}*\n\n` +
    `📚 ${L("Fan", "Предмет")}: ${L(subject, fanRu(subject))}\n` +
    `🔢 ${L("Baho", "Оценка")}: *${grade}*` +
    (teacherName ? `\n👤 ${L("O'qituvchi", "Учитель")}: ${teacherName}` : "")
  );
}

export function attendanceNotificationText(className: string, status: string, date: string): string {
  const statusMap: Record<string, string> = {
    present: "✅ Keldi",
    absent: "❌ Kelmadi",
    late: "⏰ Kech qoldi",
    excused: "📝 Sababli",
  };
  const label = statusMap[status] ?? status;
  return `📋 *Davomat*\n🗓 ${date.split("-").reverse().join(".")}, ${className} sinf\n\n*${label}*`;
}
