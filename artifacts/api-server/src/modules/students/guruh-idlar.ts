// Sinfning Telegram guruhiga o'quvchilarning kirish ID ro'yxatini bir marta yuborish.
//
// O'quvchi faqat shu ID bilan kiradi, shuning uchun ro'yxat begona guruhga ketmasligi kerak:
//  • guruhni shu sinf bilan ishlaydigan xodim ulagan bo'lsa — darhol yuboriladi;
//  • notanish guruh admini ulagan bo'lsa — sinf rahbari yoki rahbariyat bitta tugma bilan tasdiqlaydi;
//  • ochiq (@nomli) guruhga hech qachon yuborilmaydi: uni istalgan odam o'qiydi.
import type { Til } from "../../lib/til.js";
import { query, queryOne } from "../../lib/db.js";
import { logger } from "../../lib/logger.js";
import { Refusal } from "../../lib/reply-error.js";
import { siteUrl } from "../../lib/site-url.js";
import { esc, getLinkedChat, sendToChat, sleep, tgApi } from "../../lib/tg-shared.js";
import { ensureLoginId } from "../auth/login-id.js";
import { IS_HEAD } from "../staff/class-teacher.js";

export const guruhIdlarTayyor = query(`
CREATE TABLE IF NOT EXISTS guruh_idlar (
  chat_id    BIGINT      NOT NULL,
  class_id   UUID        NOT NULL,
  soni       INT         NOT NULL DEFAULT 0,
  boshlandi  TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  yuborildi  TIMESTAMPTZ,
  PRIMARY KEY (chat_id, class_id)
);`).catch((err) => logger.error({ err }, "guruh_idlar jadvalini yaratishda xato"));

/** Shu vaqtgacha ulangan guruhlarga ro'yxat o'zi yuboriladi (guruh nomi sinfga mos kelsa) */
const ESKI_GURUH = "2026-12-26T00:00:00Z";
const BIR_XABAR = 3500; // Telegram chegarasi 4096
const ORALIQ_MS = 3500; // guruhlarga ketma-ket yuborishda

const KIRILL: Record<string, string> = { а: "a", б: "b", в: "v", г: "g", д: "d", е: "e", ё: "e", ж: "j", з: "z", и: "i", к: "k", л: "l" };

/** Guruh nomi shu sinfnikimi: "7-д класс" ↔ "7-D", "10 sinf" ↔ "10-A" (parallel sinf bo'lmasa) */
export function nomMos(guruh: string, sinf: string, yagona: boolean): boolean {
  const t = guruh.toLowerCase().replace(/[а-яё]/g, (h) => KIRILL[h] ?? h).replace(/[^a-z0-9а-я]+/g, " ");
  const s = /^(\d{1,2})[^a-z0-9]*([a-z])$/i.exec(sinf.trim());
  if (!s) return false;
  const juftlar = [...t.matchAll(/(?<!\d)(\d{1,2}) ?([a-z])(?![a-z])/g)].map((m) => m[1]! + m[2]!);
  if (juftlar.length) return juftlar.every((j) => j === (s[1]! + s[2]!).toLowerCase());
  return yagona && new RegExp(`(?<!\\d)${s[1]} ?sinf`).test(t);
}

