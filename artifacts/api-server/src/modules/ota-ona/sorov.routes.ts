// Ota-onalarni botga ulash: umumiy QR kod, sinf guruhiga taklif, ulanish so'rovlari va nechta ota-ona ulangani.
import { InlineKeyboard } from "grammy";
import { Router, type IRouter, type Request } from "express";
import { query, queryOne } from "../../lib/db.js";
import { Refusal, replyError } from "../../lib/reply-error.js";
import { botNomi } from "../../lib/telegram-api.js";
import { claimJob, getClassChats, sleep, uzDateStr } from "../../lib/tg-shared.js";
import { ikkiTilda, tilda, tilTayyor, type Til } from "../../lib/til.js";
import { maktabNomi, rasmiyXabar, rasmiyYubor } from "../../lib/xabar.js";
import { MANAGE, nameOf, type AuthUser } from "../faceid/access.js";
import { isMsgPaused } from "../faceid/settings.js";
import { getAuthUser, schoolOf } from "../auth/session.js";
import { guard } from "../auth/student-ids.routes.js";
import { classOfStaff } from "../staff/class-teacher.js";
import { namunaSinf } from "../admin/namuna.js";
import { kutayotganlar, sorovQarori, tayyor } from "./sorov.js";

const router: IRouter = Router();

interface Doira { u: AuthUser; mid: number | null; rahbar: boolean; /** sinf rahbarining sinfi */ sinf: string | null }
async function doira(req: Request): Promise<Doira> {
  const u = getAuthUser(req.headers.authorization) as AuthUser;
  const mid = schoolOf(u);
  if (MANAGE.includes(u.role)) return { u, mid, rahbar: true, sinf: null };
  const me = await queryOne<{ id: string; class_id: string | null }>("SELECT id, class_id FROM staff WHERE id::text = $1", [String(u["id"])]);
  return { u, mid, rahbar: false, sinf: me ? (await classOfStaff(me.id, me.class_id))?.id ?? null : namunaSinf(u)?.id ?? null };
}
const maktabi = (d: Doira): number => { if (d.mid === null) throw new Refusal(400, "Avval maktabni tanlang"); return d.mid; };

interface Sinf { id: string; nom: string; til: Til; jami: number; ulangan: number; guruh: boolean }
const sinflar = async (mid: number) => { await Promise.all([tayyor, tilTayyor]); return query<Sinf>(
  `SELECT c.id::text AS id, c.name AS nom, COALESCE(c.til, 'uz') AS til, COUNT(u.id)::int AS jami,
          COUNT(u.id) FILTER (WHERE EXISTS (SELECT 1 FROM ota_ona_havolalar h JOIN ota_ona_telegram t ON t.havola_id = h.id WHERE h.login = u.login AND h.bekor IS NULL))::int AS ulangan,
          EXISTS (SELECT 1 FROM tg_chats g WHERE g.purpose = 'class' AND g.class_id = c.id) AS guruh
     FROM classes c JOIN users u ON u.class_name = c.name AND u.maktab_id = c.maktab_id
    WHERE c.maktab_id = $1 AND c.name <> '' GROUP BY c.id`, [mid]).then((l) => l.sort((a, b) => a.nom.localeCompare(b.nom, undefined, { numeric: true }))); };

const havola = (bot: string, qism: string) => `https://t.me/${bot}?start=${qism}`;
function bot(): string {
  const nom = botNomi();
  if (!nom) throw new Refusal(503, "Telegram bot hali javob bermadi. Bir daqiqadan keyin qayta oching.");
  return nom;
}
/** Rahbariyat istagan sinfini, sinf rahbari faqat o'zinikini oladi */
async function tanla(d: Doira, wanted: unknown): Promise<{ mid: number; hamma: Sinf[]; sinf: Sinf | null }> {
  const mid = maktabi(d), hamma = await sinflar(mid), nom = String(wanted ?? "").trim();
  const sinf = hamma.find((s) => (d.rahbar ? s.nom === nom : s.id === d.sinf)) ?? null;
  if (!sinf && (!d.rahbar || nom)) throw new Refusal(400, d.rahbar ? "Bu sinfda o'quvchi yo'q" : "Sizga o'quvchisi bor sinf biriktirilmagan. Maktab ma'muriyatiga ayting.");
  return { mid, hamma, sinf };
}

// GET /ota-ona/botga?class_name= — QR manzili va ulanganlar soni. Rahbariyat sinfsiz so'rasa, maktabniki va hamma sinflar
router.get("/ota-ona/botga", guard, async (req, res): Promise<void> => {
  try {
    const d = await doira(req), { mid, hamma, sinf } = await tanla(d, req.query["class_name"]);
    const yuz = await queryOne("SELECT 1 FROM face_profiles f JOIN users u ON u.login = f.student_login WHERE u.maktab_id = $1 AND f.consent LIMIT 1", [mid]);
    const jam = (k: "jami" | "ulangan") => hamma.reduce((n, s) => n + s[k], 0);
    res.set("Cache-Control", "no-store").json({
      maktab: await maktabNomi(mid), yuz: Boolean(yuz), havola: havola(bot(), sinf ? `ooc_${sinf.id}` : `oos_${mid}`),
      ...(sinf ? { sinf: sinf.nom, rus: sinf.til === "ru", jami: sinf.jami, ulangan: sinf.ulangan, guruh: sinf.guruh ? 1 : 0, sinflar: [] }
        : { sinf: null, rus: hamma.some((s) => s.til === "ru"), jami: jam("jami"), ulangan: jam("ulangan"), guruh: hamma.filter((s) => s.guruh).length, sinflar: hamma.map(({ nom, jami, ulangan }) => ({ nom, jami, ulangan })) }),
    });
  } catch (err) { replyError(res, err); }
});

