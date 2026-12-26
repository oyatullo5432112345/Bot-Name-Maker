// E'LON YUBORISH — faqat GURUHLARGA (sinf va ustozlar guruhi) yoki bitta o'quvchiga.
import { InlineKeyboard, type Composer, type Context } from "grammy";
import { query, queryOne } from "../lib/db.js";
import { logger } from "../lib/logger.js";
import { esc, getLinkedChat, isRealTelegramId, sleep } from "../lib/tg-shared.js";
import { B, MENU_BUTTONS } from "./menu.js";
import { createSessionStore } from "./session-store.js";
import { SINF_TAKLIF, sinfHolatlari, sinfTaklifYubor, type SinfTaklif } from "./sinf-taklif.js";
import { taklifTugmalari, taklifYubor, type Taklif } from "./taklif.js";
import { canUseClass, classesFor, classesOfSchool, isManagement, whoIs, type Who } from "./who.js";

//  Kanal (purpose='school') ga yubormaydi.
//   • Admin: barcha maktablarning barcha guruhlari, bitta maktab, maktab sinfi, o'quvchi
//   • Rahbariyat (direktor/zavuch/MMTB): o'z maktabi — barcha guruhlar, sinf yoki o'quvchi
//   • O'qituvchi/sinf rahbari: o'z sinflari — sinf guruhi yoki o'quvchi

type AnnActor = { who: Who; admin: boolean; mgmt: boolean; mid: number | null };
type AnnTarget =
  | { kind: "all" }
  | { kind: "school"; maktabId: number }
  | { kind: "class"; classId: string; className: string }
  | { kind: "student"; tgId: number; name: string; className: string };
type AnnState =
  | { step: "idle" }
  | { step: "await_msg"; target: AnnTarget }
  | { step: "confirm"; target: AnnTarget; messageId: number; taklif?: Taklif; albom?: { id: string; xabarlar: number[] } }
  | { step: "confirm_sinf"; target: AnnTarget; tur: SinfTaklif };

const annStates = createSessionStore<AnnState>("bot_announce", { step: "idle" });
void annStates.loadAll();
export const getA = (id: number): AnnState => annStates.get(id) ?? { step: "idle" };
export const setA = (id: number, s: AnnState): void => annStates.set(id, s);

async function annActor(tgId: number): Promise<AnnActor | null> {
  const who = await whoIs(tgId);
  if (!who || who.kind === "student" || who.kind === "tuman") return null;
  return { who, admin: who.maktab_id === null, mgmt: isManagement(who), mid: who.maktab_id };
}

const annClasses = (a: AnnActor, mid: number | null) => (a.admin ? classesOfSchool(mid) : classesFor(a.who));
const annCanClass = (a: AnnActor, classId: string) => canUseClass(a.who, classId);

async function annCanStudent(a: AnnActor, tgId: number): Promise<boolean> {
  if (a.admin) return true;
  const u = await queryOne<{ class_name: string; maktab_id: number | null }>(
    "SELECT class_name, maktab_id FROM users WHERE telegram_id = $1", [tgId]);
  if (!u) return false;
  const c = await queryOne<{ id: string }>(
    "SELECT id FROM classes WHERE name = $1 AND maktab_id IS NOT DISTINCT FROM $2", [u.class_name, u.maktab_id]);
  if (!c) return false;
  return annCanClass(a, c.id);
}

async function annCanTarget(a: AnnActor, t: AnnTarget): Promise<boolean> {
  if (t.kind === "all") return a.admin;
  if (t.kind === "school") return a.admin || (a.mgmt && t.maktabId === a.mid);
  if (t.kind === "class") return annCanClass(a, t.classId);
  return annCanStudent(a, t.tgId);
}

// Taklif o'z odamiga boradi: o'quvchilarniki sinf guruhlariga, ustozlarniki ustozlar guruhiga
async function annRecipients(t: AnnTarget, taklif?: Taklif): Promise<{ chats: number[]; students: number[] }> {
  if (t.kind === "student") return { chats: [], students: [t.tgId] };
  if (t.kind === "class") {
    const r = await query<{ chat_id: number }>("SELECT chat_id FROM tg_chats WHERE purpose = 'class' AND class_id = $1", [t.classId]);
    return { chats: r.map((x) => Number(x.chat_id)), students: [] };
  }
  const guruhlar = taklif === "ustoz" ? ["teachers"] : taklif ? ["class"] : ["class", "teachers"];
  if (t.kind === "school") {
    const r = await query<{ chat_id: number }>(
      "SELECT chat_id FROM tg_chats WHERE purpose = ANY($2) AND maktab_id = $1", [t.maktabId, guruhlar]);
    return { chats: r.map((x) => Number(x.chat_id)), students: [] };
  }
  const r = await query<{ chat_id: number }>("SELECT chat_id FROM tg_chats WHERE purpose = ANY($1)", [guruhlar]);
  return { chats: r.map((x) => Number(x.chat_id)), students: [] };
}

