// Saytdagi e'lonni maktab, sinf va ustozlar guruhlariga chiqarish.
import { esc, getChatsByPurpose, sleep, tgApi, type LinkedChat } from "../../lib/tg-shared.js";
import { ikkiTilda, type Til } from "../../lib/til.js";
import { maktabNomi, rasmiyXabar, rasmiyYubor } from "../../lib/xabar.js";

const STAFF_FILTERS = new Set(["teacher", "sinf_rahbari", "director", "zam_direktor", "zavuch", "kutubxonachi", "staff"]);

export async function publishAnnouncement(a: {
  title: string;
  content: string;
  /** Rus sinflar guruhida tepada chiqadi */
  ru?: { title: string; content: string } | null;
  authorName: string;
  roleFilter: string | null;
  websiteUrl?: string;
  /** Faqat shu maktabning chatlariga yuboriladi */
  maktabId: number;
}): Promise<number> {
  if (!tgApi) return 0;
  const filter = a.roleFilter && a.roleFilter !== "all" ? a.roleFilter : null;

  const targets: LinkedChat[] = [];
  if (!filter || filter === "student") targets.push(...(await getChatsByPurpose("school", a.maktabId)));
  if (!filter || STAFF_FILTERS.has(filter)) targets.push(...(await getChatsByPurpose("teachers", a.maktabId)));
  if (filter === "student") targets.push(...(await getChatsByPurpose("class", a.maktabId)));

  // Uzun e'lon bir nechta xabarga bo'linadi. Bo'lish esc dan oldin: HTML belgisi o'rtasidan kesilmaydi
  const maktab = await maktabNomi(a.maktabId);
  const matn = (til: Til) => {
    const m = (til === "ru" && a.ru) || a;
    return rasmiyXabar({ til, maktab, nom: `📢 ${m.title}` }, (m.content.match(/[\s\S]{1,2500}(?=\s|$)|[\s\S]{1,2500}/g) ?? []).map((x) => esc(x.trim())), esc(a.authorName));
  };
  const extra = (til: Til) => a.websiteUrl
    ? { reply_markup: { inline_keyboard: [[{ text: til === "ru" ? "🌐 Открыть на платформе" : "🌐 Platformada ochish", url: `${a.websiteUrl}/announcements` }]] } }
    : {};

  let sent = 0;
  const seen = new Set<number>();
  for (const chat of targets) {
    if (seen.has(chat.chat_id)) continue;
    seen.add(chat.chat_id);
    if (await rasmiyYubor(chat.chat_id, "elon", a.ru ? ikkiTilda(chat.til, matn) : matn("uz"), extra(chat.til))) sent++;
    await sleep(60);
  }
  return sent;
}
