// Avto xabarlarni guruhlarga yuborish: jadval bo'yicha (scheduler) va saytdagi "Hozir yuborish" tugmasidan
import { InputFile } from "grammy";
import { sinfHolatlari, sinfTaklifYubor } from "../../bot/sinf-taklif.js";
import { taklifTugmalari, taklifYubor } from "../../bot/taklif.js";
import { query, queryOne } from "../../lib/db.js";
import { logger } from "../../lib/logger.js";
import { Refusal } from "../../lib/reply-error.js";
import { ikkiTilda, type Til } from "../../lib/til.js";
import { isHoliday } from "../../lib/tatil.js";
import { claimJob, getChatsByPurpose, sleep, tgApi, type LinkedChat } from "../../lib/tg-shared.js";
import { BOSHLANGICH, REYTINGLAR, STATISTIKA, TURLAR, tayyor, type AvtoTur, type Kimga } from "./ombor.js";
import { reyting, reytingMatni, reytingRasmi, sinfHisobiMatni, sinfHisoblari, type Reyting, type SinfHisobi } from "./statistika.js";

export const MALUMOT_YOQ = "Avval Kundalik.com bo'limiga kamida 3 ta sinfning jurnalini yuklang";
const OYNA = 15; // server qayta yonayotgan bo'lsa ham shu daqiqa ichida ketadi

const matnlar = (til: Til, f: (til: Til) => string) => ikkiTilda(til, (t) => [f(t)]).join("\n\n");
interface Sinfli extends LinkedChat { sinf: string }

async function chatlar(mid: number, tur: AvtoTur, kimga: Kimga): Promise<Sinfli[]> {
  const sinf = kimga === "maktab" && REYTINGLAR.includes(tur) ? [] : (await getChatsByPurpose("class", mid)).filter((c) => c.class_id);
  const maktab = kimga === "sinf" || !REYTINGLAR.includes(tur) ? [] : [...await getChatsByPurpose("school", mid), ...await getChatsByPurpose("teachers", mid)];
  const nomlar = new Map((await query<{ id: string; nom: string }>("SELECT id::text AS id, name AS nom FROM classes WHERE maktab_id = $1", [mid])).map((c) => [c.id, c.nom]));
  return [...maktab.map((c) => ({ ...c, sinf: "" })), ...sinf.flatMap((c) => { const nom = nomlar.get(String(c.class_id)); return nom ? [{ ...c, sinf: nom }] : []; })];
}

