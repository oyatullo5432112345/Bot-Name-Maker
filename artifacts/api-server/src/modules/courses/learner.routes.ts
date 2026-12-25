// Kursni o'qish, test topshirish va sertifikat olish.
import { Router, type IRouter } from "express";
import { randomBytes } from "node:crypto";
import { inTransaction, query, queryOne, type Db } from "../../lib/db.js";
import { generateCertificatePNG } from "../../lib/certificate-generator.js";
import { isoUtc } from "../../lib/iso-utc.js";
import { Refusal, replyError } from "../../lib/reply-error.js";
import {
  COURSE_NAMES, MAX_ATTEMPTS, PASS_SCORE, TEST_SIZE,
  getLessons, pickQuestions, requireLearner, withoutAnswer, type Learner, type StoredQuestion,
} from "./course.js";
import { tayyor } from "./modul-schema.js";
import { majburiyModul } from "./modullar.js";
import { tekshirManzili } from "./tekshir.routes.js";

const router: IRouter = Router();

/** Bitta odamning test amallarini navbat bilan bajaradi: tez bosilganda ikkita urinish ochilmaydi. */
function inTurn<R>(u: Learner, fn: (db: Db) => Promise<R>): Promise<R> {
  return inTransaction(async (db) => {
    await db("SELECT pg_advisory_xact_lock(hashtext($1))", [`kurs:${u.login}`]);
    return fn(db);
  });
}

router.get("/kurs/holat", async (req, res): Promise<void> => {
  try {
    const u = requireLearner(req);
    const [modullar, urinishlar, sertifikat] = await Promise.all([
      getLessons(u.course),
      query<{ id: string; raqam: number; ball: number | null; jami: number; otdi: boolean | null; sana: string }>(
        `SELECT id, raqam, ball, jami, otdi, ${isoUtc("created_at")} AS sana
           FROM kurs_urinishlar WHERE login = $1 AND kurs_rol = $2 ORDER BY raqam`,
        [u.login, u.course]
      ),
      queryOne<{ kod: string; berilgan: string }>(
        `SELECT kod, ${isoUtc("berilgan")} AS berilgan FROM kurs_sertifikatlar WHERE login = $1 AND kurs_rol = $2`,
        [u.login, u.course]
      ),
    ]);
    const tugagan = urinishlar.filter((x) => x.ball !== null);
    res.json({
      rol: u.course,
      kurs_nomi: COURSE_NAMES[u.course],
      modullar,
      urinishlar: tugagan.map(({ id: _id, ...x }) => x),
      eng_yuqori: tugagan.reduce((m, x) => Math.max(m, x.ball ?? 0), 0),
      qolgan_urinish: Math.max(0, MAX_ATTEMPTS - tugagan.length),
      ochiq_urinish_id: urinishlar.find((x) => x.ball === null)?.id ?? null,
      otdi: !!sertifikat,
      sertifikat,
      o_tish_bali: PASS_SCORE,
      savollar_soni: TEST_SIZE,
      max_urinish: MAX_ATTEMPTS,
    });
  } catch (err) {
    replyError(res, err);
  }
});

router.post("/kurs/test/boshlash", async (req, res): Promise<void> => {
  try {
    const u = requireLearner(req);
    await tayyor;
    const savollar = await pickQuestions(u.course);
    const urinish = await inTurn(u, async (db) => {
      const [sertifikat] = await db("SELECT 1 FROM kurs_sertifikatlar WHERE login = $1 AND kurs_rol = $2", [u.login, u.course]);
      if (sertifikat) throw new Refusal(400, "Siz kursni muvaffaqiyatli tugatgansiz");

      const oldingi = await db<{ id: string; ball: number | null; savollar: StoredQuestion[] }>(
        "SELECT id, ball, savollar FROM kurs_urinishlar WHERE login = $1 AND kurs_rol = $2 ORDER BY raqam DESC", [u.login, u.course]
      );
      const ochiq = oldingi.find((x) => x.ball === null);
      if (ochiq) return ochiq; // tugallanmagan test davom etadi
      if (oldingi.length >= MAX_ATTEMPTS) throw new Refusal(400, `Urinishlar tugagan (${MAX_ATTEMPTS} marta)`);
      const shart = majburiyModul(u.course);
      if (shart && !(await db("SELECT 1 FROM kurs_modul_sertifikatlar WHERE login = $1 AND modul_id = $2", [u.login, shart.id])).length) {
        throw new Refusal(409, `Avval "${shart.nom}" modulini tugating`);
      }

      const [yangi] = await db<{ id: string }>(
        "INSERT INTO kurs_urinishlar (login, kurs_rol, raqam, savollar, jami) VALUES ($1, $2, $3, $4::jsonb, $5) RETURNING id",
        [u.login, u.course, oldingi.length + 1, JSON.stringify(savollar), savollar.length]
      );
      return { id: yangi!.id, savollar };
    });
    res.json({ urinish_id: urinish.id, savollar: urinish.savollar.map(withoutAnswer) });
  } catch (err) {
    replyError(res, err);
  }
});

