// Sinf guruhlari va kanallar: ulash, sozlash, guruh buyruqlari.
import { IS_HEAD } from "../modules/staff/class-teacher.js";
import { InlineKeyboard, type Composer, type Context } from "grammy";
import { query, queryOne } from "../lib/db.js";
import {
  DAY_NAMES_UZ, chatKochdi, esc, getLinkedChat, linkChat, nextSchoolDay, sendToChat, unlinkChat, updateChatSettings, uzDay,
  type ChatPurpose, type LinkedChat,
} from "../lib/tg-shared.js";
import { Refusal } from "../lib/reply-error.js";
import { logger } from "../lib/logger.js";
import { guruhIdlarTayyor, idlarYubor, yuborildiAyt } from "../modules/students/guruh-idlar.js";
import { makeChannelMandatory, takenByOtherSchool } from "./channels.js";
import { topListText, weeklyTop } from "./rating.js";
import { classTimetableText } from "./timetable.js";
import {
  ADMIN_ID, canUseClass, classesFor, classesOfSchool, isManagement, isStaffLike, sameSchool, staffName, whoIs,
  type ClassRef, type Who,
} from "./who.js";

function normClass(s: string): string {
  return s.toLowerCase().replace(/[\s\-–_"'«».]/g, "").replace(/sinf$/, "");
}

// Guruhda "anonim admin" bo'lib yozilsa, Telegram botga haqiqiy odamni emas,
// @GroupAnonymousBot ni ko'rsatadi. Bunday xabar faqat guruh adminidan keladi.
const ANON_ADMIN_BOT_ID = 1087968824;

function isAnonymousAdmin(ctx: Context): boolean {
  return ctx.from?.id === ANON_ADMIN_BOT_ID || (!!ctx.senderChat && ctx.senderChat.id === ctx.chat?.id);
}

export interface GroupAuth {
  ok: boolean;           // guruhni boshqarishga ruxsat bormi
  who: Who | null;       // platformadagi akkaunt (bo'lsa)
  staff: boolean;        // platforma o'qituvchisi / rahbari
  groupAdmin: boolean;   // Telegram guruhining admini yoki egasi
  anonymous: boolean;
  name: string;
}

/** Guruhda kim yozyapti: platforma o'qituvchisi yoki guruh admini/egasi (anonim ham) */
export async function groupAuth(ctx: Context): Promise<GroupAuth> {
  const none: GroupAuth = { ok: false, who: null, staff: false, groupAdmin: false, anonymous: false, name: "" };
  const chat = ctx.chat;
  if (!chat || chat.type === "private") return none;
  if (isAnonymousAdmin(ctx)) {
    return { ok: true, who: null, staff: false, groupAdmin: true, anonymous: true, name: "Guruh admini" };
  }
  if (!ctx.from) return none;
  const who = await whoIs(ctx.from.id);
  let groupAdmin = false;
  try {
    const m = await ctx.api.getChatMember(chat.id, ctx.from.id);
    groupAdmin = m.status === "creator" || m.status === "administrator";
  } catch { /* bot a'zolarni ko'ra olmasa — faqat platforma roli hisoblanadi */ }
  // Boshqa maktab xodimi bu guruhda oddiy a'zo
  const linked = await getLinkedChat(chat.id);
  const staff = isStaffLike(who) && (!linked || sameSchool(who, linked.maktab_id));
  const tgName = [ctx.from.first_name, ctx.from.last_name].filter(Boolean).join(" ");
  return {
    ok: staff || groupAdmin,
    who,
    staff,
    groupAdmin,
    anonymous: false,
    name: staff && who ? staffName(who) : tgName,
  };
}

/** Sinf tugmalari ro'yxatidan klaviatura (g:bind) */
function classKbFrom(list: ClassRef[], withSchool = false): InlineKeyboard {
  const kb = new InlineKeyboard();
  list.slice(0, 60).forEach((c, i) => {
    kb.text(withSchool ? `${c.name} · ${c.school}` : c.name, `g:bind:${c.id}`);
    if (withSchool || i % 4 === 3) kb.row();
  });
  return kb;
}

/** Guruhni ulash uchun tanlov klaviaturasi.
 *  Bir nechta maktab bo'lsa — AVVAL maktab tanlanadi (g:sch), keyin shu maktab sinflari.
 *  Shunda turli maktablarning bir xil nomli sinflari (8-A) chalkashmaydi. */
async function classPicker(auth: GroupAuth): Promise<InlineKeyboard | null> {
  // Maktab xodimi — faqat o'z maktabi sinflari, to'g'ridan-to'g'ri
  if (!auth.groupAdmin && auth.who && auth.who.maktab_id !== null) {
    const mine = await classesFor(auth.who);
    return mine.length ? classKbFrom(mine) : null;
  }
  // Maktablar sonini MAKTABLAR jadvalidan olamiz (sinflarning maktab_id si bo'yicha emas).
  // Shunda 2+ maktab bo'lsa — sinflar qanday taqsimlangandan qat'i nazar, avval maktab so'raladi.
  const schoolRows = await query<{ id: number; nom: string }>(
    "SELECT id, nom FROM maktablar WHERE deleted_at IS NULL ORDER BY nom"
  ).catch(() => [] as { id: number; nom: string }[]);
  if (schoolRows.length >= 2) {
    const kb = new InlineKeyboard();
    schoolRows.forEach((s, i) => { kb.text(`🏫 ${s.nom || `${s.id}-maktab`}`, `g:sch:${s.id}`); if (i % 2 === 1) kb.row(); });
    return kb;
  }
  // Bitta (yoki nol) maktab — to'g'ridan-to'g'ri sinflar
  const all = await classesOfSchool(null);
  return all.length ? classKbFrom(all) : null;
}

const NO_CLASSES_TEXT =
  "Saytda hali birorta sinf yaratilmagan. Admin saytga kirib, <b>Sinflar</b> bo'limida sinf qo'shsin, keyin /boglash yozing.";

export function registerGroup(group: Composer<Context>): void {
  // Bot guruh/kanalga qo'shildi yoki chiqarildi
  group.on("my_chat_member", async (ctx) => {
    const upd = ctx.myChatMember;
    const chat = upd.chat;
    const newStatus = upd.new_chat_member.status;
    const oldStatus = upd.old_chat_member.status;
    const title = "title" in chat && chat.title ? chat.title : String(chat.id);

    if (newStatus === "left" || newStatus === "kicked") {
      await unlinkChat(chat.id).catch(() => {});
      return;
    }
    const wasOut = oldStatus === "left" || oldStatus === "kicked";

    if (chat.type === "channel") {
      if (newStatus !== "administrator") return;
      const adder = upd.from?.id ?? 0;
      const who = adder ? await whoIs(adder) : null;
      // Rahbariyat yoki admin qo'shgan bo'lsa — DARHOL maktab kanali qilib ulaymiz
      // va majburiy a'zolik qilamiz (tugma yo'qolib qolmasin — ko'p odam shunda uzilib qolardi).
      if (isManagement(who)) {
        if (await takenByOtherSchool(who, chat.id)) return;
        await linkChat({ chatId: chat.id, chatType: chat.type, title, purpose: "school", linkedBy: adder }).catch(() => {});
        await makeChannelMandatory(ctx.api, chat.id, title, who).catch(() => {});
        if (adder) {
          await ctx.api
            .sendMessage(
              adder,
              `✅ <b>${esc(title)}</b> maktab kanali sifatida <b>ulandi</b> va <b>MAJBURIY a'zolik</b> qilib belgilandi.\n\nTekshirish: /majburiy`,
              { parse_mode: "HTML" }
            )
            .catch(() => {});
        }
        return;
      }
      // Qo'shgan odam tanilmadi — super-adminga tasdiqlash tugmasini yuboramiz
      if (ADMIN_ID) {
        await ctx.api
          .sendMessage(
            ADMIN_ID,
            `📢 Bot <b>${esc(title)}</b> kanaliga admin qilindi.\n\nUni maktab kanali sifatida ulaymi? Ulansa, saytdagi e'lonlar shu kanalga chiqadi va u majburiy a'zolik bo'ladi.`,
            {
              parse_mode: "HTML",
              reply_markup: new InlineKeyboard().text("🏫 Ha, maktab kanali", `f:lnk:school:${chat.id}`).row().text("❌ Yo'q", "f:noop"),
            }
          )
          .catch(() => {});
      }
      return;
    }

    // Guruhga qo'shildi yoki admin qilindi — ulanmagan bo'lsa, darhol sinf so'raymiz
    const promoted = newStatus === "administrator" && oldStatus !== "administrator";
    if (!wasOut && !promoted) return;
    if (await getLinkedChat(chat.id)) return;
    const kb = await classPicker({ ok: true, who: null, staff: false, groupAdmin: true, anonymous: false, name: "" });
    await ctx.reply(
      `👋 Assalomu alaykum! Men maktab platformasi botiman.\n\n` +
        (kb
          ? `<b>Bu guruh qaysi sinfniki?</b> Guruh admini yoki o'qituvchi tanlasin — avval maktab, so'ng sinf 👇`
          : NO_CLASSES_TEXT) +
        `\n\nUlangandan keyin: har kuni ertalab dars jadvali 📅, tug'ilgan kun tabriklari 🎂, haftalik reyting 🏆, o'qituvchi xabarlari ✉️ va 🎮 "Bilimlar jangi" o'yini.`,
      { parse_mode: "HTML", reply_markup: kb ?? undefined }
    ).catch(() => {});
  });

  // Supergroup'ga aylanganda chat ID o'zgaradi
  group.on("message:migrate_to_chat_id", async (ctx) => {
    const newId = ctx.message.migrate_to_chat_id;
    await chatKochdi(ctx.chat.id, newId);
  });

  // Guruhga yangi a'zo qo'shildi — botga ulanish havolasi
  group.on("message:new_chat_members", async (ctx) => {
    const linked = await getLinkedChat(ctx.chat.id);
    if (!linked || linked.purpose !== "class") return;
    const people = ctx.message.new_chat_members.filter((m) => !m.is_bot);
    if (people.length === 0) return;
    const names = people.map((p) => esc(p.first_name)).join(", ");
    await ctx.reply(
      `👋 Xush kelibsiz, ${names}!\n\nBaholaringiz, davomat va dars jadvalini shaxsiy xabarda olish uchun botga ulaning 👇`,
      {
        parse_mode: "HTML",
        reply_markup: new InlineKeyboard().url("🤖 Botga ulanish", `https://t.me/${ctx.me.username}?start=sinf`),
      }
    ).catch(() => {});
  });

  group.command(["start", "yordam", "help"], async (ctx) => {
    const linked = await getLinkedChat(ctx.chat.id);
    const status = linked
      ? `✅ Bu guruh ulangan: <b>${linked.purpose === "class" ? "sinf guruhi" : linked.purpose === "school" ? "maktab guruhi" : linked.purpose === "tuman" ? "tuman davomat guruhi" : "ustozlar guruhi"}</b>`
      : "⚪ Bu guruh hali ulanmagan. Guruh admini yoki o'qituvchi /boglash yozsin.";
    await ctx.reply(
      `${status}\n\n/jadval — bugungi darslar\n/reyting — haftalik reyting\n/natija — o'yindagi hisob\n/oyin, /boglash, /uzish, /sozlamalar — guruh adminlari va o'qituvchilar uchun`,
      {
        parse_mode: "HTML",
        reply_markup: new InlineKeyboard().url("🤖 Shaxsiy botga o'tish", `https://t.me/${ctx.me.username}?start=grp`),
      }
    );
  });

  group.command("boglash", async (ctx) => {
    const auth = await groupAuth(ctx);
    if (!auth.ok) {
      await ctx.reply("⛔ Guruhni faqat shu guruhning admini (yoki egasi) yoki maktab o'qituvchisi ulay oladi.");
      return;
    }
    const title = "title" in ctx.chat && ctx.chat.title ? ctx.chat.title : String(ctx.chat.id);
    const arg = (typeof ctx.match === "string" ? ctx.match : "").trim();
    const a = normClass(arg);
    const by = ctx.from && !auth.anonymous ? ctx.from.id : null;

    // #7: butun tuman uchun yagona "kunlik davomat" guruhi — barcha maktablarning
    //     kunlik Face ID davomati (08:00 / 10:00 / 14:30 va hisobot fayli) shu guruhga tushadi.
    const argLow = arg.toLowerCase().replace(/\s+/g, "");
    if (argLow === "tuman" || argLow === "davomat" || argLow === "tumandavomat") {
      if (!(auth.groupAdmin || isManagement(auth.who))) {
        await ctx.reply("⛔ Tuman davomat guruhini faqat guruh admini yoki maktab rahbariyati ulay oladi.");
        return;
      }
      await linkChat({ chatId: ctx.chat.id, chatType: ctx.chat.type, title, purpose: "tuman", linkedBy: by });
      await ctx.reply(
        "✅ Guruh <b>tuman kunlik davomat guruhi</b> sifatida ulandi.\n\n" +
        "Barcha maktablarning kunlik Face ID davomati (08:00 / 10:00 / 14:30 xulosalari va hisobot fayli) shu guruhga avtomatik, maktab nomi bilan tushadi.",
        { parse_mode: "HTML" }
      );
      await notifyLinked(ctx, title, "tuman davomat guruhi", null, auth);
      return;
    }

    // Maktab / ustozlar guruhi — ichki e'lonlar keladi, shuning uchun faqat maktab xodimi
    if (a === "maktab" || a === "ustozlar" || a === "oqituvchilar" || a === "o'qituvchilar") {
      const purpose: ChatPurpose = a === "maktab" ? "school" : "teachers";
      const allowed = purpose === "school" ? isManagement(auth.who) : auth.staff;
      if (!allowed) {
        await ctx.reply("⛔ Maktab/ustozlar guruhini faqat botga ulangan maktab xodimi ulay oladi (ichki e'lonlar keladi).");
        return;
      }
      await linkChat({ chatId: ctx.chat.id, chatType: ctx.chat.type, title, purpose, linkedBy: by });
      await ctx.reply(`✅ Guruh <b>${purpose === "school" ? "maktab umumiy guruhi" : "ustozlar guruhi"}</b> sifatida ulandi.`, { parse_mode: "HTML" });
      await notifyLinked(ctx, title, purpose === "school" ? "maktab guruhi" : "ustozlar guruhi", null, auth);
      return;
    }

    let classId: string | null = null;
    if (a) {
      const mine = auth.who?.maktab_id ?? null;
      const all = await classesOfSchool(auth.staff ? mine : null);
      if (all.length === 0) { await ctx.reply(NO_CLASSES_TEXT, { parse_mode: "HTML" }); return; }
      const found = all.filter((c) => normClass(c.name) === a);
      if (found.length === 0) {
        const kb = await classPicker(auth);
        await ctx.reply(`❌ "${esc(arg)}" sinfi topilmadi. Ro'yxatdan tanlang 👇`, { parse_mode: "HTML", reply_markup: kb ?? undefined });
        return;
      }
      if (found.length > 1) {
        await ctx.reply(`"${esc(arg)}" sinfi bir nechta maktabda bor. Qaysi biri? 👇`, { parse_mode: "HTML", reply_markup: classKbFrom(found, true) });
        return;
      }
      classId = found[0]!.id;
    } else if (!auth.groupAdmin && auth.who?.kind === "staff" && auth.who.class_id) {
      classId = auth.who.class_id;
    }

    if (!classId) {
      const kb = await classPicker(auth);
      if (!kb) { await ctx.reply(NO_CLASSES_TEXT, { parse_mode: "HTML" }); return; }
      await ctx.reply("<b>Bu guruh qaysi sinfniki?</b> Tanlang (avval maktab, so'ng sinf) 👇", { parse_mode: "HTML", reply_markup: kb });
      return;
    }
    if (!(await mayBindClass(auth, classId))) { await ctx.reply("⛔ Bu sinf sizga biriktirilmagan."); return; }
    await bindClass(ctx, classId, title, auth);
  });

  group.callbackQuery(/^g:bind:(.+)$/, async (ctx) => {
    const auth = await groupAuth(ctx);
    const classId = ctx.match[1]!;
    if (!auth.ok || !(await mayBindClass(auth, classId))) {
      await ctx.answerCallbackQuery({ text: "⛔ Faqat guruh admini yoki shu sinf o'qituvchisi tanlay oladi", show_alert: true });
      return;
    }
    await ctx.answerCallbackQuery("✅");
    await ctx.deleteMessage().catch(() => {});
    const title = ctx.chat && "title" in ctx.chat && ctx.chat.title ? ctx.chat.title : "";
    await bindClass(ctx, classId, title, auth);
  });

  // Maktab tanlandi → shu maktab sinflari ko'rsatiladi
  group.callbackQuery(/^g:sch:(\d+)$/, async (ctx) => {
    const mid = Number(ctx.match[1]);
    await ctx.answerCallbackQuery().catch(() => {});
    const classes = await classesOfSchool(mid);
    if (classes.length === 0) {
      await ctx.editMessageText(
        "Bu maktabda hali sinf yo'q (yoki sinflar boshqa maktabga biriktirilgan). Saytda <b>Sinflar</b> bo'limida shu maktabga sinf qo'shing.",
        { parse_mode: "HTML", reply_markup: new InlineKeyboard().text("⬅️ Boshqa maktab", "g:schback") }
      ).catch(() => {});
      return;
    }
    const kb = classKbFrom(classes);
    kb.row().text("⬅️ Boshqa maktab", "g:schback");
    await ctx.editMessageText("<b>Qaysi sinf?</b> Tanlang 👇", { parse_mode: "HTML", reply_markup: kb })
      .catch(async () => { await ctx.editMessageReplyMarkup({ reply_markup: kb }).catch(() => {}); });
  });

  // "Boshqa maktab" → maktab tanlashga qaytish
  group.callbackQuery("g:schback", async (ctx) => {
    const kb = await classPicker({ ok: true, who: null, staff: false, groupAdmin: true, anonymous: false, name: "" });
    await ctx.answerCallbackQuery().catch(() => {});
    if (!kb) { await ctx.editMessageText(NO_CLASSES_TEXT, { parse_mode: "HTML" }).catch(() => {}); return; }
    await ctx.editMessageText("<b>Bu guruh qaysi maktabniki?</b> Tanlang 👇", { parse_mode: "HTML", reply_markup: kb })
      .catch(async () => { await ctx.editMessageReplyMarkup({ reply_markup: kb }).catch(() => {}); });
  });

  group.command("uzish", async (ctx) => {
    const auth = await groupAuth(ctx);
    if (!auth.ok) { await ctx.reply("⛔ Faqat guruh admini yoki o'qituvchi."); return; }
    await unlinkChat(ctx.chat.id);
    await ctx.reply("✅ Guruh platformadan uzildi. Avtomatik xabarlar endi kelmaydi. Qayta ulash: /boglash");
  });

  group.command("jadval", async (ctx) => {
    const linked = await getLinkedChat(ctx.chat.id);
    if (!linked?.class_id) { await ctx.reply("Bu guruh sinfga ulanmagan. O'qituvchi /boglash yozsin."); return; }
    const cls = await queryOne<{ name: string }>("SELECT name FROM classes WHERE id = $1", [linked.class_id]);
    const d = uzDay();
    const text = await classTimetableText(linked.class_id, cls?.name ?? "", d);
    await ctx.reply(text, {
      parse_mode: "HTML",
      reply_markup: new InlineKeyboard().text(`➡️ ${DAY_NAMES_UZ[nextSchoolDay(d)]}`, `g:tt:${nextSchoolDay(d)}`),
    });
  });

  group.callbackQuery(/^g:tt:(\d)$/, async (ctx) => {
    await ctx.answerCallbackQuery();
    if (!ctx.chat) return;
    const linked = await getLinkedChat(ctx.chat.id);
    if (!linked?.class_id) return;
    const cls = await queryOne<{ name: string }>("SELECT name FROM classes WHERE id = $1", [linked.class_id]);
    const d = Number(ctx.match[1]);
    const text = await classTimetableText(linked.class_id, cls?.name ?? "", d);
    await ctx.editMessageText(text, {
      parse_mode: "HTML",
      reply_markup: new InlineKeyboard().text(`➡️ ${DAY_NAMES_UZ[nextSchoolDay(d)]}`, `g:tt:${nextSchoolDay(d)}`),
    }).catch(() => {});
  });

  group.command("reyting", async (ctx) => {
    const linked = await getLinkedChat(ctx.chat.id);
    if (linked?.class_id) {
      const cls = await queryOne<{ name: string }>("SELECT name FROM classes WHERE id = $1", [linked.class_id]);
      const rows = await weeklyTop(linked.maktab_id, cls?.name ?? "", 10);
      await ctx.reply(
        `🏆 <b>${esc(cls?.name ?? "")} — haftalik TOP-10</b>\n\n` + (rows.length ? topListText(rows, false) : "Bu hafta hali baho qo'yilmagan."),
        { parse_mode: "HTML" }
      );
      return;
    }
    if (!linked) { await ctx.reply("Bu guruh ulanmagan. O'qituvchi /boglash yozsin."); return; }
    const rows = await weeklyTop(linked.purpose === "tuman" ? null : linked.maktab_id, null, 10);
    await ctx.reply(`🏆 <b>${linked.purpose === "tuman" ? "Tuman" : "Maktab"} — haftalik TOP-10</b>\n\n` + (rows.length ? topListText(rows, true) : "Bu hafta hali baho qo'yilmagan."), {
      parse_mode: "HTML",
    });
  });

  const settingsKb = (s: LinkedChat["settings"]) => {
    const on = (v: boolean | undefined) => (v === false ? "⚪" : "✅");
    return new InlineKeyboard()
      .text(`${on(s.morning_schedule)} Ertalabki dars jadvali`, "g:set:morning_schedule").row()
      .text(`${on(s.birthdays)} Tug'ilgan kun tabriklari`, "g:set:birthdays").row()
      .text(`${on(s.weekly_top)} Haftalik reyting (shanba)`, "g:set:weekly_top");
  };

  group.command("sozlamalar", async (ctx) => {
    const auth = await groupAuth(ctx);
    if (!auth.ok) { await ctx.reply("⛔ Faqat guruh admini yoki o'qituvchi."); return; }
    const linked = await getLinkedChat(ctx.chat.id);
    if (!linked) { await ctx.reply("Avval guruhni ulang: /boglash"); return; }
    await ctx.reply("⚙️ <b>Avtomatik xabarlar</b>\nYoqish/o'chirish uchun bosing:", { parse_mode: "HTML", reply_markup: settingsKb(linked.settings ?? {}) });
  });

  group.callbackQuery(/^g:set:(morning_schedule|birthdays|weekly_top)$/, async (ctx) => {
    const auth = await groupAuth(ctx);
    if (!auth.ok || !ctx.chat) { await ctx.answerCallbackQuery({ text: "⛔ Faqat guruh admini yoki o'qituvchi", show_alert: true }); return; }
    const linked = await getLinkedChat(ctx.chat.id);
    if (!linked) { await ctx.answerCallbackQuery(); return; }
    const key = ctx.match[1] as "morning_schedule" | "birthdays" | "weekly_top";
    const cur = (linked.settings ?? {})[key] !== false;
    await updateChatSettings(ctx.chat.id, { [key]: !cur });
    await ctx.answerCallbackQuery(cur ? "O'chirildi" : "Yoqildi");
    await ctx.editMessageReplyMarkup({ reply_markup: settingsKb({ ...(linked.settings ?? {}), [key]: !cur }) }).catch(() => {});
  });

  // Qolgan barcha guruh xabarlari — e'tiborsiz (spam qilmaymiz)
}

async function mayBindClass(auth: GroupAuth, classId: string): Promise<boolean> {
  if (auth.groupAdmin) return true;
  return !!auth.who && (await canUseClass(auth.who, classId));
}

/** Maktab adminiga va sinf rahbariga: "guruh ulandi" + ✖️ Uzish tugmasi (nazorat uchun) */
async function notifyLinked(ctx: Context, title: string, target: string, classId: string | null, auth: GroupAuth, idKutmoqda = false): Promise<void> {
  if (!ctx.chat) return;
  const chatId = ctx.chat.id;
  const byWho = auth.staff ? `${esc(auth.name)} (o'qituvchi)` : auth.anonymous ? "anonim guruh admini" : `${esc(auth.name)} (guruh admini)`;
  const text = `🔗 <b>Guruh ulandi</b>\n\n👥 «${esc(title)}» → <b>${esc(target)}</b>\n👤 Ulagan: ${byWho}\n\nNotanish guruh bo'lsa — uzib qo'ying.` +
    (idKutmoqda ? `\n\n🔑 Bu haqiqatan ham shu sinfning guruhi bo'lsa, o'quvchilar ID ro'yxatini yuboring.` : "");
  const kb = { inline_keyboard: [...(idKutmoqda ? [[{ text: "🔑 ID'larni guruhga yuborish", callback_data: `f:idl:${chatId}` }]] : []), [{ text: "✖️ Uzish", callback_data: `f:unl:${chatId}` }]] };
  const targets = new Set<number>();
  if (ADMIN_ID > 0) targets.add(ADMIN_ID);
  if (classId) {
    const heads = await query<{ telegram_id: number }>(
      `SELECT s.telegram_id FROM classes c JOIN staff s ON ${IS_HEAD} WHERE c.id = $1 AND s.telegram_id IS NOT NULL`,
      [classId]
    ).catch(() => [] as { telegram_id: number }[]);
    heads.forEach((h) => targets.add(Number(h.telegram_id)));
  }
  if (ctx.from && !auth.anonymous) targets.delete(ctx.from.id); // o'zi ulagan bo'lsa — o'ziga yubormaymiz
  for (const t of targets) await sendToChat(t, text, { reply_markup: kb });
}

async function bindClass(ctx: Context, classId: string, title: string, auth: GroupAuth): Promise<void> {
  const cls = await queryOne<{ name: string }>("SELECT name FROM classes WHERE id = $1", [classId]);
  if (!cls || !ctx.chat) return;
  const by = ctx.from && !auth.anonymous ? ctx.from.id : null;
  await linkChat({ chatId: ctx.chat.id, chatType: ctx.chat.type, title, purpose: "class", classId, linkedBy: by });
  await ctx.reply(
    `✅ Guruh <b>${esc(cls.name)}</b> sinfiga ulandi!\n\n` +
      `Endi bu yerga avtomatik keladi:\n📅 har kuni 7:05 da dars jadvali\n🎂 tug'ilgan kun tabriklari\n🏆 shanba kuni haftalik reyting\n✉️ o'qituvchilar xabarlari\n\n` +
      `🎮 <b>/oyin</b> — "Bilimlar jangi" o'yinini boshlash\n` +
      `⚙️ /sozlamalar — avtomatik xabarlarni yoqish/o'chirish`,
    {
      parse_mode: "HTML",
      reply_markup: new InlineKeyboard().url("🤖 O'quvchilar: botga ulaning", `https://t.me/${ctx.me.username}?start=sinf`),
    }
  );
  // ID — o'quvchining kaliti. Shu sinf bilan ishlaydigan xodim ulagan bo'lsa ro'yxat darhol ketadi, aks holda tasdiq kutadi
  const chatId = ctx.chat.id;
  const ishonchli = auth.staff && !!auth.who && (await canUseClass(auth.who, classId));
  await guruhIdlarTayyor;
  const bor = await queryOne("SELECT 1 FROM guruh_idlar WHERE chat_id = $1 AND class_id = $2 AND yuborildi IS NOT NULL", [chatId, classId]);
  await notifyLinked(ctx, title, `${cls.name} sinfi`, classId, auth, !ishonchli && !bor);
  if (!ishonchli || bor) return;
  try {
    await yuborildiAyt(chatId, await idlarYubor(chatId), [by]);
  } catch (err) {
    if (!(err instanceof Refusal)) logger.error({ err }, "ID ro'yxati yangi guruhga yuborilmadi");
    if (by) await sendToChat(by, `🔑 ${esc(cls.name)}: ID'lar guruhga yuborilmadi. ${err instanceof Refusal ? esc(err.message) : "Saytda Sinflar bo'limidan qayta yuboring."}`);
  }
}
