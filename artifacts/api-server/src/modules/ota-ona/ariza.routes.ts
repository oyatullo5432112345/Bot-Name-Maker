// Kelmaslik arizasi: ota-ona saytdan yoki botdan yuboradi. Kasallikni hujjat bilan sinf rahbari yopadi, to'y, dafn, marosim va
// boshqa sababga sinf rahbari o'tkazgach faqat rahbariyat ruxsat beradi. Rad etilsa kun sababsiz qoladi.
import { Router, type IRouter } from "express";
import { inTransaction, query, queryOne } from "../../lib/db.js";
import { logger } from "../../lib/logger.js";
import { Refusal, replyError } from "../../lib/reply-error.js";
import { CLASS_AND_MANAGE, allow, chosenSchool, isManager, nameOf, type AuthUser } from "../faceid/access.js";
import { IS_HEAD } from "../staff/class-teacher.js";
import { AVTO, DMED_PDF, KUN, arizaQaytar, arizaYubor, avtoOlibTashla, hujjatQosh, matn, otaOnagaAyt, rahbariyatgaAyt, sababliQil } from "./ariza.js";
import { arizaTayyor } from "./ariza-schema.js";
import { RASM_ENG } from "./hujjat.js";
import { dmedHujjatXodimdan, dmedHujjatYoz, hujjatdanOqi } from "./dmed-hujjat.js";
import { bolaniTop } from "./kalit.js";

const router: IRouter = Router();

/** data URL ko'rinishidagi rasm */
function fayl(v: unknown): Buffer | undefined {
  if (typeof v !== "string" || !v) return undefined;
  if (v.length > RASM_ENG * 1.4) throw new Refusal(400, "Rasm juda katta. Kichikroq rasm yuboring");
  return Buffer.from(v.replace(/^data:[^,]*,/, ""), "base64");
}

// POST /ota-ona/ariza { boshi, oxiri, tur, izoh?, rasm? }
router.post("/ota-ona/ariza", async (req, res): Promise<void> => {
  try {
    const bola = await bolaniTop(req);
    res.json({ ok: true, ...(await arizaYubor(bola, req.body ?? {}, fayl(req.body?.rasm))) });
  } catch (err) { replyError(res, err); }
});

// POST /ota-ona/ariza/dmed { pdf } — DMED ma'lumotnomasi: kunlari hujjatning o'zidan olinadi
router.post("/ota-ona/ariza/dmed", async (req, res): Promise<void> => {
  try {
    const bola = await bolaniTop(req), pdf = fayl(req.body?.pdf);
    if (!pdf) throw new Refusal(400, "Fayl yuborilmadi");
    res.json({ ok: true, ...(await dmedHujjatYoz(bola, await hujjatdanOqi(pdf, bola.login))) });
  } catch (err) { replyError(res, err); }
});

// POST /ota-ona/ariza/:id/hujjat { rasm } — kasallik arizasiga chek yoki ma'lumotnoma qo'shish
router.post("/ota-ona/ariza/:id/hujjat", async (req, res): Promise<void> => {
  try {
    const bola = await bolaniTop(req), rasm = fayl(req.body?.rasm);
    if (!rasm) throw new Refusal(400, "Rasm yuborilmadi");
    res.json({ ok: true, ...(await hujjatQosh(bola, req.params["id"]!, rasm)) });
  } catch (err) { replyError(res, err); }
});

// POST /ota-ona/ariza/:id/bekor — hali ko'rilmagan arizani ota-ona qaytarib oladi
router.post("/ota-ona/ariza/:id/bekor", async (req, res): Promise<void> => {
  try {
    await arizaQaytar((await bolaniTop(req)).login, req.params["id"]!);
    res.json({ ok: true });
  } catch (err) { replyError(res, err); }
});

interface Qator { id: string; sinf: string; bosqich: "sinf" | "rahbar"; holat: string; qaror_kim: string; hujjat_bor: boolean; tekshiruv: string; rahbarsiz: boolean; kutdi: boolean }

