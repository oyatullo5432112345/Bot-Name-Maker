// Botga ulangan ota-onaga: farzandi maktabga keldi, ketdi yoki shu paytgacha kelmadi.
import { InlineKeyboard } from "grammy";
import { query } from "../../lib/db.js";
import { logger } from "../../lib/logger.js";
import { esc, sendTrackedMessage, sleep, uzDateStr } from "../../lib/tg-shared.js";
import { oquvchiTili, tilda } from "../../lib/til.js";
import { qisqaIsm } from "../ota-ona/sorov.js";
import { otaOnaTelegramlari } from "../ota-ona/telegram.js";
import type { ClassRoster } from "./roster.js";
import { uzTime } from "./clock.js";

type L = (uz: string, ru: string) => string;

/** Kimlarga ketganini qaytaradi. Shu kungi oldingi xabar yangisiga almashadi, takror bo'lmaydi */
export async function otaOnaga(login: string, kind: "in" | "out" | "yoq", matn: (l: L, ism: string) => string, tugma?: (l: L) => InlineKeyboard): Promise<number[]> {
  const { ism, telegramlar } = await otaOnaTelegramlari(login);
  if (!telegramlar.length) return [];
  const l = tilda(await oquvchiTili(login)), t = matn(l, `<b>${esc(qisqaIsm(ism))}</b>`);
  await Promise.all(telegramlar.map((id) => sendTrackedMessage(id, t, { login, date: uzDateStr(), kind }, tugma && { reply_markup: tugma(l) })));
  return telegramlar;
}

/** Smena xulosasi paytida hali kelmaganlar. Yuzi kiritilmagan bola va kiosk ishlamagan sinf haqida "kelmadi" deyilmaydi */
export async function kelmadiXabari(c: ClassRoster): Promise<void> {
  try {
    const bugun = uzDateStr();
    const yuzli = new Set((await query<{ login: string }>(
      `SELECT f.student_login AS login FROM face_profiles f WHERE f.student_login = ANY($1) AND f.consent AND (f.created_at AT TIME ZONE 'Asia/Tashkent')::date < $2::date
          AND NOT EXISTS (SELECT 1 FROM face_chronic ch WHERE ch.student_login = f.student_login AND (ch.until IS NULL OR ch.until >= $2::date))`,
      [c.rows.map((r) => r.login), bugun])).map((r) => r.login));
    const yuzlilar = c.rows.filter((r) => yuzli.has(r.login));
    const kelgan = yuzlilar.filter((r) => r.state === "present" || r.state === "late").length;
    if (kelgan * 2 < yuzlilar.length) return;
    for (const r of yuzlilar) {
      if (r.state !== "unexcused") continue;
      const ids = await otaOnaga(r.login, "yoq", (l, ism) => l(`❗️ ${ism} soat ${uzTime()} gacha maktabga kelmadi (Face ID).\n\nKasal yoki boshqa sababi bo'lsa, ariza yuboring. Maktabda bo'lsa, sinf rahbariga ayting.`,
        `❗️ ${ism}: к ${uzTime()} не отмечен(а) в школе (Face ID).\n\nЕсли ребёнок болеет или есть другая причина, отправьте заявление. Если он в школе, сообщите классному руководителю.`),
        (l) => new InlineKeyboard().text(l("✍️ Ariza yuborish", "✍️ Отправить заявление"), "oa:yangi"));
      if (ids.length) await sleep(60);
    }
  } catch (err) { logger.warn({ err, sinf: c.name }, "Kelmaganlar haqida ota-onaga xabar ketmadi"); }
}
