// 5 bosqichli modullar: bosqichlar ketma-ket ochiladi, oxirida modul sertifikati beriladi.
import { Router, type IRouter, type Request, type Response } from "express";
import { randomBytes } from "node:crypto";
import { inTransaction, query, queryOne, type Db } from "../../lib/db.js";
import { generateCertificatePNG } from "../../lib/certificate-generator.js";
import { isoUtc } from "../../lib/iso-utc.js";
import { Refusal, replyError } from "../../lib/reply-error.js";
import { COURSE_NAMES, requireLearner, type Learner } from "./course.js";
import { guruhHolati } from "./guruh.js";
import { tayyor } from "./modul-schema.js";
import { BOSQICHLAR, KERAK_SONIYA, MODULLAR, URINISH_SONI, aralash, majburiyModul, mashqlar, otishBali, yopiq, type Modul } from "./modullar.js";
import { tekshirManzili } from "./tekshir.routes.js";

const router: IRouter = Router();

interface Holat { bosqich: number; togrilar: string[]; urinish: number; xato: number; soniya: number; qulf: string | null }
const BOSH: Holat = { bosqich: 0, togrilar: [], urinish: 0, xato: 0, soniya: 0, qulf: null };
/** qulf: yakuniy tekshiruv qachon ochiladi (hozir yopiq bo'lsagina) */
const HOLAT = `SELECT bosqich, togrilar, urinish, xato, FLOOR(soniya)::int AS soniya, CASE WHEN qulf_gacha > NOW() THEN ${isoUtc("qulf_gacha")} END AS qulf
                 FROM kurs_modul_holat WHERE login = $1 AND modul_id = $2`;

const amal = (fn: (u: Learner, req: Request, res: Response) => Promise<unknown>) => async (req: Request, res: Response): Promise<void> => {
  try {
    const u = requireLearner(req);
    await tayyor;
    const natija = await fn(u, req, res);
    if (!res.headersSent) res.json(natija);
  } catch (err) {
    replyError(res, err);
  }
};

function modulOl(u: Learner, req: Request): Modul {
  const m = MODULLAR[u.course].find((x) => x.id === req.params["id"]);
  if (!m) throw new Refusal(404, "Modul topilmadi");
  return m;
}

/** Majburiy modulsiz boshqasi boshlanmaydi, oldin boshlangani davom etadi */
async function navbatiKeldimi(u: Learner, m: Modul, bosqich: number): Promise<void> {
  const b = majburiyModul(u.course);
  if (!b || b.id === m.id || bosqich > 0) return;
  if (!(await queryOne("SELECT 1 FROM kurs_modul_sertifikatlar WHERE login = $1 AND modul_id = ANY($2)", [u.login, [b.id, m.id]]))) {
    throw new Refusal(409, `Avval "${b.nom}" modulini tugating`);
  }
}
async function amalBajarildimi(u: Learner, m: Modul): Promise<void> {
  if (m.amal && !(await guruhHolati(u.login)).tayyor) throw new Refusal(409, "Avval botni sinf guruhingizga ulang");
}

/** Bitta odamning amallari navbat bilan bajariladi: ikki marta bosilsa ham holat buzilmaydi */
function navbat<R>(u: Learner, m: Modul, fn: (db: Db, h: Holat) => Promise<R>): Promise<R> {
  return inTransaction(async (db) => {
    await db("SELECT pg_advisory_xact_lock(hashtext($1))", [`kurs-modul:${u.login}`]);
    await db("INSERT INTO kurs_modul_holat (login, modul_id) VALUES ($1, $2) ON CONFLICT DO NOTHING", [u.login, m.id]);
    const [h] = await db<Holat>(HOLAT, [u.login, m.id]);
    return fn(db, h!);
  });
}

