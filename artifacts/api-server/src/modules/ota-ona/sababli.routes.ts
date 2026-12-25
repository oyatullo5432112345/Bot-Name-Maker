// Sababli kunlar va ularning rasmiy varaqasi (PDF). O'quvchi va ota-ona faqat o'zinikini, sinf rahbari sinfinikini, rahbariyat hammanikini ko'radi.
import { lotin } from "../../lib/ism.js";
import { Router, type IRouter, type Request, type RequestHandler } from "express";
import { query, queryOne } from "../../lib/db.js";
import { rasmdanPdf, varaqRasmi, type VaraqMalumoti } from "../../lib/hujjat-varaq.js";
import { Refusal, replyError } from "../../lib/reply-error.js";
import { getAuthUser } from "../auth/session.js";
import { CLASS_AND_MANAGE, chosenSchool, isManager, type AuthUser } from "../faceid/access.js";
import { AVTO, TURLAR, type Tur } from "./ariza.js";
import { arizaTayyor } from "./ariza-schema.js";
import { bolaniTop } from "./kalit.js";

const router: IRouter = Router();

interface Kim { maktab: number; login: string | null; sinf: string | null }
/** login — faqat shu o'quvchi, sinf — faqat shu sinf, ikkalasi ham bo'sh — butun maktab */
async function kim(req: Request): Promise<Kim> {
  if (req.headers["x-ota-ona"]) { const b = await bolaniTop(req); return { maktab: b.maktab_id, login: b.login, sinf: null }; }
  const u = getAuthUser(req.headers.authorization) as AuthUser | null;
  if (!u) throw new Refusal(401, "Avtorizatsiya talab etiladi");
  if (u.role === "student") return { maktab: chosenSchool(u), login: u.login, sinf: null };
  if (!CLASS_AND_MANAGE.includes(String(u.role))) throw new Refusal(403, "Ruxsat yo'q");
  return { maktab: chosenSchool(u), login: null, sinf: isManager(u) ? null : String(u.class_name ?? "") };
}

interface Davr { id: string; login: string; ism: string; sinf: string; boshi: string; oxiri: string; tur: Tur; sabab: string; kunlar: number; asos: string; sinf_kim: string; kim: string; vaqt: string; havola: string }

// Tasdiqlangan arizalar va rahbariyat arizasiz o'zi yozgan kunlar. Ketma-ket kunlar (orasida faqat yakshanba) bitta davr bo'ladi
const DAVRLAR = `WITH bola AS (
    SELECT login, full_name, class_name FROM users WHERE maktab_id = $1 AND COALESCE(class_name, '') <> '' AND ($2::text IS NULL OR login = $2) AND ($3::text IS NULL OR class_name = $3)
  ), ariza AS (
    SELECT a.id::text AS id, a.login, a.boshi, a.oxiri, a.tur, a.sabab, a.tekshiruv, a.sinf_kim, a.qaror_kim, a.qr, COALESCE(a.qaror_vaqti, a.yuborildi) AS vaqt
      FROM kelmaslik_arizalari a JOIN bola b USING (login) WHERE a.maktab_id = $1 AND a.holat = 'tasdiqlandi'
  ), kun AS (
    SELECT n.id, n.student_login AS login, n.date, n.reason, n.created_by, n.created_at,
           CASE WHEN n.date - LAG(n.date) OVER w <= CASE WHEN EXTRACT(DOW FROM n.date) = 1 THEN 2 ELSE 1 END THEN 0 ELSE 1 END AS yangi
      FROM absence_notices n JOIN bola b ON b.login = n.student_login
     WHERE NOT EXISTS (SELECT 1 FROM ariza a WHERE a.login = n.student_login AND n.date BETWEEN a.boshi AND a.oxiri)
    WINDOW w AS (PARTITION BY n.student_login, n.reason, n.created_by ORDER BY n.date)
  ), guruh AS (SELECT *, SUM(yangi) OVER (PARTITION BY login, reason, created_by ORDER BY date) AS g FROM kun
  ), hammasi AS (
    SELECT * FROM ariza
    UNION ALL
    SELECT 'k' || MIN(id), login, MIN(date), MAX(date),
           CASE WHEN reason ~* 'kasal|shifokor' THEN 'kasal' WHEN reason ~* 'marosim|\\mto.y' THEN 'marosim' WHEN reason ~* 'dafn|\\mo.lim' THEN 'dafn' ELSE 'boshqa' END,
           reason, 'qolda', '', created_by, '', MIN(created_at) FROM guruh GROUP BY login, reason, created_by, g
  )
  SELECT h.id, h.login, b.full_name AS ism, b.class_name AS sinf, to_char(h.boshi, 'YYYY-MM-DD') AS boshi, to_char(h.oxiri, 'YYYY-MM-DD') AS oxiri, h.tur, h.sabab,
         (SELECT COUNT(*)::int FROM absence_notices n WHERE n.student_login = h.login AND n.date BETWEEN h.boshi AND h.oxiri) AS kunlar,
         h.tekshiruv AS asos, h.sinf_kim, h.qaror_kim AS kim, to_char(h.vaqt AT TIME ZONE 'Asia/Tashkent', 'YYYY-MM-DD') AS vaqt, h.qr AS havola
    FROM hammasi h JOIN bola b USING (login)`;

const ochiq = (fn: (k: Kim, req: Request, res: Parameters<RequestHandler>[1]) => Promise<void>): RequestHandler => async (req, res) => {
  try { await arizaTayyor; res.set("Cache-Control", "private, no-store"); await fn(await kim(req), req, res); } catch (err) { replyError(res, err); }
};