/** Sinf guruhlari va sinfi: har guruhga o'z sinfining xabari boradi */
function annSinfChatlari(t: AnnTarget): Promise<{ chat_id: number; class_id: string }[]> {
  if (t.kind === "student") return Promise.resolve([]);
  return query(`SELECT chat_id, class_id::text AS class_id FROM tg_chats WHERE purpose = 'class' AND class_id IS NOT NULL
                  AND ($1::int IS NULL OR maktab_id = $1) AND ($2::text IS NULL OR class_id::text = $2)`,
    [t.kind === "school" ? t.maktabId : null, t.kind === "class" ? t.classId : null]);
}

async function annLabel(t: AnnTarget, taklif?: Taklif): Promise<string> {
  const guruh = taklif === "ustoz" ? "ustozlar guruhi" : taklif ? "sinf guruhlari" : "barcha guruhlari";
  if (t.kind === "all") return `🌐 Barcha maktablarning ${guruh}`;
  if (t.kind === "school") {
    const m = await queryOne<{ nom: string }>("SELECT nom FROM maktablar WHERE id = $1", [t.maktabId]);
    return `🏫 ${esc(m?.nom ?? `${t.maktabId}-maktab`)} — ${guruh}`;
  }
  if (t.kind === "class") return `👥 ${esc(t.className)} sinf guruhi`;
  return `👤 ${esc(t.name)} (${esc(t.className)}) — shaxsiy xabar`;
}

async function annSummary(t: AnnTarget, taklif?: Taklif, rasmlar = 0): Promise<string> {
  const r = await annRecipients(t, taklif);
  return `📣 <b>E'lon tayyor</b>\n\nKimga: ${await annLabel(t, taklif)}\n` +
    `Qabul qiluvchilar: ${r.chats.length} ta guruh` + (r.students.length ? `, ${r.students.length} ta o'quvchi` : "") +
    (rasmlar > 1 ? `\nRasm va videolar: ${rasmlar} ta, bitta xabar bo'lib boradi` : "") + `\n\nYuboramizmi?`;
}

const ALBOM_KUTISH_MS = 2000; // albomning qolgan rasmlari yetib kelishi uchun

const annConfirmKb = () => new InlineKeyboard().text("✅ Yuborish", "an:go").row().text("❌ Bekor qilish", "an:x");

