// Sertifikat haqiqiyligini tekshirish: QR koddagi havola shu yerga olib keladi. Kirish talab qilinmaydi.
import { Router, type IRouter } from "express";
import { queryOne } from "../../lib/db.js";
import { lotin } from "../../lib/ism.js";
import { Refusal, replyError } from "../../lib/reply-error.js";
import { siteUrl } from "../../lib/site-url.js";
import { COURSE_NAMES, type CourseRole } from "./course.js";
import { tayyor } from "./modul-schema.js";

const router: IRouter = Router();

/** Sayt manzili sozlanmagan bo'lsa bo'sh: unda sertifikatga QR kod qo'yilmaydi */
export const tekshirManzili = (kod: string): string | undefined => {
  const sayt = siteUrl();
  return sayt ? `${sayt}/tekshir/${kod}` : undefined;
};

interface Topildi { ism: string; nom: string; maktab: string | null; tuman: string | null; ball: number | null; jami: number | null; sana: string }
const USTUNLAR = "c.ism, m.nom AS maktab, m.tuman, to_char(c.berilgan AT TIME ZONE 'Asia/Tashkent', 'DD.MM.YYYY') AS sana";

// Faqat sertifikatning o'zida yozilgan ma'lumot qaytadi. Kod tasodifiy, ro'yxatini olib bo'lmaydi
router.get("/kurs/tekshir/:kod", async (req, res): Promise<void> => {
  try {
    await tayyor;
    const kod = String(req.params["kod"]).trim().toUpperCase();
    if (!/^(M-)?[0-9A-F]{10}$/.test(kod)) throw new Refusal(404, "Bunday sertifikat yo'q");
    const s = kod.startsWith("M-")
      ? await queryOne<Topildi>(`SELECT ${USTUNLAR}, c.modul_nom AS nom, c.ball, c.jami FROM kurs_modul_sertifikatlar c LEFT JOIN maktablar m ON m.id = c.maktab_id WHERE c.kod = $1`, [kod])
      : await queryOne<Topildi>(`SELECT ${USTUNLAR}, c.kurs_rol AS nom, NULL AS ball, NULL AS jami FROM kurs_sertifikatlar c LEFT JOIN maktablar m ON m.id = c.maktab_id WHERE c.kod = $1`, [kod]);
    if (!s) throw new Refusal(404, "Bunday sertifikat yo'q");
    res.set("Cache-Control", "no-store").set("X-Robots-Tag", "noindex");
    res.json({ kod, ...s, tuman: s.tuman && lotin(s.tuman), nom: COURSE_NAMES[s.nom as CourseRole] ?? s.nom });
  } catch (err) {
    replyError(res, err);
  }
});

export default router;
