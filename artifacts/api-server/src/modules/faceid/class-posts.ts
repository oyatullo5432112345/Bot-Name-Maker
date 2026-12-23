// Bitta o'quvchi haqida sinf guruhiga darhol yuboriladigan xabarlar.
// Hammasi fonda ishlaydi: kiosk javobini kutdirmaydi. Xodimlar uchun yuborilmaydi.
import { queryOne } from "../../lib/db.js";
import { esc, getClassChats, sendTrackedMessage, sleep, uzDateStr } from "../../lib/tg-shared.js";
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
  const manualNote = flags.manualBy ? `\n<i>ℹ️ Face ID aniqlamagani uchun ${esc(flags.manualBy)} qo'lda belgiladi</i>` : "";
  const text = (kind === "in"
    ? `${flags.late ? "⏰" : "✅"} <b>${esc(st.full_name)}</b> maktabga keldi — <b>${time}</b>${flags.late ? " (kech qoldi)" : ""}`
    : `🏠 <b>${esc(st.full_name)}</b> maktabdan ketdi — <b>${time}</b>${flags.excused ? " (ruxsat bilan)" : flags.early ? " (erta)" : ""}`) + manualNote;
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
  const text =
    `📝 <b>${esc(st.full_name)}</b> bugun maktabga kela olmaydi (sababli)` +
    (reason ? `\n📌 Sabab: ${esc(reason)}` : "") +
    `\n👤 Belgiladi: ${esc(by)} · ${uzTime()}`;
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
  const text =
    `🎨 <b>${esc(st.full_name)}</b> bugun maktab to'garig'ida qoldi` +
    `\n👤 Belgiladi: ${esc(by)} · ${uzTime()}`;
  const today = uzDateStr();
  for (const ch of chats) {
    await sendTrackedMessage(ch.chat_id, text, { login: st.login, date: today, kind: "club" });
    await sleep(50);
  }
}