export function registerBroadcast(priv: Composer<Context>): void {
  priv.hears(B.mPost, async (ctx) => {
    const a = await annActor(ctx.from!.id);
    if (!a) { await ctx.reply("Bu bo'lim faqat rahbariyat va o'qituvchilar uchun."); return; }
    setA(ctx.from!.id, { step: "idle" });
    const kb = new InlineKeyboard();
    if (a.admin) {
      kb.text("🌐 Barcha maktablar — barcha guruhlar", "an:all").row()
        .text("🏫 Maktabni tanlash", "an:ps").row();
    } else if (a.mgmt) {
      kb.text("🏫 Maktabimning barcha guruhlari", `an:sa:${a.mid}`).row()
        .text("👥 Bitta sinf guruhi", `an:cl:${a.mid}:g`).row()
        .text("👤 Bitta o'quvchi", `an:cl:${a.mid}:s`).row();
    } else {
      kb.text("👥 Mening sinflarim — guruh", "an:cl:x:g").row()
        .text("👤 Bitta o'quvchi", "an:cl:x:s").row();
    }
    kb.text("❌ Bekor qilish", "an:x");
    await ctx.reply("📣 <b>E'lon yuborish</b>\n\nE'lon kimga yuborilsin?", { parse_mode: "HTML", reply_markup: kb });
  });

  // Maktab tanlash (admin)
  priv.callbackQuery("an:ps", async (ctx) => {
    const a = await annActor(ctx.from.id);
    if (!a?.admin) { await ctx.answerCallbackQuery("⛔"); return; }
    await ctx.answerCallbackQuery();
    const schools = await query<{ id: number; nom: string }>("SELECT id, nom FROM maktablar WHERE deleted_at IS NULL ORDER BY id");
    const kb = new InlineKeyboard();
    for (const s of schools) kb.text(`🏫 ${s.nom}`.slice(0, 60), `an:sm:${s.id}`).row();
    kb.text("❌ Bekor", "an:x");
    await ctx.editMessageText("🏫 <b>Maktabni tanlang</b>", { parse_mode: "HTML", reply_markup: kb }).catch(() => {});
  });

  // Maktab bo'yicha menyu (admin)
  priv.callbackQuery(/^an:sm:(\d+)$/, async (ctx) => {
    const a = await annActor(ctx.from.id);
    if (!a?.admin) { await ctx.answerCallbackQuery("⛔"); return; }
    await ctx.answerCallbackQuery();
    const mid = Number(ctx.match[1]);
    const m = await queryOne<{ nom: string }>("SELECT nom FROM maktablar WHERE id = $1", [mid]);
    const kb = new InlineKeyboard()
      .text("🏫 Maktabning barcha guruhlari", `an:sa:${mid}`).row()
      .text("👥 Bitta sinf guruhi", `an:cl:${mid}:g`).row()
      .text("👤 Bitta o'quvchi", `an:cl:${mid}:s`).row()
      .text("🔙 Orqaga", "an:ps").text("❌ Bekor", "an:x");
    await ctx.editMessageText(`🏫 <b>${esc(m?.nom ?? `${mid}-maktab`)}</b>\n\nKimga yuboramiz?`, { parse_mode: "HTML", reply_markup: kb }).catch(() => {});
  });

  // Sinflar ro'yxati: g = guruh, s = o'quvchi
  priv.callbackQuery(/^an:cl:(x|\d+):(g|s)$/, async (ctx) => {
    const a = await annActor(ctx.from.id);
    if (!a) { await ctx.answerCallbackQuery("⛔"); return; }
    await ctx.answerCallbackQuery();
    const mid = ctx.match[1] === "x" ? null : Number(ctx.match[1]);
    const mode = ctx.match[2];
    const classes = await annClasses(a, mid);
    if (classes.length === 0) { await ctx.reply("Sinf topilmadi."); return; }
    const kb = new InlineKeyboard();
    let inRow = 0;
    for (const c of classes.slice(0, 60)) {
      kb.text(c.name, mode === "g" ? `an:cg:${c.id}` : `an:sl:${c.id}`);
      if (++inRow === 4) { kb.row(); inRow = 0; }
    }
    if (inRow) kb.row();
    kb.text("🔙 Orqaga", a.admin && mid !== null ? `an:sm:${mid}` : "an:x").text("❌ Bekor", "an:x");
    await ctx.editMessageText(mode === "g" ? "👥 <b>Qaysi sinf guruhiga?</b>" : "👤 <b>Qaysi sinf o'quvchisiga?</b>",
      { parse_mode: "HTML", reply_markup: kb }).catch(() => {});
  });

  // Sinfdagi botga ulangan o'quvchilar
  priv.callbackQuery(/^an:sl:(.+)$/, async (ctx) => {
    const a = await annActor(ctx.from.id);
    if (!a || !(await annCanClass(a, ctx.match[1]!))) { await ctx.answerCallbackQuery("⛔"); return; }
    await ctx.answerCallbackQuery();
    const c = await queryOne<{ name: string; maktab_id: number | null }>("SELECT name, maktab_id FROM classes WHERE id = $1", [ctx.match[1]!]);
    const students = await query<{ full_name: string; telegram_id: number }>(
      "SELECT full_name, telegram_id FROM users WHERE class_name = $1 AND maktab_id IS NOT DISTINCT FROM $2 ORDER BY full_name",
      [c?.name ?? "", c?.maktab_id ?? null]);
    const linked = students.filter((s) => isRealTelegramId(s.telegram_id));
    const kb = new InlineKeyboard();
    for (const s of linked.slice(0, 60)) kb.text(s.full_name.slice(0, 40), `an:st:${s.telegram_id}`).row();
    kb.text("❌ Bekor", "an:x");
    const note = linked.length ? "" : "\n\n⚠️ Bu sinfda botga ulangan o'quvchi yo'q.";
    await ctx.editMessageText(`👤 <b>${esc(c?.name ?? "")}</b> — botga ulangan o'quvchilar: ${linked.length} / ${students.length}${note}`,
      { parse_mode: "HTML", reply_markup: kb }).catch(() => {});
  });

  // Maqsad tanlandi → endi matn/rasm/fayl so'raladi
  async function annSetTarget(ctx: Context, t: AnnTarget): Promise<void> {
    setA(ctx.from!.id, { step: "await_msg", target: t });
    const text = `✍️ <b>E'lon matnini yuboring</b>\n\nKimga: ${await annLabel(t)}\n\n` +
      "Matn, rasm, video, fayl yoki ovozli xabar bo'lishi mumkin. Bir nechta rasmni birga tashlasangiz, bitta xabar bo'lib boradi.\n\nYoki platformaga qiziqtiradigan tayyor xabarni tanlang. Avval sizga ko'rsatiladi:";
    const kb = new InlineKeyboard();
    if (t.kind !== "student") kb.text(SINF_TAKLIF.bellashuv, "an:ts:bellashuv").row().text(SINF_TAKLIF.savol, "an:ts:savol").row();
    kb.text("🪙 Tanga ishlang, Pro oling", "an:tv:tanga").row();
    kb.text("🎓 Sertifikat oling", "an:tv:sertifikat").row().text("🎬 Video: o'quvchi va ota-onalarga", "an:tv:oquvchi").row();
    if (t.kind === "all" || t.kind === "school") kb.text("🎬 Video: o'qituvchilarga", "an:tv:ustoz").row();
    kb.text("❌ Bekor qilish", "an:x");
    await ctx.editMessageText(text, { parse_mode: "HTML", reply_markup: kb }).catch(() => ctx.reply(text, { parse_mode: "HTML", reply_markup: kb }));
  }

  priv.callbackQuery("an:all", async (ctx) => {
    const a = await annActor(ctx.from.id);
    if (!a?.admin) { await ctx.answerCallbackQuery("⛔"); return; }
    await ctx.answerCallbackQuery();
    await annSetTarget(ctx, { kind: "all" });
  });

  priv.callbackQuery(/^an:sa:(\d+)$/, async (ctx) => {
    const a = await annActor(ctx.from.id);
    const mid = Number(ctx.match[1]);
    if (!a || !(await annCanTarget(a, { kind: "school", maktabId: mid }))) { await ctx.answerCallbackQuery("⛔"); return; }
    await ctx.answerCallbackQuery();
    await annSetTarget(ctx, { kind: "school", maktabId: mid });
  });

  priv.callbackQuery(/^an:cg:(.+)$/, async (ctx) => {
    const a = await annActor(ctx.from.id);
    const classId = ctx.match[1]!;
    if (!a || !(await annCanClass(a, classId))) { await ctx.answerCallbackQuery("⛔"); return; }
    await ctx.answerCallbackQuery();
    const c = await queryOne<{ name: string }>("SELECT name FROM classes WHERE id = $1", [classId]);
    await annSetTarget(ctx, { kind: "class", classId, className: c?.name ?? "" });
  });

  priv.callbackQuery(/^an:st:(\d+)$/, async (ctx) => {
    const a = await annActor(ctx.from.id);
    const tgId = Number(ctx.match[1]);
    if (!a || !(await annCanStudent(a, tgId))) { await ctx.answerCallbackQuery("⛔"); return; }
    await ctx.answerCallbackQuery();
    const u = await queryOne<{ full_name: string; class_name: string }>("SELECT full_name, class_name FROM users WHERE telegram_id = $1", [tgId]);
    await annSetTarget(ctx, { kind: "student", tgId, name: u?.full_name ?? "", className: u?.class_name ?? "" });
  });

  // Tayyor taklif: video avval shu odamning o'ziga keladi, guruhga faqat "Yuborish" bosilsa ketadi
  priv.callbackQuery(/^an:tv:(oquvchi|ustoz|sertifikat|tanga)$/, async (ctx) => {
    const st = getA(ctx.from.id);
    if (st.step === "idle") { await ctx.answerCallbackQuery("Sessiya tugagan."); return; }
    const { target } = st, taklif = ctx.match[1] as Taklif;
    const a = await annActor(ctx.from.id);
    if (!a || !(await annCanTarget(a, target))) { await ctx.answerCallbackQuery("⛔"); return; }
    await ctx.answerCallbackQuery("Tayyorlanmoqda...");
    let messageId: number;
    try { messageId = await taklifYubor(ctx.api, ctx.from.id, taklif, ctx.me.username); }
    catch (err) {
      logger.warn({ err, taklif }, "Taklif yuborilmadi");
      await ctx.reply("Hozir yuborilmadi. Birozdan keyin qayta bosing.");
      return;
    }
    const r = await annRecipients(target, taklif);
    if (!r.chats.length && !r.students.length) {
      setA(ctx.from.id, { step: "idle" });
      await ctx.reply(`Botga ulangan ${taklif === "ustoz" ? "ustozlar guruhi" : "sinf guruhi"} hali yo'q.\n\nYuqoridagi xabarni guruhingizga o'zingiz ulashing (Forward).`);
      return;
    }
    setA(ctx.from.id, { step: "confirm", target, messageId, taklif });
    await ctx.reply(await annSummary(target, taklif), { parse_mode: "HTML", reply_parameters: { message_id: messageId }, reply_markup: annConfirmKb() });
  });

  // Har sinfga o'zinikidan boradigan xabar: namuna sifatida bitta sinfniki ko'rsatiladi
  priv.callbackQuery(/^an:ts:(bellashuv|savol)$/, async (ctx) => {
    const st = getA(ctx.from.id);
    if (st.step === "idle") { await ctx.answerCallbackQuery("Sessiya tugagan."); return; }
    const { target } = st, tur = ctx.match[1] as SinfTaklif;
    const a = await annActor(ctx.from.id);
    if (!a || !(await annCanTarget(a, target))) { await ctx.answerCallbackQuery("⛔"); return; }
    await ctx.answerCallbackQuery();
    const chatlar = await annSinfChatlari(target);
    const holatlar = await sinfHolatlari(chatlar.length ? chatlar.map((c) => c.class_id) : target.kind === "class" ? [target.classId] : []);
    const namuna = [...holatlar.values()].sort((x, y) => y.kirgan - x.kirgan)[0];
    if (namuna) await sinfTaklifYubor(ctx.api, ctx.from.id, tur, namuna, ctx.me.username);
    if (!chatlar.length) {
      setA(ctx.from.id, { step: "idle" });
      await ctx.reply(`Botga ulangan sinf guruhi hali yo'q.${namuna ? "\n\nYuqoridagi xabarni guruhingizga o'zingiz ulashing (Forward)." : ""}`);
      return;
    }
    setA(ctx.from.id, { step: "confirm_sinf", target, tur });
    await ctx.reply(`📣 <b>${SINF_TAKLIF[tur]}</b>\n\nKimga: ${await annLabel(target, "oquvchi")}\nQabul qiluvchilar: ${chatlar.length} ta guruh\n\n${
      chatlar.length > 1 ? `Yuqorida ${esc(namuna?.nom ?? "")} sinfniki ko'rsatildi. Har guruhga o'z sinfiniki boradi.\n\n` : ""}Yuboramizmi?`, { parse_mode: "HTML", reply_markup: annConfirmKb() });
  });

  priv.callbackQuery("an:x", async (ctx) => {
    setA(ctx.from.id, { step: "idle" });
    await ctx.answerCallbackQuery();
    await ctx.editMessageText("❌ E'lon bekor qilindi.").catch(() => {});
  });

  // E'lon matnini qabul qilish (faqat shu holatda, qolgan xabarlar keyingi handlerga)
  priv.on("message", async (ctx, next) => {
    const st = getA(ctx.from.id);
    if (st.step !== "await_msg" && st.step !== "confirm" && st.step !== "confirm_sinf") { await next(); return; }
    const text = ctx.message.text ?? "";
    if (text.startsWith("/") || MENU_BUTTONS.has(text)) { await next(); return; }
    const target = st.target;
    const a = await annActor(ctx.from.id);
    if (!a || !(await annCanTarget(a, target))) {
      setA(ctx.from.id, { step: "idle" });
      await ctx.reply("⛔ Bu manzilga e'lon yuborishga ruxsatingiz yo'q.");
      return;
    }
    // Bir nechta rasm birga tashlansa, Telegram har birini alohida xabar qilib beradi. Hammasi bitta e'longa yig'iladi.
    // Holat shu yerda qayta o'qiladi: rasmlar bir vaqtda kelganda biri ikkinchisini o'chirib yubormasin
    const messageId = ctx.message.message_id, guruh = ctx.message.media_group_id, hozir = getA(ctx.from.id);
    if (guruh && hozir.step === "confirm" && hozir.albom?.id === guruh) {
      setA(ctx.from.id, { ...hozir, albom: { id: guruh, xabarlar: [...hozir.albom.xabarlar, messageId] } });
      return;
    }
    setA(ctx.from.id, { step: "confirm", target, messageId, ...(guruh ? { albom: { id: guruh, xabarlar: [messageId] } } : {}) });
    const javob = async () => {
      const yigildi = getA(ctx.from.id), soni = yigildi.step === "confirm" && yigildi.albom?.id === guruh ? yigildi.albom?.xabarlar.length ?? 0 : 0;
      if (guruh && !soni) return; // shu orada bekor qilindi yoki boshqa xabar tashlandi
      await ctx.reply(await annSummary(target, undefined, soni), {
        parse_mode: "HTML",
        reply_parameters: { message_id: messageId },
        reply_markup: annConfirmKb(),
      });
    };
    if (!guruh) { await javob(); return; }
    // Kutilmaydi: bot shu payt qolgan rasmlarni qabul qilishi kerak
    void sleep(ALBOM_KUTISH_MS).then(javob).catch((err: unknown) => logger.warn({ err }, "Albom e'loniga javob yuborilmadi"));
  });

  priv.callbackQuery("an:go", async (ctx) => {
    const st = getA(ctx.from.id);
    if (st.step !== "confirm" && st.step !== "confirm_sinf") { await ctx.answerCallbackQuery("Sessiya tugagan."); return; }
    const a = await annActor(ctx.from.id);
    if (!a || !(await annCanTarget(a, st.target))) { await ctx.answerCallbackQuery("⛔"); return; }
    setA(ctx.from.id, { step: "idle" });
    await ctx.answerCallbackQuery("Yuborilmoqda...");
    if (st.step === "confirm_sinf") {
      const chatlar = await annSinfChatlari(st.target);
      const holatlar = await sinfHolatlari(chatlar.map((c) => c.class_id)); // yuborish paytidagi eng yangi raqamlar
      let ketdi = 0;
      for (const c of chatlar) {
        const s = holatlar.get(c.class_id);
        if (!s) continue;
        try { await sinfTaklifYubor(ctx.api, Number(c.chat_id), st.tur, s, ctx.me.username); ketdi++; }
        catch (err) { logger.warn({ err, chat: c.chat_id }, "Sinf taklifi guruhga yuborilmadi"); }
        await sleep(60);
      }
      await ctx.editMessageText(`✅ ${SINF_TAKLIF[st.tur]}: ${ketdi} / ${chatlar.length} ta guruhga yuborildi.`).catch(() => {});
      return;
    }
    const r = await annRecipients(st.target, st.taklif);
    const extra = st.taklif ? { reply_markup: taklifTugmalari(ctx.me.username) } : {}; // nusxada tugmalar o'zi ko'chmaydi
    const albom = st.albom && st.albom.xabarlar.length > 1 ? [...st.albom.xabarlar].sort((x, y) => x - y) : null;
    const nusxa = (chatId: number) => (albom ? ctx.api.copyMessages(chatId, ctx.from.id, albom) : ctx.api.copyMessage(chatId, ctx.from.id, st.messageId, extra));
    let ok = 0;
    for (const chatId of r.chats) {
      try {
        if (st.taklif && (await getLinkedChat(chatId))?.til === "ru") await taklifYubor(ctx.api, chatId, st.taklif, ctx.me.username, "ru");
        else await nusxa(chatId);
        ok++;
      } catch (err) { logger.warn({ err, chat: chatId }, "E'lon guruhga yuborilmadi"); }
      await sleep(60);
    }
    for (const tgId of r.students) {
      try { await nusxa(tgId); ok++; }
      catch (err) { logger.warn({ err, tg: tgId }, "E'lon o'quvchiga yuborilmadi"); }
      await sleep(60);
    }
    const total = r.chats.length + r.students.length;
    await ctx.editMessageText(`✅ E'lon ${ok} / ${total} ta qabul qiluvchiga yuborildi.`).catch(() => {});
  });
}
