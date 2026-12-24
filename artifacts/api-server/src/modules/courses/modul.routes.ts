// 5 bosqichli modullar: bosqichlar ketma-ket ochiladi, oxirida modul sertifikati beriladi.
import { Router, type IRouter, type Request, type Response } from "express";
import { randomBytes } from "node:crypto";
import { inTransaction, query, queryOne, type Db } from "../../lib/db.js";
import { generateCertificatePNG } from "../../lib/certificate-generator.js";
import { isoUtc } from "../../lib/iso-utc.js";
import { Refusal, replyError } from "../../lib/reply-error.js";
import { COURSE_NAMES, requireLearner, type Learner } from "./course.js";
import { tayyor } from "./modul-schema.js";
import { BOSQICHLAR, MODULLAR, YAKUN_OTISH, aralash, mashqlar, yopiq, type Modul } from "./modullar.js";

const router: IRouter = Router();

interface Holat { bosqich: number; togrilar: string[]; urinish: number }
const BOSH: Holat = { bosqich: 0, togrilar: [], urinish: 0 };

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

/** Bitta odamning amallari navbat bilan bajariladi: ikki marta bosilsa ham holat buzilmaydi */
function navbat<R>(u: Learner, m: Modul, fn: (db: Db, h: Holat) => Promise<R>): Promise<R> {
  return inTransaction(async (db) => {
    await db("SELECT pg_advisory_xact_lock(hashtext($1))", [`kurs-modul:${u.login}`]);
    await db("INSERT INTO kurs_modul_holat (login, modul_id) VALUES ($1, $2) ON CONFLICT DO NOTHING", [u.login, m.id]);
    const [h] = await db<Holat>("SELECT bosqich, togrilar, urinish FROM kurs_modul_holat WHERE login = $1 AND modul_id = $2", [u.login, m.id]);
    return fn(db, h!);
  });
}

const sertifikatlar = (login: string) => query(
  `SELECT kod, modul_id, modul_nom, kurs_rol, ball, jami, ${isoUtc("berilgan")} AS berilgan
     FROM kurs_modul_sertifikatlar WHERE login = $1 ORDER BY berilgan DESC`, [login]);

// Kurs modullari, har birida nechta bosqich tugagani va olingan sertifikatlar
router.get("/kurs/modullar", amal(async (u) => {
  const [holatlar, serts] = await Promise.all([
    query<{ modul_id: string; bosqich: number }>("SELECT modul_id, bosqich FROM kurs_modul_holat WHERE login = $1", [u.login]),
    sertifikatlar(u.login),
  ]);
  return {
    rol: u.course,
    kurs_nomi: COURSE_NAMES[u.course],
    modullar: MODULLAR[u.course].map((m) => ({
      id: m.id, nom: m.nom, rasm: m.rasm, daqiqa: m.daqiqa,
      bosqich: holatlar.find((h) => h.modul_id === m.id)?.bosqich ?? 0,
    })),
    sertifikatlar: serts,
  };
}));

// Modul mazmuni: faqat ochilgan bosqichlar yuboriladi
router.get("/kurs/modullar/:id", amal(async (u, req) => {
  const m = modulOl(u, req);
  const [h, sert] = await Promise.all([
    queryOne<Holat>("SELECT bosqich, togrilar, urinish FROM kurs_modul_holat WHERE login = $1 AND modul_id = $2", [u.login, m.id]),
    queryOne<{ kod: string }>("SELECT kod FROM kurs_modul_sertifikatlar WHERE login = $1 AND modul_id = $2", [u.login, m.id]),
  ]);
  const { bosqich, togrilar } = h ?? BOSH;
  const ochiq = <T>(n: number, qiymat: T) => (bosqich >= n - 1 ? qiymat : null);
  const kalit = `${u.login}|${m.id}|`;
  return {
    id: m.id, nom: m.nom, rasm: m.rasm, daqiqa: m.daqiqa, bosqich, sertifikat: sert?.kod ?? null, otish: YAKUN_OTISH,
    maqsad: m.maqsad,
    dars: ochiq(2, { video: m.video, slaydlar: m.slaydlar }),
    misol: ochiq(3, m.misol),
    savollar: ochiq(4, {
      oqitish: m.oqitish.map((s) => yopiq(s, kalit)),
      keys: { ...m.keys, bosqichlar: m.keys.bosqichlar.map((s) => yopiq(s, kalit)) },
      togrilar,
    }),
    yakuniy: ochiq(5, m.yakuniy.map((s) => (
      { id: s.id, savol: s.savol, variantlar: aralash(s.javoblar, String, `${kalit}${h?.urinish ?? 0}${s.id}`) }
    ))),
  };
}));

