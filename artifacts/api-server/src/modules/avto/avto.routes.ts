// "Avto xabarlar" bo'limi: rahbariyat o'z maktabi guruhlariga nima, qaysi kun va soatda ketishini belgilaydi
import { Router, type IRouter, type Request, type Response } from "express";
import { z } from "zod";
import { bellashuvXabari, kunSavoli, sinfHolatlari } from "../../bot/sinf-taklif.js";
import { taklifMatni } from "../../bot/taklif.js";
import { query, queryOne } from "../../lib/db.js";
import { Refusal, replyError } from "../../lib/reply-error.js";
import { getChatsByPurpose } from "../../lib/tg-shared.js";
import { ANNOUNCEMENT_MANAGERS } from "../announcements/audience.js";
import { getAuthUser, requireRole, schoolOf } from "../auth/session.js";
import { BOSHLANGICH, REYTINGLAR, STATISTIKA, TURLAR, tayyor, type AvtoTur, type Sozlama } from "./ombor.js";
import { maktabHisobi, reyting, reytingMatni, reytingRasmi, sinfHisobiMatni, sinfHisoblari } from "./statistika.js";
import { MALUMOT_YOQ, avtoYubor } from "./yubor.js";

const router: IRouter = Router();
const guard = requireRole(...ANNOUNCEMENT_MANAGERS);
const Yozuv = z.object({ yoqilgan: z.boolean(), kun: z.number().int().min(0).max(6), vaqt: z.string().regex(/^(0[7-9]|1\d|20):(00|30)$/), kimga: z.enum(["sinf", "maktab", "hammasi"]) });

interface Maktab { id: number; nom: string }
/** Rahbarga faqat o'z maktabi, bosh adminga guruhi ulangan hamma maktab (baholari yuklangani birinchi) */
async function maktablar(req: Request): Promise<Maktab[]> {
  return query<Maktab>(
    `SELECT m.id, m.nom FROM maktablar m WHERE m.is_active AND CASE WHEN $1::int IS NULL THEN EXISTS (SELECT 1 FROM tg_chats t WHERE t.maktab_id = m.id AND t.purpose IN ('class', 'school', 'teachers')) ELSE m.id = $1 END
      ORDER BY (m.mezon_dan IS NULL), m.id`, [schoolOf(getAuthUser(req.headers.authorization))]);
}
async function maktabOl(req: Request, xom: unknown): Promise<{ maktab: Maktab; hammasi: Maktab[] }> {
  const hammasi = await maktablar(req), maktab = xom === undefined ? hammasi[0] : hammasi.find((m) => m.id === Number(xom));
  if (!maktab) throw new Refusal(404, "Botga guruhi ulangan maktab topilmadi");
  return { maktab, hammasi };
}
function turOl(req: Request): AvtoTur {
  const tur = TURLAR.find((t) => t === req.params["tur"]);
  if (!tur) throw new Refusal(404, "Xabar turi topilmadi");
  return tur;
}
const sorov = (ish: (req: Request) => Promise<unknown>) => async (req: Request, res: Response): Promise<void> => {
  try { await tayyor; res.json(await ish(req)); } catch (err) { replyError(res, err); }
};

router.get("/avto-xabar", guard, sorov(async (req) => {
  const { maktab, hammasi } = await maktabOl(req, req.query["maktab"]);
  const [qatorlar, sinf, umumiy, ustoz, hisob] = await Promise.all([
    query<Sozlama & { tur: string; oxirgi: string | null; natija: string | null }>("SELECT tur, yoqilgan, kun::int AS kun, vaqt, kimga, oxirgi, natija FROM avto_xabar WHERE maktab_id = $1", [maktab.id]),
    getChatsByPurpose("class", maktab.id), getChatsByPurpose("school", maktab.id), getChatsByPurpose("teachers", maktab.id), maktabHisobi(maktab.id),
  ]);
  return {
    maktab: maktab.id, maktablar: hammasi, guruh: { sinf: sinf.filter((c) => c.class_id).length, maktab: umumiy.length + ustoz.length },
    turlar: TURLAR.map((tur) => ({
      yoqilgan: false, kimga: "sinf", oxirgi: null, natija: null, ...BOSHLANGICH[tur], ...qatorlar.find((q) => q.tur === tur), tur,
      sabab: STATISTIKA.includes(tur) && (!hisob || (REYTINGLAR.includes(tur) && hisob.sinflar.length < 3)) ? MALUMOT_YOQ : null,
    })),
  };
}));

router.put("/avto-xabar/:tur", guard, sorov(async (req) => {
  const tur = turOl(req), { maktab } = await maktabOl(req, req.body?.maktab), v = Yozuv.safeParse(req.body);
  if (!v.success) throw new Refusal(400, "Kun yoki vaqt noto'g'ri");
  const { yoqilgan, kun, vaqt, kimga } = v.data;
  await query(
    `INSERT INTO avto_xabar (maktab_id, tur, yoqilgan, kun, vaqt, kimga) VALUES ($1, $2, $3, $4, $5, $6)
     ON CONFLICT (maktab_id, tur) DO UPDATE SET yoqilgan = $3, kun = $4, vaqt = $5, kimga = $6, yangilandi = NOW()`, [maktab.id, tur, yoqilgan, kun, vaqt, REYTINGLAR.includes(tur) ? kimga : "sinf"]);
  return { ok: true };
}));

// Guruhga boradigan xabarning o'zi. Sinfga oid bo'lsa bitta sinf misolida
router.get("/avto-xabar/:tur/namuna", guard, sorov(async (req) => {
  const tur = turOl(req), { maktab } = await maktabOl(req, req.query["maktab"]);
  if (tur === "tanga" || tur === "sertifikat") return { matn: taklifMatni(tur), fayl: tur };
  if (tur === "kop_qoldirgan" || tur === "ozlashtirish") {
    const r = await reyting(maktab.id, tur);
    if (!r) throw new Refusal(409, MALUMOT_YOQ);
    const png = await reytingRasmi(r);
    return { matn: reytingMatni(r), rasm: png && `data:image/png;base64,${png.toString("base64")}` };
  }
  if (tur === "sinf_hisobi") {
    const s = [...(await sinfHisoblari(maktab.id)).values()].sort((a, b) => b.sababsiz - a.sababsiz)[0];
    if (!s) throw new Refusal(409, MALUMOT_YOQ);
    return { sinf: s.sinf, matn: sinfHisobiMatni(s) };
  }
  const idlar = (await getChatsByPurpose("class", maktab.id)).flatMap((c) => (c.class_id ? [String(c.class_id)] : []));
  const holat = [...(await sinfHolatlari(idlar)).values()].sort((a, b) => b.kirgan - a.kirgan)[0];
  if (!holat) throw new Refusal(409, "Botga ulangan sinf guruhi topilmadi");
  if (tur === "bellashuv") return { sinf: holat.nom, matn: bellashuvXabari(holat) };
  const q = kunSavoli(holat.nom);
  return { sinf: holat.nom, savol: { matn: q.savol, variantlar: q.variantlar, togri: q.togri } };
}));

router.post("/avto-xabar/:tur/yubor", guard, sorov(async (req) => {
  const tur = turOl(req), { maktab } = await maktabOl(req, req.body?.maktab);
  const s = await queryOne<{ kimga: Sozlama["kimga"] }>("SELECT kimga FROM avto_xabar WHERE maktab_id = $1 AND tur = $2", [maktab.id, tur]);
  return avtoYubor(maktab.id, tur, s?.kimga ?? "sinf", false);
}));

export default router;