// POST /ota-ona/botga/guruhga { class_name } — taklif sinf guruhiga; rahbariyat sinf yozmasa, hamma ulangan guruhga
router.post("/ota-ona/botga/guruhga", guard, async (req, res): Promise<void> => {
  try {
    const d = await doira(req), { mid, hamma, sinf } = await tanla(d, req.body?.class_name);
    if (await isMsgPaused(mid)) throw new Refusal(409, "Xabarlar pauzada. Avval pauzani o'chiring");
    const kimga = (sinf ? [sinf] : hamma).filter((s) => s.guruh), nom = bot(), maktab = await maktabNomi(mid);
    if (!kimga.length) throw new Refusal(409, "Sinf guruhi botga ulanmagan");
    let yuborildi = 0, takror = 0;
    for (const s of kimga) {
      if (!(await claimJob(`ota-ona-taklif:${uzDateStr()}:${s.id}`))) { takror++; continue; }
      const L = tilda(s.til);
      const matn = ikkiTilda(s.til, (til) => rasmiyXabar({ til, maktab, sinf: s.nom, nom: tilda(til)("👨‍👩‍👧 Hurmatli ota-onalar!", "👨‍👩‍👧 Уважаемые родители!") }, [tilda(til)(
        "Farzandingizga Telegramda ulaning. Shaxsiy chatingizga keladi:\n🏫 maktabga kelgani va ketgani\n📊 har shanba davomat, baholar va uy vazifasi\n📝 kelolmasa, arizani shu yerdan yuborasiz\n\n<b>Qanday ulanadi?</b>\n1. Pastdagi tugmani bosing\n2. Farzandingizning familiyasi va ismini yozing\n3. Sinf rahbari tasdiqlaydi",
        "Подключитесь к ребёнку в Telegram. В личный чат приходит:\n🏫 когда пришёл в школу и ушёл\n📊 каждую субботу посещаемость, оценки и домашнее задание\n📝 если не сможет прийти, заявление отправляете отсюда\n\n<b>Как подключиться?</b>\n1. Нажмите кнопку ниже\n2. Напишите фамилию и имя ребёнка\n3. Классный руководитель подтвердит")]));
      const reply_markup = new InlineKeyboard().url(L("👨‍👩‍👧 Farzandimga ulanish", "👨‍👩‍👧 Подключиться"), havola(nom, `ooc_${s.id}`));
      let ketdi = false;
      for (const ch of await getClassChats(s.id)) { if (await rasmiyYubor(ch.chat_id, "elon", matn, { reply_markup })) ketdi = true; await sleep(80); }
      if (ketdi) yuborildi++;
    }
    if (!yuborildi) throw new Refusal(409, takror ? "Taklif bugun yuborilgan. Ertaga yana yuborsa bo'ladi." : "Guruhga yuborilmadi. Bot guruhdan chiqarilgan bo'lishi mumkin.");
    res.json({ yuborildi });
  } catch (err) { replyError(res, err); }
});

// GET /ota-ona/sorovlar — tasdiq kutayotgan ota-onalar
router.get("/ota-ona/sorovlar", guard, async (req, res): Promise<void> => {
  try {
    const d = await doira(req);
    const l = d.mid === null || (!d.rahbar && !d.sinf) ? [] : await kutayotganlar(d.mid, d.sinf);
    res.set("Cache-Control", "no-store").json({ sorovlar: l.map(({ id, ism, username, telefon, kim, yuborildi, bola, sinf, oquvchi_akkaunti, raqam_mos }) => ({ id, ism, username, telefon, kim, yuborildi, bola, sinf, oquvchi_akkaunti, raqam_mos })) });
  } catch (err) { replyError(res, err); }
});

// POST /ota-ona/sorovlar/:id/qaror { tasdiq }
router.post("/ota-ona/sorovlar/:id/qaror", guard, async (req, res): Promise<void> => {
  try {
    const d = await doira(req), mid = maktabi(d);
    if (typeof req.body?.tasdiq !== "boolean") throw new Refusal(400, "Tasdiqlash yoki rad etishni tanlang");
    await sorovQarori(String(req.params["id"]), req.body.tasdiq, nameOf(d.u), (s) => s.maktab_id === mid && (d.rahbar || (!!d.sinf && s.sinf_id === d.sinf)));
    res.json({ ok: true });
  } catch (err) { replyError(res, err); }
});

export default router;