function xabarlar(sinf: string, bolalar: { full_name: string; login_id: string }[], til: Til): string[] {
  const bosh = `${til === "ru" ? `🔑 <b>${esc(sinf)} класс: ID для входа</b>\n` : ""}🔑 <b>${esc(sinf)} sinf: kirish ID raqamlari</b>\n`;
  const sayt = siteUrl();
  const ruOxir = til === "ru" ? `\n📌 <b>Как войти?</b>\n` +
    `1. ${sayt ? `<a href="${sayt}/login">Откройте платформу</a>` : "Откройте платформу"}\n` +
    `2. Если впервые: «Регистрация», затем «Ученик»\n` +
    `3. Выберите школу, класс и своё имя, введите ID\n\n` +
    `⚠️ Входите только со своим ID и не передавайте его за пределы группы.\n` : "";
  const oxir = ruOxir +
    `\n📌 <b>Qanday kiriladi?</b>\n` +
    `1. ${sayt ? `<a href="${sayt}/login">Platformani oching</a>` : "Platformani oching"}\n` +
    `2. Birinchi marta bo'lsa — "Ro'yxatdan o'tish", keyin "O'quvchi"\n` +
    `3. Maktab, sinf va ismingizni tanlab, ID ni yozing\n\n` +
    `⚠️ Faqat o'z ID'ingiz bilan kiring va uni guruhdan tashqariga bermang.`;
  const out: string[] = [];
  let cur = bosh;
  bolalar.forEach((b, i) => {
    const qator = `\n${i + 1}. ${esc(b.full_name)} — <b>${esc(b.login_id)}</b>`;
    if (cur.length + qator.length > BIR_XABAR) { out.push(cur); cur = bosh; }
    cur += qator;
  });
  if (cur.length + oxir.length > BIR_XABAR) { out.push(cur); cur = oxir.trim(); } else cur += `\n${oxir}`;
  return [...out, cur];
}

/** Ro'yxatni yuboradi. Qaytaradi: nechta o'quvchi. Yuborib bo'lmasa Refusal */
export async function idlarYubor(chatId: number): Promise<{ sinf: string; soni: number }> {
  if (!tgApi) throw new Refusal(503, "Telegram bot sozlanmagan");
  await guruhIdlarTayyor;
  const chat = await getLinkedChat(chatId);
  if (chat?.purpose !== "class" || !chat.class_id) throw new Refusal(404, "Bu guruh sinfga ulanmagan");
  const sinf = await queryOne<{ name: string; maktab_id: number }>("SELECT name, maktab_id FROM classes WHERE id = $1", [chat.class_id]);
  if (!sinf) throw new Refusal(404, "Sinf topilmadi");

  const haqiqiy = await tgApi.getChat(chatId).catch(() => null);
  if (!haqiqiy) throw new Refusal(502, "Guruhga ulanib bo'lmadi. Bot guruhda turganini tekshiring.");
  if ("username" in haqiqiy && haqiqiy.username) throw new Refusal(409, "Guruh ochiq, uni istalgan odam o'qiydi. Avval guruhni yopiq (Private) qiling.");

  const bolalar = await query<{ id: string; full_name: string; login_id: string }>(
    "SELECT id, full_name, COALESCE(login_id, '') AS login_id FROM users WHERE maktab_id = $1 AND class_name = $2 ORDER BY full_name", [sinf.maktab_id, sinf.name]);
  if (bolalar.length === 0) throw new Refusal(409, "Bu sinfda o'quvchi yo'q");
  for (const b of bolalar) if (!b.login_id) b.login_id = await ensureLoginId("users", b.id);

  // Navbatni egallaymiz: ikki marta bosilsa ham bitta ro'yxat ketadi. Yarim yo'lda uzilgan urinish 10 daqiqadan keyin qayta ochiladi
  const navbat = await queryOne(
    `INSERT INTO guruh_idlar AS g (chat_id, class_id, soni) VALUES ($1, $2, $3)
     ON CONFLICT (chat_id, class_id) DO UPDATE SET boshlandi = NOW(), soni = EXCLUDED.soni
      WHERE g.yuborildi IS NULL AND g.boshlandi < NOW() - INTERVAL '10 minutes' RETURNING chat_id`, [chatId, chat.class_id, bolalar.length]);
  if (!navbat) throw new Refusal(409, "Bu guruhga ID'lar allaqachon yuborilgan");

  // protect_content: ro'yxatni guruhdan boshqa joyga uzatib bo'lmaydi
  let ketdi = 0;
  for (const x of xabarlar(sinf.name, bolalar, chat.til)) {
    if (!(await sendToChat(chatId, x, { protect_content: true }))) break;
    ketdi++;
  }
  if (ketdi === 0) {
    await query("DELETE FROM guruh_idlar WHERE chat_id = $1 AND class_id = $2 AND yuborildi IS NULL", [chatId, chat.class_id]);
    throw new Refusal(502, "Telegram xabarni qabul qilmadi. Botga guruhda yozish ruxsatini bering.");
  }
  await query("UPDATE guruh_idlar SET yuborildi = NOW() WHERE chat_id = $1 AND class_id = $2", [chatId, chat.class_id]);
  return { sinf: sinf.name, soni: bolalar.length };
}