/** Kim nima qila oladi. Sinf rahbari kasallikni hujjati bo'lsa o'zi yopadi, qolganini rahbariyatga o'tkazadi.
 *  Rahbariyat sinf rahbaridan keyin javob beradi; sinfning rahbari yo'q bo'lsa yoki bir kun javob bermasa, o'zi hal qiladi. */
function huquq(u: AuthUser, a: Qator): "yakun" | "otkaz" | "tekshir" | null {
  const oz = !!u.class_name && u.class_name === a.sinf, rahbar = isManager(u);
  if (a.holat === "tasdiqlandi" && (a.qaror_kim === AVTO || a.qaror_kim === DMED_PDF)) return "tekshir";
  if (a.holat !== "kutilmoqda") return null;
  // Tashxisi bor hujjatni faqat rahbariyat ko'ra oladi, shuning uchun sinf rahbarini kutmasdan javob bersa ham bo'ladi
  if (rahbar) return a.bosqich === "rahbar" || ["qr", "rasm", "dmed"].includes(a.tekshiruv) || oz || a.rahbarsiz || a.kutdi ? "yakun" : null;
  return a.bosqich === "sinf" && oz ? (a.hujjat_bor ? "yakun" : "otkaz") : null;
}
/** Tashxis sinf rahbaridan yashirin: unga faqat dorixona chekining surati va soliq havolasi ochiladi. DMED havolasi va
 *  chek ekani aniqlanmagan suratlarni (ma'lumotnoma bo'lishi mumkin) faqat rahbariyat ko'radi. */
const korinadi = (u: AuthUser) => (isManager(u) ? "TRUE" : "a.tekshiruv IN ('chek', 'takror')");
const HOLATI = `a.bosqich, a.holat, a.qaror_kim, a.tekshiruv <> '' AS hujjat_bor, a.yuborildi < NOW() - INTERVAL '24 hours' AS kutdi,
  NOT EXISTS (SELECT 1 FROM classes c JOIN staff s ON ${IS_HEAD} WHERE c.maktab_id = a.maktab_id AND c.name = o.class_name) AS rahbarsiz`;
const sinfi = (u: AuthUser) => (isManager(u) ? null : String(u.class_name ?? ""));

// GET /arizalar — kutayotganlari va oxirgi 14 kunda ko'rilganlari. Sinf rahbari faqat o'z sinfinikini ko'radi
router.get("/arizalar", allow(CLASS_AND_MANAGE, async (u) => {
  await arizaTayyor;
  const qatorlar = await query<Qator>(
    `SELECT a.id, o.full_name AS ism, o.class_name AS sinf, ${KUN}, a.sabab, a.javob, a.tur, a.tekshiruv, CASE WHEN ${korinadi(u)} THEN a.qr ELSE '' END AS qr, a.sinf_kim, a.hujjat IS NOT NULL AND ${korinadi(u)} AS rasm, ${HOLATI}
       FROM kelmaslik_arizalari a JOIN users o ON o.login = a.login
      WHERE a.maktab_id = $1 AND o.maktab_id = $1 AND ($2::text IS NULL OR o.class_name = $2)
        AND (a.holat = 'kutilmoqda' OR (a.holat <> 'bekor' AND a.qaror_vaqti > NOW() - INTERVAL '14 days'))
      ORDER BY (a.holat = 'kutilmoqda') DESC, a.yuborildi DESC LIMIT 200`, [chosenSchool(u), sinfi(u)]);
  return { arizalar: qatorlar.map(({ rahbarsiz: _r, kutdi: _k, ...a }) => ({ ...a, huquq: huquq(u, { ...a, rahbarsiz: _r, kutdi: _k }) })) };
}));

// POST /arizalar/dmed { pdf } — ma'lumotnomani sinf rahbari yoki rahbariyat yuklaydi, o'quvchi ismidan topiladi
router.post("/arizalar/dmed", allow(CLASS_AND_MANAGE, async (u, req) => {
  const pdf = fayl(req.body?.pdf);
  if (!pdf) throw new Refusal(400, "Fayl yuborilmadi");
  return dmedHujjatXodimdan(pdf, { login: u.login, ism: nameOf(u), maktab: chosenSchool(u), sinf: sinfi(u) });
}));