/** Yuborilsa { ketdi, jami }, avto paytida raqamlar o'zgarmagan bo'lsa null. Yuborib bo'lmasa Refusal */
export async function avtoYubor(mid: number, tur: AvtoTur, kimga: Kimga, avto: boolean): Promise<{ ketdi: number; jami: number; ketmadi: string[] } | null> {
  if (!tgApi) throw new Refusal(503, "Telegram bot sozlanmagan");
  const api = tgApi;
  await tayyor;
  let guruhlar = await chatlar(mid, tur, kimga);
  let r: Reyting | null = null, hisob = new Map<string, SinfHisobi>(), rasm: string | InputFile | null = null;
  if (tur === "kop_qoldirgan" || tur === "ozlashtirish") {
    r = await reyting(mid, tur);
    if (!r) throw new Refusal(409, MALUMOT_YOQ);
  } else if (tur === "sinf_hisobi") {
    hisob = await sinfHisoblari(mid);
    if (!hisob.size) throw new Refusal(409, MALUMOT_YOQ);
    guruhlar = guruhlar.filter((g) => hisob.has(g.sinf));
  }
  if (!guruhlar.length) throw new Refusal(409, "Botga ulangan guruh topilmadi");
  const iz = STATISTIKA.includes(tur) ? JSON.stringify(r ? [r.chorak, r.qatorlar.map((q) => [q.sinf, tur === "ozlashtirish" ? q.foiz : q.sababsiz])] : [...hisob].sort(([a], [b]) => a.localeCompare(b))) : null;
  const eski = await queryOne<{ iz: string | null; oxirgi: string | null }>("SELECT iz, oxirgi FROM avto_xabar WHERE maktab_id = $1 AND tur = $2", [mid, tur]);
  if (avto && iz && eski?.iz === iz) return null;
  const bot = (await api.getMe().catch(() => { throw new Refusal(502, "Telegram javob bermadi. Birozdan keyin qayta urining."); })).username;
  if (r) {
    const png = await reytingRasmi(r);
    if (!png) throw new Refusal(500, "Rasm chizilmadi");
    rasm = new InputFile(png, "reyting.png");
  }
  const holat = tur === "bellashuv" || tur === "savol" ? await sinfHolatlari(guruhlar.map((g) => String(g.class_id))) : null;
  // Band qilish: tugma ikki marta bosilsa yoki jadval bilan bir vaqtga to'g'ri kelsa ikkinchi nusxa ketmaydi
  const b = BOSHLANGICH[tur];
  const band = await queryOne(
    `INSERT INTO avto_xabar (maktab_id, tur, kun, vaqt, oxirgi) VALUES ($1, $2, $3, $4, NOW())
     ON CONFLICT (maktab_id, tur) DO UPDATE SET oxirgi = NOW() WHERE avto_xabar.oxirgi IS NULL OR avto_xabar.oxirgi < NOW() - INTERVAL '10 minutes' RETURNING tur`, [mid, tur, b.kun, b.vaqt]);
  if (!band) throw new Refusal(409, "Bu xabar hozirgina yuborilgan. 10 daqiqadan keyin qayta yuborish mumkin.");
  let ketdi = 0;
  const ketmadi: string[] = [];
  for (const g of guruhlar) {
    const chat = Number(g.chat_id), reply_markup = taklifTugmalari(bot, g.til);
    try {
      if (r) {
        const m = await api.sendPhoto(chat, rasm!, { caption: matnlar(g.til, (til) => reytingMatni(r, til)), parse_mode: "HTML", reply_markup });
        rasm = m.photo?.at(-1)?.file_id ?? rasm; // rasm Telegram'ga bir marta yuklanadi
      } else if (tur === "sinf_hisobi") await api.sendMessage(chat, matnlar(g.til, (til) => sinfHisobiMatni(hisob.get(g.sinf)!, til)), { parse_mode: "HTML", reply_markup });
      else if (tur === "bellashuv" || tur === "savol") await sinfTaklifYubor(api, chat, tur, holat!.get(String(g.class_id))!, bot);
      else await taklifYubor(api, chat, tur as "tanga" | "sertifikat", bot, g.til);
      ketdi++;
    } catch (err) {
      ketmadi.push(g.sinf || g.title || "Maktab guruhi");
      logger.warn({ err, chat, tur }, "Avto xabar guruhga yuborilmadi");
    }
    await sleep(60);
  }
  await query("UPDATE avto_xabar SET oxirgi = CASE WHEN $3 THEN oxirgi ELSE $4::timestamptz END, iz = CASE WHEN $3 THEN $5 ELSE iz END WHERE maktab_id = $1 AND tur = $2", [mid, tur, ketdi > 0, eski?.oxirgi ?? null, iz]);
  await natijaYoz(mid, tur, ketdi ? `${ketdi} ta guruhga yuborildi${ketmadi.length ? `, yetib bormadi: ${ketmadi.join(", ")}` : ""}` : "Yetib bormadi. Bot guruhda turganini tekshiring");
  if (!ketdi) throw new Refusal(502, "Telegram xabarni qabul qilmadi. Bot guruhda turganini tekshiring.");
  return { ketdi, jami: guruhlar.length, ketmadi };
}

const natijaYoz = (mid: number, tur: AvtoTur, natija: string) => query("UPDATE avto_xabar SET natija = $3 WHERE maktab_id = $1 AND tur = $2", [mid, tur, natija]);

/** Har daqiqada: vaqti kelgan xabarlar. Ta'til kunida yuborilmaydi; bugungi soat o'tgandan keyin yoqilgan xabar keyingi safardan boshlanadi */
export async function avtoXabarlar(sana: string, kun: number, daqiqa: number): Promise<void> {
  await tayyor;
  const vaqt = (d: number) => `${String(Math.floor(d / 60)).padStart(2, "0")}:${String(d % 60).padStart(2, "0")}`;
  const navbat = await query<{ maktab_id: number; tur: string; kimga: Kimga }>(
    `SELECT a.maktab_id, a.tur, a.kimga FROM avto_xabar a JOIN maktablar m ON m.id = a.maktab_id AND m.is_active
      WHERE a.yoqilgan AND a.kun IN (0, $1) AND a.vaqt <= $2 AND a.vaqt > $3 AND a.yangilandi < (($4 || ' ' || a.vaqt)::timestamp AT TIME ZONE 'Asia/Tashkent')`, [kun, vaqt(daqiqa), vaqt(Math.max(0, daqiqa - OYNA)), sana]);
  for (const n of navbat) {
    const tur = TURLAR.find((t) => t === n.tur);
    if (!tur || await isHoliday(n.maktab_id) || !(await claimJob(`avto:${tur}:${sana}:${n.maktab_id}`))) continue;
    try {
      if (!(await avtoYubor(n.maktab_id, tur, n.kimga, true))) await natijaYoz(n.maktab_id, tur, "Raqamlar o'zgarmagani uchun qayta yuborilmadi");
    } catch (err) {
      if (err instanceof Refusal) await natijaYoz(n.maktab_id, tur, err.message);
      logger.warn({ err, maktab: n.maktab_id, tur }, "Avto xabar ketmadi");
    }
  }
}