const sertifikatlar = (login: string) => query<{ modul_id: string }>(
  `SELECT kod, modul_id, modul_nom, kurs_rol, ball, jami, ${isoUtc("berilgan")} AS berilgan
     FROM kurs_modul_sertifikatlar WHERE login = $1 ORDER BY berilgan DESC`, [login]);

// Kurs modullari, har birida nechta bosqich tugagani va olingan sertifikatlar
router.get("/kurs/modullar", amal(async (u) => {
  const [holatlar, serts] = await Promise.all([
    query<{ modul_id: string; bosqich: number; soniya: number }>("SELECT modul_id, bosqich, FLOOR(soniya)::int AS soniya FROM kurs_modul_holat WHERE login = $1", [u.login]),
    sertifikatlar(u.login),
  ]);
  const shart = majburiyModul(u.course);
  const ochilgan = !shart || serts.some((s) => s.modul_id === shart.id);
  return {
    rol: u.course,
    kurs_nomi: COURSE_NAMES[u.course],
    modullar: MODULLAR[u.course].map((m) => {
      const h = holatlar.find((x) => x.modul_id === m.id);
      const yopiq = !ochilgan && m !== shart && !h?.bosqich && !serts.some((s) => s.modul_id === m.id);
      return { id: m.id, nom: m.nom, rasm: m.rasm, daqiqa: m.daqiqa, bosqich: h?.bosqich ?? 0, soniya: h?.soniya ?? 0, yopiq, amal: m.amal ?? null };
    }),
    sertifikatlar: serts,
  };
}));

// Modul mazmuni: faqat ochilgan bosqichlar yuboriladi
router.get("/kurs/modullar/:id", amal(async (u, req) => {
  const m = modulOl(u, req);
  const [h, sert] = await Promise.all([
    queryOne<Holat>(HOLAT, [u.login, m.id]),
    queryOne<{ kod: string }>("SELECT kod FROM kurs_modul_sertifikatlar WHERE login = $1 AND modul_id = $2", [u.login, m.id]),
  ]);
  const { bosqich, togrilar, urinish, xato, soniya, qulf } = h ?? BOSH;
  await navbatiKeldimi(u, m, bosqich);
  const ochiq = <T>(n: number, qiymat: T) => (bosqich >= n - 1 ? qiymat : null);
  // Har urinishdan keyin savollar ham, javoblar ham boshqacha tartibda chiqadi
  const kalit = `${u.login}|${m.id}|${urinish}|`;
  return {
    id: m.id, nom: m.nom, rasm: m.rasm, daqiqa: m.daqiqa, bosqich, sertifikat: sert?.kod ?? null, otish: otishBali(u.course),
    qulf: sert ? null : qulf, qolgan_urinish: URINISH_SONI - xato,
    soniya, kerak_soniya: KERAK_SONIYA,
    maqsad: m.maqsad,
    dars: ochiq(2, { video: m.video, slaydlar: m.slaydlar }),
    amal: m.amal ?? null,
    misol: ochiq(3, m.misol),
    savollar: ochiq(4, {
      oqitish: aralash(m.oqitish, (s) => s.id, kalit).map((s) => yopiq(s, kalit)),
      keys: { ...m.keys, bosqichlar: m.keys.bosqichlar.map((s) => yopiq(s, kalit)) },
      togrilar,
    }),
    yakuniy: h?.qulf || soniya < KERAK_SONIYA ? null : ochiq(5, aralash(m.yakuniy, (s) => s.id, kalit).map((s) => (
      { id: s.id, savol: s.savol, variantlar: aralash(s.javoblar, String, kalit + s.id) }
    ))),
  };
}));

// Guruh ulash bosqichi: sahifa shu yerdan ulangan-ulanmaganini kuzatadi
router.get("/kurs/guruh-holati", amal((u) => guruhHolati(u.login)));

