// /sertifikat: kursning hamma modulini tugatgan odamga sertifikat rasmi, qolganlarga nechta modul qolgani
import { InputFile, type Bot } from "grammy";
import { logger } from "../lib/logger.js";
import { esc } from "../lib/tg-shared.js";
import { payloadByTelegram } from "../modules/auth/account.js";
import { COURSE_NAMES, courseRoleOf } from "../modules/courses/course.js";
import { MODULLAR } from "../modules/courses/modullar.js";
import { sertifikatFayli, tugatilgan } from "../modules/courses/sertifikat.js";
import { siteButton } from "./menu.js";

export function registerCertificate(bot: Bot): void {
  bot.command("sertifikat", async (ctx) => {
    if (!ctx.from) return;
    const person = await payloadByTelegram(ctx.from.id, 0);
    if (!person) {
      await ctx.reply("❌ Akkauntingiz topilmadi.\n\n/start yuborib, saytga ID bilan kiring va Telegramni ulang.");
      return;
    }
    const rol = courseRoleOf(person.role);
    const u = { login: person.login, fullName: person.full_name, school: person.maktab_id ?? null, course: rol };
    const wait = await ctx.reply("⏳ Sertifikat tayyorlanmoqda...");
    try {
      const s = await sertifikatFayli(u);
      if (s) {
        await ctx.replyWithPhoto(new InputFile(s.rasm, "sertifikat.jpg"), {
          caption: `🎓 <b>${esc(person.full_name)}</b>\n${esc(COURSE_NAMES[rol])} tugatildi\n№ ${s.kod}`,
          parse_mode: "HTML",
          reply_markup: siteButton("🌐 Platforma"),
        });
      } else {
        const jami = MODULLAR[rol].length, tugagan = (await tugatilgan(u.login, rol)).length;
        await ctx.reply(`🎓 Sertifikat hamma modul tugagach beriladi.\n\nSiz ${jami} moduldan ${tugagan} tasini tugatgansiz. Saytda "Onlayn kurs" bo'limini oching.`, { reply_markup: siteButton("📘 Kursni ochish", "/kurs") });
      }
    } catch (err) {
      logger.error({ err }, "Sertifikat yaratishda xatolik");
      await ctx.reply("❌ Sertifikat yaratishda xatolik. Qayta urinib ko'ring.");
    }
    await ctx.api.deleteMessage(ctx.chat.id, wait.message_id).catch(() => {});
  });
}
