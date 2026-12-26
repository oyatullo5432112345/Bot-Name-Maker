// Bosh adminning shaxsiy kanaliga tayyor postlar (kanal-postlari.json). Har post bir marta chiqadi, maktab kanaliga va guruhlarga bormaydi.
import path from "node:path";
import { fileURLToPath } from "node:url";
import { claimJob, esc, getChatsByPurpose, sendPhotoToChat, sendToChat } from "../lib/tg-shared.js";
import postlar from "./kanal-postlari.json" with { type: "json" };
import { ADMIN_ID } from "./who.js";

interface Post { id: string; vaqt: string; matn: string; rasm?: string }
const rasmYoli = (nom: string) => path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../src/bot/kanal", nom); // dist/ ichidan

const MUDDAT_MS = 24 * 60 * 60_000; // shundan eski post endi chiqmaydi: kech ulangan kanalga eski postlar yog'ilmasin

export async function kanalPostlari(): Promise<void> {
  const hozir = Date.now();
  const navbat = (postlar as Post[]).filter((p) => { const t = Date.parse(p.vaqt); return hozir >= t && hozir < t + MUDDAT_MS; });
  if (!navbat.length) return;
  const kanallar = await getChatsByPurpose("shaxsiy");
  for (const p of navbat) {
    for (const k of kanallar) {
      // Avval belgilanadi, keyin yuboriladi: xato bo'lsa ham kanalga ikkinchi nusxa ketmaydi
      if (!(await claimJob(`kanal-post:${p.id}:${k.chat_id}`))) continue;
      const ketdi = p.rasm ? await sendPhotoToChat(k.chat_id, rasmYoli(p.rasm), esc(p.matn))
        : await sendToChat(k.chat_id, esc(p.matn), { link_preview_options: { is_disabled: false } });
      if (ADMIN_ID) {
        await sendToChat(ADMIN_ID, ketdi ? `✅ <b>${esc(k.title)}</b> kanaliga yangi post chiqdi.`
          : `❌ <b>${esc(k.title)}</b> kanaliga post chiqmadi. Bot kanalda administrator ekanini tekshiring.`);
      }
    }
  }
}
