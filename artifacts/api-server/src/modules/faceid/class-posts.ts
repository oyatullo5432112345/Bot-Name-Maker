// Bitta o'quvchi haqida sinf guruhiga darhol yuboriladigan xabarlar.
// Hammasi fonda ishlaydi: kiosk javobini kutdirmaydi. Xodimlar uchun yuborilmaydi.
import { queryOne } from "../../lib/db.js";
import { esc, getClassChats, sendTrackedMessage, sleep, uzDateStr } from "../../lib/tg-shared.js";
import { tilda } from "../../lib/til.js";
import { uzTime } from "./clock.js";
import type { FacePerson } from "./people.js";

/**
 * Bitta o'quvchining kir/chiqishini sinf guruhiga darhol, alohida xabar qilib
 * yuboradi (vaqti bilan). Faqat o'quvchilar uchun — xodimlar (kind="staff") o'tkazib
 * yuboriladi. Sinf guruhi ulanmagan bo'lsa — jim o'tadi. Fire-and-forget (javobni
 * kutmaydi), shuning uchun kiosk tez ishlayveradi.
 */
export async function postClassGroup(
  st: FacePerson,
  kind: "in" | "out",
  time: string,
  flags: { late?: boolean; early?: boolean; excused?: boolean; manualBy?: string } = {}
): Promise<void> {
  if (st.kind !== "student" || !st.class_name) return;
  const cls = await queryOne<{ id: string }>("SELECT id FROM classes WHERE name = $1 AND maktab_id = $2", [st.class_name, st.maktab_id]);
  if (!cls) return;
  const chats = await getClassChats(cls.id);
  if (chats.length === 0) return;
  // Qo'lda belgilangan bo'lsa — Face ID tanimagani va kim qo'yganini bildiramiz
  const L = tilda(chats[0]!.til);
  const manualNote = flags.manualBy ? `\n<i>${L("Qo'lda belgiladi", "Отмечено вручную")}: ${esc(flags.manualBy)}</i>` : "";
  const holat = kind === "in"
    ? (flags.late ? L("Maktabga kechikib keldi", "Опоздание, время прихода") : L("Maktabga keldi", "Приход в школу"))
    : L("Maktabdan ketdi", "Уход из школы") + (flags.excused ? L(" (ruxsat bilan)", " (с разрешения)") : flags.early ? L(" (erta)", " (раньше времени)") : "");
  const belgi = kind === "in" ? (flags.late ? "⏰" : "✅") : flags.early && !flags.excused ? "🏃" : "🏠";
  const text = `${belgi} <b>${esc(st.full_name)}</b>\n${holat}: <b>${time}</b>${manualNote}`;
  const today = uzDateStr();
  for (const ch of chats) {
    // Qo'lda tuzatilsa — shu o'quvchining shu kungi "kirish/chiqish" xabari almashadi (eski o'chadi/tahrirlanadi)
    await sendTrackedMessage(ch.chat_id, text, { login: st.login, date: today, kind });
    await sleep(50);
  }
}

/**
 * Sinf guruhiga: o'quvchi bugun sababli kela olmasligi — darhol, kim belgilaganini
 * ko'rsatib. Fire-and-forget. Faqat o'quvchilar uchun.
 */
export async function postClassGroupExcused(
  st: FacePerson,
  reason: string,
  by: string
): Promise<void> {
  if (st.kind !== "student" || !st.class_name) return;
  const cls = await queryOne<{ id: string }>("SELECT id FROM classes WHERE name = $1 AND maktab_id = $2", [st.class_name, st.maktab_id]);
  if (!cls) return;
  const chats = await getClassChats(cls.id);
  if (chats.length === 0) return;
  const L = tilda(chats[0]!.til);
  const text =
    `📝 <b>${esc(st.full_name)}</b>\n${L("Bugun sababli kelmaydi", "Сегодня отсутствует по уважительной причине")}` +
    (reason ? `: ${esc(reason)}` : "") +
    `\n<i>${L("Belgiladi", "Отметил(а)")}: ${esc(by)}, ${uzTime()}</i>`;
  const today = uzDateStr();
  for (const ch of chats) {
    await sendTrackedMessage(ch.chat_id, text, { login: st.login, date: today, kind: "excused" });
    await sleep(50);
  }
}

/**
 * #10: Sinf guruhiga — o'quvchi maktab to'garig'ida qoldi. Fire-and-forget.
 */
export async function postClassGroupClub(
  st: FacePerson,
  by: string
): Promise<void> {
  if (st.kind !== "student" || !st.class_name) return;
  const cls = await queryOne<{ id: string }>("SELECT id FROM classes WHERE name = $1 AND maktab_id = $2", [st.class_name, st.maktab_id]);
  if (!cls) return;
  const chats = await getClassChats(cls.id);
  if (chats.length === 0) return;
  const L = tilda(chats[0]!.til);
  const text =
    `🎨 <b>${esc(st.full_name)}</b>\n${L("Maktab to'garagida qoldi", "Остаётся на школьном кружке")}\n<i>${L("Belgiladi", "Отметил(а)")}: ${esc(by)}, ${uzTime()}</i>`;
  const today = uzDateStr();
  for (const ch of chats) {
    await sendTrackedMessage(ch.chat_id, text, { login: st.login, date: today, kind: "club" });
    await sleep(50);
  }
}