// Qatnashish vaqti. Sahifa ochiq va odam faol paytda har 15 soniyada keladi, vaqtni server o'zi o'lchaydi.
// davom=false: yangi sanoq boshlandi (sahifa ochildi yoki tanaffusdan qaytildi), oldingi oraliq qo'shilmaydi
router.post("/kurs/modullar/:id/vaqt", amal(async (u, req) => {
  const m = modulOl(u, req);
  const davom = (req.body as { davom?: unknown } | undefined)?.davom === true;
  return navbat(u, m, async (db) => {
    const [h] = await db<{ soniya: number }>(
      `UPDATE kurs_modul_holat SET vaqt_belgi = NOW(),
              soniya = soniya + CASE WHEN $3 AND vaqt_belgi > NOW() - INTERVAL '40 seconds' THEN EXTRACT(EPOCH FROM NOW() - vaqt_belgi) ELSE 0 END
        WHERE login = $1 AND modul_id = $2 RETURNING FLOOR(soniya)::int AS soniya`, [u.login, m.id, davom]);
    return { soniya: h!.soniya };
  });
}));

// 1-3 bosqichni tugatish. { bosqich }
router.post("/kurs/modullar/:id/bosqich", amal(async (u, req) => {
  const m = modulOl(u, req);
  const n = Number((req.body as { bosqich?: unknown } | undefined)?.bosqich);
  if (![1, 2, 3].includes(n)) throw new Refusal(400, "Bosqich noto'g'ri");
  if (n === 3) await amalBajarildimi(u, m);
  return navbat(u, m, async (db, h) => {
    await navbatiKeldimi(u, m, h.bosqich);
    if (h.bosqich >= n) return { bosqich: h.bosqich };
    if (h.bosqich !== n - 1) throw new Refusal(409, "Avval oldingi bosqichni tugating");
    await db("UPDATE kurs_modul_holat SET bosqich = $3, updated_at = NOW() WHERE login = $1 AND modul_id = $2", [u.login, m.id, n]);
    return { bosqich: n };
  });
}));

// 4-bosqich: bitta savolga javob. Xato bo'lsa sababi aytiladi va qayta urinish mumkin. { savol, javob }
router.post("/kurs/modullar/:id/javob", amal(async (u, req) => {
  const m = modulOl(u, req);
  const body = (req.body ?? {}) as { savol?: unknown; javob?: unknown };
  const hammasi = mashqlar(m);
  const savol = hammasi.find((s) => s.id === body.savol);
  const v = savol?.variantlar.find((x) => x.matn === body.javob);
  if (!savol || !v) throw new Refusal(400, "Javobni tanlang");
  return navbat(u, m, async (db, h) => {
    if (h.bosqich < 3) throw new Refusal(409, "Avval oldingi bosqichni tugating");
    let bosqich = h.bosqich;
    if (v.togri && !h.togrilar.includes(savol.id)) {
      const togrilar = [...h.togrilar, savol.id];
      if (hammasi.every((s) => togrilar.includes(s.id))) bosqich = Math.max(bosqich, 4);
      await db("UPDATE kurs_modul_holat SET togrilar = $3::jsonb, bosqich = $4, updated_at = NOW() WHERE login = $1 AND modul_id = $2",
        [u.login, m.id, JSON.stringify(togrilar), bosqich]);
    }
    return { togri: !!v.togri, izoh: v.izoh, bosqich };
  });
}));