// GET /sababli?sinf=&tur= — oxirgi bir yil
router.get("/sababli", ochiq(async (k, req, res) => {
  const sinf = k.sinf ?? (k.login ? null : String(req.query["sinf"] ?? "") || null), tur = String(req.query["tur"] ?? "");
  const r = await query<Davr>(`${DAVRLAR} WHERE h.oxiri > CURRENT_DATE - 366 AND ($4 = '' OR h.tur = $4) ORDER BY h.boshi DESC, b.full_name LIMIT 300`, [k.maktab, k.login, sinf, tur]);
  res.json({ rahbariyat: !k.login && k.sinf === null, ozi: !!k.login, davrlar: r.map(({ login: _l, havola: _h, asos: _a, ...d }) => ({ ...d, tur: Object.hasOwn(TURLAR, d.tur) ? d.tur : "boshqa" })) });
}));

const DMED_HUJJAT = /^https:\/\/docs\.dmed\.uz\/el-docs\/[\w-]+$/;
const ASOS: Record<string, string> = { dmed: "DMED ma'lumotnomasi", chek: "Dorixona cheki", takror: "Dorixona cheki", qr: "Shifokor hujjati (QR kodli)", rasm: "Hujjat surati", qolda: "Maktab rahbariyati qarori" };

/** asl — DMED hujjati raqami ham yozilsinmi: u bilan tashxisi bor asl hujjat ochiladi, sinf rahbariga berilmaydi */
function varaq(d: Davr, m: { nom: string; tuman: string }, asl: boolean): VaraqMalumoti {
  const tur = Object.hasOwn(TURLAR, d.tur) ? d.tur : "boshqa", nom = { kasal: "Kasallik", marosim: "To'y yoki marosim", dafn: "O'lim, dafn", boshqa: "Boshqa sabab" }[tur];
  const dmed = /^https:\/\/docs\.dmed\.uz\//.test(d.havola) || /DMED/.test(d.kim);
  const izoh = d.sabab.replace(/^(Kasal|To'y yoki marosim|O'lim, dafn)\s*(:\s*)?/i, "").trim().replace(/^\((.*)\)$/, "$1");
  const yakka = d.boshi === d.oxiri;
  const tuman = m.tuman && !m.nom.toLowerCase().includes(m.tuman.toLowerCase()) ? `${lotin(m.tuman)} tumani, ` : "";
  return {
    tashkilot: `${tuman}${m.nom}`,
    sarlavha: "Sababli kelmaganlik varaqasi",
    ostida: [`№ ${d.id.startsWith("k") ? d.id.toUpperCase() : d.id.slice(0, 8).toUpperCase()}`, `Tasdiqlangan sana: ${sana(d.vaqt)}`],
    kataklar: [
      { nom: "O'quvchi F.I.Sh.", matn: [d.ism] }, { nom: "Sinfi", matn: [d.sinf] },
      { nom: "Kelmaganlik sababi", matn: [nom] }, { nom: "Izoh", matn: [izoh] },
      { nom: yakka ? "Sababli kun" : "Sababli kunlar", matn: [yakka ? sana(d.boshi) : `${sana(d.boshi)} - ${sana(d.oxiri)}`] }, { nom: "Dars kunlari soni", matn: [d.kunlar ? `${d.kunlar} kun` : ""] },
      { nom: "Asos", matn: [dmed ? ASOS["dmed"]! : ASOS[d.asos] ?? "Ota-ona arizasi"] }, { nom: "Tasdiqladi", matn: [d.kim === AVTO ? "Chek bo'yicha avtomatik" : /DMED/.test(d.kim) ? "DMED bo'yicha avtomatik" : d.kim, ...(d.sinf_kim && d.sinf_kim !== d.kim ? [`Sinf rahbari: ${d.sinf_kim}`] : [])] },
    ],
    izoh: [
      `${d.ism} ${yakka ? `${sana(d.boshi)} kuni` : `${sana(d.boshi)} dan ${sana(d.oxiri)} gacha`} darslarga sababli kelmagan deb hisoblanadi.`,
      `Varaqa "Ta'lim" platformasida maktab davomati asosida tuzilgan.${tur === "kasal" ? " Tibbiy hujjat o'rnini bosmaydi." : ""}`,
      ...(asl && DMED_HUJJAT.test(d.havola) ? [`DMED hujjat ID: ${d.havola.split("/").pop()}`] : []),
    ],
    imzolar: ["Sinf rahbari", "Maktab direktori"],
  };
}
const sana = (d: string) => d.split("-").reverse().join(".");

// GET /sababli/:id/varaq?tur=pdf|rasm
router.get("/sababli/:id/varaq", ochiq(async (k, req, res) => {
  const [d] = await query<Davr>(`${DAVRLAR} WHERE h.id = $4`, [k.maktab, k.login, k.sinf, req.params["id"]]);
  if (!d) throw new Refusal(404, "Varaqa topilmadi");
  const m = await queryOne<{ nom: string; tuman: string }>("SELECT nom, tuman FROM maktablar WHERE id = $1", [k.maktab]);
  const asl = k.sinf === null; // o'zi, ota-onasi yoki rahbariyat
  const rasm = await varaqRasmi(varaq(d, m ?? { nom: "Maktab", tuman: "" }, asl));
  // DMED bergan asl hujjat manzili: "DMED asl hujjati" tugmasi. Unda tashxis bor, sinf rahbariga yuborilmaydi
  if (asl && DMED_HUJJAT.test(d.havola)) res.set("X-Dmed-Hujjat", d.havola);
  res.set("X-Content-Type-Options", "nosniff");
  if (req.query["tur"] === "rasm") { res.type("image/jpeg").send(rasm); return; }
  res.set("Content-Disposition", `attachment; filename="sababli_${d.boshi}_${d.oxiri}.pdf"`).type("application/pdf").send(await rasmdanPdf(rasm));
}));

export default router;