// { urinish_id, javoblar: { [savol_id]: "tanlangan matn" } }
router.post("/kurs/test/topshirish", async (req, res): Promise<void> => {
  try {
    const u = requireLearner(req);
    const body = (req.body ?? {}) as { urinish_id?: unknown; javoblar?: unknown };
    const urinishId = String(body.urinish_id ?? "");
    if (!/^\d{1,18}$/.test(urinishId)) throw new Refusal(400, "urinish_id kerak");
    const javoblar = (body.javoblar && typeof body.javoblar === "object" ? body.javoblar : {}) as Record<string, string>;

    const natija = await inTurn(u, async (db) => {
      const [urinish] = await db<{ savollar: StoredQuestion[] }>(
        "SELECT savollar FROM kurs_urinishlar WHERE id = $1 AND login = $2 AND kurs_rol = $3 AND ball IS NULL",
        [urinishId, u.login, u.course]
      );
      if (!urinish) throw new Refusal(404, "Faol test topilmadi");

      const natijalar = urinish.savollar.map((s) => {
        const tanlangan = javoblar[s.id] ?? null;
        return { matn: s.matn, tanlangan, togri: s.togri_matn, togri_mi: tanlangan === s.togri_matn };
      });
      const ball = natijalar.filter((n) => n.togri_mi).length;
      const otdi = ball >= PASS_SCORE;
      await db(
        "UPDATE kurs_urinishlar SET ball = $1, jami = $2, otdi = $3, javoblar = $4::jsonb WHERE id = $5",
        [ball, natijalar.length, otdi, JSON.stringify(javoblar), urinishId]
      );
      if (otdi) {
        await db(
          `INSERT INTO kurs_sertifikatlar (login, kurs_rol, ism, maktab_id, kod) VALUES ($1, $2, $3, $4, $5)
           ON CONFLICT (login, kurs_rol) DO NOTHING`,
          [u.login, u.course, u.fullName, u.school ?? 3, randomBytes(5).toString("hex").toUpperCase()]
        );
      }
      const [tugagan] = await db<{ n: number }>(
        "SELECT COUNT(*)::int AS n FROM kurs_urinishlar WHERE login = $1 AND kurs_rol = $2 AND ball IS NOT NULL", [u.login, u.course]
      );
      return { ball, jami: natijalar.length, otdi, o_tish_bali: PASS_SCORE, qolgan_urinish: Math.max(0, MAX_ATTEMPTS - tugagan!.n), natijalar };
    });
    res.json(natija);
  } catch (err) {
    replyError(res, err);
  }
});

router.get("/kurs/sertifikat", async (req, res): Promise<void> => {
  try {
    const u = requireLearner(req);
    const sert = await queryOne<{ ism: string; sana: string; kod: string; maktab: string | null; tuman: string | null }>(
      `SELECT c.ism, c.kod, m.nom AS maktab, m.tuman, to_char(c.berilgan AT TIME ZONE 'Asia/Tashkent', 'DD.MM.YYYY') AS sana
         FROM kurs_sertifikatlar c LEFT JOIN maktablar m ON m.id = c.maktab_id
        WHERE c.login = $1 AND c.kurs_rol = $2`,
      [u.login, u.course]
    );
    if (!sert) throw new Refusal(404, "Sertifikat hali berilmagan");
    const png = await generateCertificatePNG({
      fullName: sert.ism, role: u.role, date: sert.sana, school: sert.maktab ?? "Ta'lim platformasi", tuman: sert.tuman,
      course: { name: COURSE_NAMES[u.course], code: sert.kod, tekshir: tekshirManzili(sert.kod) },
    });
    res.set("Content-Type", "image/png");
    res.set("Content-Disposition", `attachment; filename="kurs-sertifikat-${sert.kod}.png"`);
    res.send(png);
  } catch (err) {
    replyError(res, err);
  }
});

export default router;