// 5-bosqich: yakuniy tekshiruv. O'tsa sertifikat beriladi. { javoblar: { [savol_id]: "matn" } }
router.post("/kurs/modullar/:id/yakun", amal(async (u, req) => {
  const m = modulOl(u, req);
  const xom = (req.body as { javoblar?: unknown } | undefined)?.javoblar;
  const javoblar = (xom && typeof xom === "object" ? xom : {}) as Record<string, unknown>;
  if (!m.yakuniy.every((s) => s.javoblar.includes(String(javoblar[s.id])))) throw new Refusal(400, "Hamma savolga javob bering");
  await amalBajarildimi(u, m);
  return navbat(u, m, async (db, h) => {
    if (h.bosqich < 4) throw new Refusal(409, "Avval oldingi bosqichni tugating");
    const [olgan] = await db<{ kod: string }>("SELECT kod FROM kurs_modul_sertifikatlar WHERE login = $1 AND modul_id = $2", [u.login, m.id]);
    if (olgan) throw new Refusal(409, "Siz bu modul sertifikatini olgansiz");
    if (h.soniya < KERAK_SONIYA) throw new Refusal(409, `Modulda kamida ${KERAK_SONIYA / 60} daqiqa qatnashing`);
    if (h.qulf) throw new Refusal(409, "Yakuniy tekshiruv hozircha yopiq. Darslarni takrorlab turing");
    const natijalar = m.yakuniy.map((s) => {
      const togri = javoblar[s.id] === s.javoblar[0];
      return { id: s.id, savol: s.savol, togri, izoh: togri ? "" : s.izoh };
    });
    const ball = natijalar.filter((x) => x.togri).length;
    const otdi = ball >= otishBali(u.course);
    const xato = otdi ? 0 : h.xato + 1, qulflandi = xato >= URINISH_SONI;
    // Qulflansa modul boshidan o'tiladi: dars, misol va savollar yana bajariladi
    await db(
      `UPDATE kurs_modul_holat SET urinish = urinish + 1, bosqich = $3, xato = $4, togrilar = CASE WHEN $5 THEN '[]'::jsonb ELSE togrilar END,
              qulf_gacha = CASE WHEN $5 THEN NOW() + INTERVAL '1 day' END, updated_at = NOW() WHERE login = $1 AND modul_id = $2`,
      [u.login, m.id, otdi ? BOSQICHLAR : qulflandi ? 0 : h.bosqich, qulflandi ? 0 : xato, qulflandi]);
    if (otdi) {
      await db(
        `INSERT INTO kurs_modul_sertifikatlar (kod, login, modul_id, modul_nom, kurs_rol, ism, maktab_id, ball, jami)
         VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9) ON CONFLICT (login, modul_id) DO NOTHING`,
        [`M-${randomBytes(5).toString("hex").toUpperCase()}`, u.login, m.id, m.nom, u.course, u.fullName, u.school, ball, m.yakuniy.length]);
    }
    const [sert] = await db<{ kod: string }>("SELECT kod FROM kurs_modul_sertifikatlar WHERE login = $1 AND modul_id = $2", [u.login, m.id]);
    return { ball, jami: m.yakuniy.length, otdi, qulflandi, natijalar, sertifikat: sert?.kod ?? null };
  });
}));

// Sertifikat rasmi: faqat egasiga
router.get("/kurs/modul-sertifikat/:kod", amal(async (u, req, res) => {
  const s = await queryOne<{ kod: string; ism: string; modul_nom: string; ball: number; jami: number; sana: string; maktab: string | null; tuman: string | null }>(
    `SELECT c.kod, c.ism, c.modul_nom, c.ball, c.jami, m.nom AS maktab, m.tuman, to_char(c.berilgan AT TIME ZONE 'Asia/Tashkent', 'DD.MM.YYYY') AS sana
       FROM kurs_modul_sertifikatlar c LEFT JOIN maktablar m ON m.id = c.maktab_id WHERE c.kod = $1 AND c.login = $2`,
    [String(req.params["kod"]), u.login]);
  if (!s) throw new Refusal(404, "Sertifikat topilmadi");
  const png = await generateCertificatePNG({
    fullName: s.ism, role: u.role, date: s.sana, school: s.maktab ?? "Ta'lim platformasi", tuman: s.tuman,
    course: { name: s.modul_nom, code: s.kod, tekshir: tekshirManzili(s.kod), modul: { ball: s.ball, jami: s.jami } },
  });
  res.set("Content-Type", "image/png").set("Cache-Control", "private, no-store").send(png);
}));

export default router;
