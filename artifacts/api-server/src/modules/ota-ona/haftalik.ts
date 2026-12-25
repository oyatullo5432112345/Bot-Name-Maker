// Ota-onaga haftalik xulosa: davomat, baholar, uy vazifasi. Shanba kechqurun shaxsiy chatga, istalgan payt botdagi tugma bilan.
import { query } from "../../lib/db.js";
import { logger } from "../../lib/logger.js";
import { esc, sendToChat, uzDateStr, uzDay } from "../../lib/tg-shared.js";
import { addDays, dotDate } from "../faceid/clock.js";
import { isMsgPaused } from "../faceid/settings.js";
import { sinfVazifalari } from "../uy-vazifa/vazifalar.js";
import { bolaDavomati } from "./davomat.js";
import { kalitYasa } from "./kalit.js";
import { tayyor } from "./schema.js";
import { farzandlar, type Farzand } from "./telegram.js";

const HAFTA = ["Yakshanba", "Dushanba", "Seshanba", "Chorshanba", "Payshanba", "Juma", "Shanba"];
const kun = (d: string) => HAFTA[new Date(d).getUTCDay()]!;

/** Bitta farzandning haftasi; aytadigan gap bo'lmasa null */
async function bolaHaftasi(b: Farzand, dan: string, gacha: string): Promise<string | null> {
  const [davomat, baholar, vazifalar] = await Promise.all([
    bolaDavomati(b, dan, gacha),
    query<{ fan: string; baholar: string }>(
      `SELECT subject AS fan, string_agg(grade::text, ', ' ORDER BY created_at) AS baholar FROM grades
        WHERE student_login = $1 AND (created_at AT TIME ZONE 'Asia/Tashkent')::date BETWEEN $2::date AND $3::date GROUP BY subject ORDER BY subject`, [b.login, dan, gacha]),
    sinfVazifalari(b).then((l) => l.filter((v) => v.muddat >= dan && v.muddat <= gacha)),
  ]);
  const kunlar = [...davomat].reverse(), qatorlar: string[] = [];
  const vaqtida = kunlar.filter((k) => k.state === "kelgan").length;
  if (vaqtida) qatorlar.push(`✅ ${vaqtida} kun vaqtida keldi`);
  for (const k of kunlar) {
    if (k.state === "kech") qatorlar.push(`⏰ ${kun(k.date)}: kech keldi, ${k.arrived}`);
    if (k.state === "kelmagan") qatorlar.push(`❌ ${kun(k.date)}: kelmadi`);
    if (k.state === "sababli") qatorlar.push(`📝 ${kun(k.date)}: sababli kelmadi`);
  }
  if (!qatorlar.length && !baholar.length && !vazifalar.length) return null;
  const olinmagan = kunlar.filter((k) => k.state === "belgilanmagan").map((k) => kun(k.date));
  if (olinmagan.length) qatorlar.push(`Davomat olinmagan: ${olinmagan.join(", ").toLowerCase()}`);
  if (baholar.length) qatorlar.push("", "<b>Baholar</b>", ...baholar.map((x) => `${esc(x.fan)}: ${x.baholar}`));
  if (vazifalar.length) qatorlar.push("", `<b>Uy vazifasi:</b> ${vazifalar.length} tadan ${vazifalar.filter((v) => v.bajardi).length} tasini bajardi`);
  return `👤 <b>${esc(b.full_name)}</b>, ${esc(b.class_name)}\n${qatorlar.join("\n")}`;
}

/** Shu haftaning (dushanbadan bugungacha) xulosasi; hech narsa bo'lmasa null */
export async function haftalikXulosa(bolalar: Farzand[], sayt: string): Promise<string | null> {
  const bugun = uzDateStr(), dan = addDays(bugun, -((uzDay() + 6) % 7));
  const qismlar: string[] = [];
  for (const b of bolalar) {
    const matn = await bolaHaftasi(b, dan, bugun);
    if (matn) qismlar.push(matn + (sayt ? `\n<a href="${esc(`${sayt}/ota-ona#${kalitYasa(b.havola)}`)}">Batafsil</a>` : ""));
  }
  return qismlar.length ? `<b>Hafta xulosasi</b>, ${dotDate(dan)} – ${dotDate(bugun)}\n\n${qismlar.join("\n\n")}\n\nDavomat maktabdagi Face ID bo'yicha. Xato bo'lsa, sinf rahbariga ayting.` : null;
}

export async function haftalikYubor(sayt: string): Promise<number> {
  await tayyor;
  let soni = 0;
  for (const { id } of await query<{ id: number }>("SELECT DISTINCT telegram_id::float8 AS id FROM ota_ona_telegram")) {
    try {
      const bolalar: Farzand[] = [];
      for (const b of await farzandlar(id)) if (!(await isMsgPaused(b.maktab_id))) bolalar.push(b);
      const matn = await haftalikXulosa(bolalar, sayt);
      if (matn && await sendToChat(id, matn)) soni++;
    } catch (err) { logger.error({ err }, "ota-ona haftalik xulosasida xato"); }
  }
  return soni;
}
