// Dushanba kuni sinf rahbarining shaxsiy chatiga: o'z sinfidan kimga e'tibor kerak. Tatil va pauzada yuborilmaydi.
import { query } from "../../lib/db.js";
import { logger } from "../../lib/logger.js";
import { isHoliday } from "../../lib/tatil.js";
import { esc, isRealTelegramId, sendToChat } from "../../lib/tg-shared.js";
import { isMsgPaused } from "../faceid/settings.js";
import { IS_HEAD } from "../staff/class-teacher.js";
import { etiborRoyxati, type Qator } from "./hisob.js";

const ENG_KOP = 10;

export function etiborMatni(sinf: string, l: Qator[], sayt: string): string {
  const qolgan = l.length - ENG_KOP;
  return `<b>${esc(sinf)}: ${l.length} o'quvchiga e'tibor kerak</b>\n\n${l.slice(0, ENG_KOP).map((o, i) => `${i + 1}. <b>${esc(o.ism)}</b>\n${o.sabablar.map(esc).join("\n")}`).join("\n\n")}`
    + `${qolgan > 0 ? `\n\nYana ${qolgan} o'quvchi saytda.` : ""}\n\nOta-onasi bilan gaplashgach, saytda "Gaplashdim" ni bosing.${sayt ? `\n${sayt}/etibor` : ""}`;
}

export async function etiborXabari(sayt: string): Promise<number> {
  let soni = 0;
  for (const m of await query<{ id: number }>("SELECT id FROM maktablar WHERE deleted_at IS NULL AND is_active ORDER BY id")) {
    try {
      if ((await isMsgPaused(m.id)) || (await isHoliday(m.id))) continue;
      const royxat = (await etiborRoyxati(m.id, null)).filter((o) => !o.ish);
      if (!royxat.length) continue;
      const rahbarlar = await query<{ telegram_id: number; sinf: string }>(
        `SELECT s.telegram_id::float8 AS telegram_id, c.name AS sinf FROM classes c JOIN staff s ON ${IS_HEAD} WHERE c.maktab_id = $1 AND s.telegram_id IS NOT NULL`, [m.id]);
      for (const r of rahbarlar) {
        const l = royxat.filter((o) => o.sinf === r.sinf);
        if (l.length && isRealTelegramId(r.telegram_id) && await sendToChat(r.telegram_id, etiborMatni(r.sinf, l, sayt))) soni++;
      }
    } catch (err) { logger.error({ err, mid: m.id }, "e'tibor xabarini yuborishda xato"); }
  }
  return soni;
}