/** "Yuborildi" xabari: sinf rahbari, bosh admin va (bo'lsa) guruhni ulagan xodim */
export async function yuborildiAyt(chatId: number, r: { sinf: string; soni: number }, yana: (number | null | undefined)[] = []): Promise<void> {
  const chat = await getLinkedChat(chatId);
  const rahbar = await query<{ telegram_id: number }>(
    `SELECT s.telegram_id FROM classes c JOIN staff s ON ${IS_HEAD} WHERE c.id = $1 AND s.telegram_id IS NOT NULL`, [chat?.class_id]);
  const kimga = new Set([...rahbar.map((x) => Number(x.telegram_id)), Number(process.env["ADMIN_ID"] ?? 0), ...yana.map(Number)].filter((n) => n > 0));
  for (const id of kimga) await sendToChat(id, `✅ <b>${esc(r.sinf)}</b>: ${r.soni} ta o'quvchining ID'si «${esc(chat?.title)}» guruhiga yuborildi.`);
}

/** Oldin ulangan guruhlar: har biriga bir marta. Nomi sinfiga mos kelmagani rahbariyat tasdig'ini kutadi */
export async function eskiGuruhlarga(adminId: number): Promise<void> {
  if (!tgApi) return;
  await guruhIdlarTayyor;
  const guruhlar = await query<{ chat_id: number; title: string; sinf: string; maktab: string; yagona: boolean }>(
    `SELECT t.chat_id, t.title, c.name AS sinf, COALESCE(m.nom, '') AS maktab,
            NOT EXISTS (SELECT 1 FROM classes p WHERE p.maktab_id = c.maktab_id AND p.id <> c.id AND substring(p.name from '^\\d+') = substring(c.name from '^\\d+')) AS yagona
       FROM tg_chats t JOIN classes c ON c.id = t.class_id LEFT JOIN maktablar m ON m.id = c.maktab_id
      WHERE t.purpose = 'class' AND t.created_at < $1::timestamptz
        AND NOT EXISTS (SELECT 1 FROM guruh_idlar g WHERE g.chat_id = t.chat_id AND g.class_id = t.class_id AND (g.yuborildi IS NOT NULL OR g.boshlandi > NOW() - INTERVAL '10 minutes'))
      ORDER BY c.maktab_id, c.name`, [ESKI_GURUH]);
  const ketdi: string[] = [], qoldi: string[] = [];
  for (const g of guruhlar) {
    const nom = `${esc(g.maktab)}, ${esc(g.sinf)}`;
    if (!nomMos(g.title, g.sinf, g.yagona)) { qoldi.push(`${nom}: guruh nomi boshqa («${esc(g.title)}»)`); continue; }
    try {
      const r = await idlarYubor(Number(g.chat_id));
      ketdi.push(`${nom}: ${r.soni} ta`);
    } catch (err) {
      if (!(err instanceof Refusal)) logger.error({ err }, "ID ro'yxati eski guruhga yuborilmadi");
      qoldi.push(`${nom}: ${esc(err instanceof Refusal ? err.message : "xato chiqdi")}`);
    }
    await sleep(ORALIQ_MS);
  }
  if (ketdi.length === 0 || !(adminId > 0)) return; // har ishga tushganda eslataverib bezor qilmaymiz
  await sendToChat(adminId, `✅ <b>ID'lar ${ketdi.length} ta sinf guruhiga yuborildi</b>\n\n${ketdi.join("\n")}`.slice(0, 4000));
  if (qoldi.length) await sendToChat(adminId, `⏳ <b>${qoldi.length} ta guruhga yuborilmadi</b>\n\n${qoldi.join("\n")}\n\nTo'g'ri bo'lsa, saytda Sinflar bo'limidan yuboring.`.slice(0, 4000));
}