// 1-3 bosqichni tugatish. { bosqich }
router.post("/kurs/modullar/:id/bosqich", amal(async (u, req) => {
  const m = modulOl(u, req);
  const n = Number((req.body as { bosqich?: unknown } | undefined)?.bosqich);
  if (![1, 2, 3].includes(n)) throw new Refusal(400, "Bosqich noto'g'ri");
  return navbat(u, m, async (db, h) => {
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
  return navbat(u, m, async (db, h) => {
    if (h.bosqich < 4) throw new Refusal(409, "Avval oldingi bosqichni tugating");
    const natijalar = m.yakuniy.map((s) => {
      const togri = javoblar[s.id] === s.javoblar[0];
      return { id: s.id, savol: s.savol, togri, izoh: togri ? "" : s.izoh };
    });
    const ball = natijalar.filter((x) => x.togri).length;
    const otdi = ball >= YAKUN_OTISH;
    await db("UPDATE kurs_modul_holat SET urinish = urinish + 1, bosqich = $3, updated_at = NOW() WHERE login = $1 AND modul_id = $2",
      [u.login, m.id, otdi ? BOSQICHLAR : h.bosqich]);
    if (otdi) {
      await db(
        `INSERT INTO kurs_modul_sertifikatlar (kod, login, modul_id, modul_nom, kurs_rol, ism, maktab_id, ball, jami)
         VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9) ON CONFLICT (login, modul_id) DO NOTHING`,
        [`M-${randomBytes(5).toString("hex").toUpperCase()}`, u.login, m.id, m.nom, u.course, u.fullName, u.school, ball, m.yakuniy.length]);
    }
    const [sert] = await db<{ kod: string }>("SELECT kod FROM kurs_modul_sertifikatlar WHERE login = $1 AND modul_id = $2", [u.login, m.id]);
    return { ball, jami: m.yakuniy.length, otdi, natijalar, sertifikat: sert?.kod ?? null };
  });
}));

// Sertifikat rasmi: faqat egasiga
router.get("/kurs/modul-sertifikat/:kod", amal(async (u, req, res) => {
  const s = await queryOne<{ kod: string; ism: string; modul_nom: string; ball: number; jami: number; sana: string; maktab: string | null }>(
    `SELECT c.kod, c.ism, c.modul_nom, c.ball, c.jami, m.nom AS maktab, to_char(c.berilgan AT TIME ZONE 'Asia/Tashkent', 'DD.MM.YYYY') AS sana
       FROM kurs_modul_sertifikatlar c LEFT JOIN maktablar m ON m.id = c.maktab_id WHERE c.kod = $1 AND c.login = $2`,
    [String(req.params["kod"]), u.login]);
  if (!s) throw new Refusal(404, "Sertifikat topilmadi");
  const png = await generateCertificatePNG({
    fullName: s.ism, role: u.role, date: s.sana,
    course: { name: s.modul_nom, school: s.maktab ?? "Ta'lim platformasi", code: s.kod, modul: { ball: s.ball, jami: s.jami } },
  });
  res.set("Content-Type", "image/png").set("Cache-Control", "private, no-store").send(png);
}));

export default router;
