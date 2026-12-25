// Ota-onaga haftalik xulosa: davomat, baholar, uy vazifasi. Shanba kechqurun shaxsiy chatga, istalgan payt botdagi tugma bilan.
import { query } from "../../lib/db.js";
import { logger } from "../../lib/logger.js";
import { fanRu } from "../../lib/fanlar-ru.js";
import { tilda, type Til } from "../../lib/til.js";
import { DAY_NAMES_RU, DAY_NAMES_UZ, esc, sendToChat, uzDateStr, uzDay } from "../../lib/tg-shared.js";
import { addDays, dotDate } from "../faceid/clock.js";
import { isMsgPaused } from "../faceid/settings.js";
import { sinfVazifalari } from "../uy-vazifa/vazifalar.js";
import { ISH_NOMI, haftaBallari } from "../mezon/hisob.js";
import { holati } from "../tolov/hisob.js";
import { bolaDavomati } from "./davomat.js";
import { kalitYasa } from "./kalit.js";
import { tayyor } from "./schema.js";
import { farzandlar, type Farzand } from "./telegram.js";

const haftaKuni = (d: string, til: Til) => (til === "ru" ? DAY_NAMES_RU : DAY_NAMES_UZ)[new Date(d).getUTCDay()]!;

/** Bitta farzandning haftasi; aytadigan gap bo'lmasa null */
async function bolaHaftasi(b: Farzand, dan: string, gacha: string): Promise<string | null> {
  const { yopiq } = await holati(b.login);
  const [davomat, baholar, vazifalar, ballar] = await Promise.all([
    bolaDavomati(b, dan, gacha),
    yopiq ? [] : query<{ fan: string; baholar: string }>(
      `SELECT subject AS fan, string_agg(grade::text, ', ' ORDER BY created_at) AS baholar FROM grades
        WHERE student_login = $1 AND (created_at AT TIME ZONE 'Asia/Tashkent')::date BETWEEN $2::date AND $3::date GROUP BY subject ORDER BY subject`, [b.login, dan, gacha]),
    sinfVazifalari(b).then((l) => l.filter((v) => !yopiq && v.muddat >= dan && v.muddat <= gacha)),
    yopiq ? [] : haftaBallari(b.login, dan, gacha),
  ]);
  const L = tilda(b.til), kun = (d: string) => haftaKuni(d, b.til);
  const kunlar = [...davomat].reverse(), qatorlar: string[] = [];
  const vaqtida = kunlar.filter((k) => k.state === "kelgan").length;
  if (vaqtida) qatorlar.push(L(`✅ ${vaqtida} kun vaqtida keldi`, `✅ Пришёл(а) вовремя, дней: ${vaqtida}`));
  for (const k of kunlar) {
    if (k.state === "kech") qatorlar.push(`⏰ ${kun(k.date)}: ${L("kech keldi", "опоздание")}, ${k.arrived}`);
    if (k.state === "kelmagan") qatorlar.push(`❌ ${kun(k.date)}: ${L("kelmadi", "не был(а) в школе")}`);
    if (k.state === "sababli") qatorlar.push(`📝 ${kun(k.date)}: ${L("sababli kelmadi", "отсутствие по уважительной причине")}`);
  }
  if (!qatorlar.length && !baholar.length && !vazifalar.length && !ballar.length) return null;
  const olinmagan = kunlar.filter((k) => k.state === "belgilanmagan").map((k) => kun(k.date));
  if (olinmagan.length) qatorlar.push(`${L("Davomat olinmagan", "Посещаемость не отмечалась")}: ${olinmagan.join(", ").toLowerCase()}`);
  if (baholar.length) qatorlar.push("", L("<b>Baholar</b>", "<b>Оценки</b>"), ...baholar.map((x) => `${esc(L(x.fan, fanRu(x.fan)))}: ${x.baholar}`));
  if (ballar.length) qatorlar.push("", L("<b>Ballar</b>", "<b>Баллы</b>"), ...ballar.map((x) => `${esc(L(x.fan, fanRu(x.fan)))}: ${ISH_NOMI[b.til][x.tur]} ${x.ballar}`));
  const bajardi = vazifalar.filter((v) => v.bajardi).length;
  if (vazifalar.length) qatorlar.push("", L(`<b>Uy vazifasi:</b> ${vazifalar.length} tadan ${bajardi} tasini bajardi`, `<b>Домашнее задание:</b> выполнено ${bajardi} из ${vazifalar.length}`));
  return `👤 <b>${esc(b.full_name)}</b>, ${esc(b.class_name)}\n${qatorlar.join("\n")}`;
}

/** Shu haftaning (dushanbadan bugungacha) xulosasi; hech narsa bo'lmasa null */
export async function haftalikXulosa(bolalar: Farzand[], sayt: string): Promise<string | null> {
  const bugun = uzDateStr(), dan = addDays(bugun, -((uzDay() + 6) % 7));
  const qismlar: string[] = [];
  for (const b of bolalar) {
    const matn = await bolaHaftasi(b, dan, bugun);
    if (matn) qismlar.push(matn + (sayt ? `\n<a href="${esc(`${sayt}/ota-ona#${kalitYasa(b.havola)}`)}">${tilda(b.til)("Batafsil", "Подробнее")}</a>` : ""));
  }
  const L = tilda(bolalar.length > 0 && bolalar.every((b) => b.til === "ru") ? "ru" : "uz");
  return qismlar.length ? `<b>${L("Hafta xulosasi", "Итоги недели")}</b>, ${dotDate(dan)} – ${dotDate(bugun)}\n\n${qismlar.join("\n\n")}\n\n${L("Davomat maktabdagi Face ID bo'yicha. Xato bo'lsa, sinf rahbariga ayting.", "Посещаемость отмечает Face ID в школе. Если есть ошибка, сообщите классному руководителю.")}` : null;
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