// GET /arizalar/:id/rasm — hujjat rasmi: rahbariyatga hammasi, sinf rahbariga faqat dorixona cheki
router.get("/arizalar/:id/rasm", allow(CLASS_AND_MANAGE, async (u, req, res) => {
  await arizaTayyor;
  const r = await queryOne<{ hujjat: Buffer }>(
    `SELECT a.hujjat FROM kelmaslik_arizalari a JOIN users o ON o.login = a.login
      WHERE a.id::text = $1 AND a.maktab_id = $2 AND o.maktab_id = $2 AND a.hujjat IS NOT NULL AND ${korinadi(u)} AND ($3::text IS NULL OR o.class_name = $3)`, [req.params["id"], chosenSchool(u), sinfi(u)]);
  if (!r) throw new Refusal(404, "Rasm topilmadi");
  res.set({ "Content-Type": "image/jpeg", "Cache-Control": "private, no-store", "X-Content-Type-Options": "nosniff" }).send(r.hujjat);
}));

// POST /arizalar/:id/qaror { tasdiq: boolean, javob? }
router.post("/arizalar/:id/qaror", allow(CLASS_AND_MANAGE, async (u, req) => {
  const tasdiq = req.body?.tasdiq === true, mid = chosenSchool(u), ism = nameOf(u), javob = tasdiq ? "" : matn(req.body?.javob, 300);
  await arizaTayyor;
  const { a, nima } = await inTransaction(async (tx) => {
    const [a] = await tx<Qator & { login: string; full_name: string; class_name: string; maktab_id: number; boshi: string; oxiri: string; sabab: string }>(
      `SELECT a.id, a.login, o.full_name, o.class_name, o.class_name AS sinf, a.maktab_id, ${KUN}, a.sabab, a.tekshiruv, ${HOLATI}
         FROM kelmaslik_arizalari a JOIN users o ON o.login = a.login
        WHERE a.id::text = $1 AND a.maktab_id = $2 AND o.maktab_id = $2 AND ($3::text IS NULL OR o.class_name = $3) FOR UPDATE OF a`, [req.params["id"], mid, sinfi(u)]);
    const h = a && huquq(u, a);
    if (!a || !h) throw new Refusal(a?.holat === "kutilmoqda" ? 409 : 404, a?.holat !== "kutilmoqda" ? "Ariza topilmadi yoki allaqachon ko'rib chiqilgan"
      : a.bosqich === "sinf" ? "Avval sinf rahbari ko'rib chiqadi" : "Bu ariza rahbariyat javobini kutyapti");
    if (h === "otkaz" && tasdiq) {
      await tx("UPDATE kelmaslik_arizalari SET bosqich = 'rahbar', sinf_kim = $2, sinf_vaqti = NOW() WHERE id = $1", [a.id, ism]);
      return { a, nima: "otdi" as const };
    }
    await tx("UPDATE kelmaslik_arizalari SET holat = $2, javob = $3, qaror_kim = $4, qaror_vaqti = NOW() WHERE id = $1", [a.id, tasdiq ? "tasdiqlandi" : "rad", javob, ism]);
    if (h === "tekshir") {
      // Avtomatik ochilgan kasallik bekor qilinsa, faqat o'sha avtomatik yozilgan kunlar olib tashlanadi
      if (!tasdiq) await avtoOlibTashla(tx, a.login, a.boshi, a.oxiri, a.qaror_kim);
      return { a, nima: tasdiq ? null : "rad" as const };
    }
    if (tasdiq) await sababliQil(tx, a, ism);
    return { a, nima: tasdiq ? "tasdiq" as const : "rad" as const };
  });
  const yoz = (p: Promise<void>) => void p.catch((err) => logger.warn({ err }, "Ariza javobi haqida xabar ketmadi"));
  if (nima) yoz(otaOnagaAyt(a, nima, javob));
  if (nima === "otdi") yoz(rahbariyatgaAyt(a, a));
  return { ok: true, otdi: nima === "otdi" };
}));

export default router;
