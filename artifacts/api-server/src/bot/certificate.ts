// /sertifikat: hisobi ulangan odamga sertifikat rasmi
import { InlineKeyboard, InputFile, type Bot } from "grammy";
import { generateCertificatePNG, todayUzDate } from "../lib/certificate-generator.js";
import { queryOne } from "../lib/db.js";
import { logger } from "../lib/logger.js";
import { esc } from "../lib/tg-shared.js";
import { payloadByTelegram } from "../modules/auth/account.js";

export function registerCertificate(bot: Bot, websiteUrl: string): void {
  bot.command("sertifikat", async (ctx) => {
    if (!ctx.from) return;
    const person = await payloadByTelegram(ctx.from.id, 0);
    if (!person) {
      await ctx.reply("❌ Akkauntingiz topilmadi.\n\n/start yuborib, saytga ID bilan kiring va Telegramni ulang.");
      return;
    }
    const wait = await ctx.reply("⏳ Sertifikat tayyorlanmoqda...");
    try {
      const date = todayUzDate();
      const row = await queryOne<{ nom: string }>("SELECT nom FROM maktablar WHERE id = $1", [person.maktab_id ?? 3]);
      const school = `Toshloq tumani ${row?.nom ?? "3-maktab"}`;
      const png = await generateCertificatePNG({
        fullName: person.full_name, role: person.role, date, school,
        className: person.role === "student" ? person.class_name ?? undefined : undefined,
        subjects: "subjects" in person ? person.subjects : undefined,
      });
      await ctx.replyWithPhoto(new InputFile(png, "sertifikat.png"), {
        caption: `🎓 <b>${esc(person.full_name)}</b> — Sertifikat\n\n🏫 ${esc(school)}\n📅 ${date}`,
        parse_mode: "HTML",
        reply_markup: new InlineKeyboard().url("🌐 Platforma", `${websiteUrl}/certificate`),
      });
    } catch (err) {
      logger.error({ err }, "Sertifikat yaratishda xatolik");
      await ctx.reply("❌ Sertifikat yaratishda xatolik. Qayta urinib ko'ring.");
    }
    await ctx.api.deleteMessage(ctx.chat.id, wait.message_id).catch(() => {});
  });
}
