// Kitobni platformaning o'zida o'qish: qayerda to'xtagan, xatcho'plar, har kungi o'qish va sinflar bellashuvi.
import { Router, type IRouter } from "express";
import { z } from "zod";
import { inTransaction, query } from "../../lib/db.js";
import { logger } from "../../lib/logger.js";
import { Refusal, replyError } from "../../lib/reply-error.js";
import { requireAuth } from "../auth/session.js";
import { fonddan } from "./fond.js";
import { currentReader, findBook } from "./library.js";

const router: IRouter = Router();

// migrations/060_kutubxona_oqish.sql bilan bir xil
export const tayyor = query(`
CREATE TABLE IF NOT EXISTS elib_oqish (
  login      TEXT        NOT NULL,
  kitob_id   UUID        NOT NULL,
  sahifa     INT         NOT NULL DEFAULT 1,
  sahifalar  INT         NOT NULL,
  oqilgan    INT[]       NOT NULL DEFAULT '{}',
  xatchoplar INT[]       NOT NULL DEFAULT '{}',
  belgilar   JSONB       NOT NULL DEFAULT '[]',
  soniya     INT         NOT NULL DEFAULT 0,
  tugatdi    TIMESTAMPTZ,
  yangilandi TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  PRIMARY KEY (login, kitob_id)
);
CREATE TABLE IF NOT EXISTS elib_kunlik (
  login  TEXT NOT NULL,
  kun    DATE NOT NULL,
  sahifa INT  NOT NULL DEFAULT 0,
  soniya INT  NOT NULL DEFAULT 0,
  PRIMARY KEY (login, kun)
);
CREATE INDEX IF NOT EXISTS elib_kunlik_kun ON elib_kunlik (kun);
`).catch((err) => logger.error({ err }, "kutubxona o'qish jadvallarini yaratishda xato"));

const BUGUN = "(NOW() AT TIME ZONE 'Asia/Tashkent')::date";
const sahifa = z.number().int().min(1).max(5000);
const Holat = z.object({
  sahifa, sahifalar: sahifa,
  oqilgan: z.array(sahifa).max(60).default([]),
  soniya: z.number().int().min(0).max(3600).default(0),
  xatchoplar: z.array(sahifa).max(200).optional(),
  // Rangli marker: t va p sahifaning tepasi va pasti (0..1), r rang (3: shu yerda to'xtadim), m belgilangan matn boshi
  belgilar: z.array(z.object({ s: sahifa, t: z.number().min(0).max(1), p: z.number().min(0).max(1), r: z.number().int().min(0).max(3), m: z.string().max(90) })).max(200).optional(),
});

/** Shuncha qismi o'qilsa, kitob tugatilgan hisoblanadi */
export const TUGADI = 0.9;

router.put("/elib/oqish/:id", requireAuth, async (req, res): Promise<void> => {
  const parsed = Holat.safeParse(req.body);
  if (!parsed.success) { res.status(400).json({ error: "Noto'g'ri so'rov" }); return; }
  const me = currentReader(req), d = parsed.data;
  try {
    const kitob = await findBook(req.params["id"], me.school);
    if (!kitob) throw new Refusal(404, "Kitob topilmadi");
    const jami = fonddan(kitob.id)?.sahifa ?? d.sahifalar;
    const oqilgan = [...new Set(d.oqilgan)].filter((s) => s <= jami);
    const holat = await inTransaction(async (db) => {
      await db("INSERT INTO elib_oqish (login, kitob_id, sahifalar) VALUES ($1, $2, $3) ON CONFLICT DO NOTHING", [me.login, kitob.id, jami]);
      const [eski] = await db<{ oqilgan: number[]; otgan: number }>(
        `SELECT oqilgan, EXTRACT(EPOCH FROM NOW() - yangilandi)::float8 AS otgan
           FROM elib_oqish WHERE login = $1 AND kitob_id = $2 FOR UPDATE`, [me.login, kitob.id]);
      const avval = new Set(eski!.oqilgan);
      const yangi = oqilgan.filter((s) => !avval.has(s));
      // Ikki yuborish orasida o'tganidan ko'p vaqt yozilmaydi (birinchi yuborishda ochilganiga 1 daqiqa beriladi)
      const soniya = Math.round(Math.min(d.soniya, avval.size ? eski!.otgan + 5 : 60));
      const hammasi = [...avval, ...yangi].sort((a, b) => a - b);
      const [row] = await db<{ tugatdi: boolean }>(
        `UPDATE elib_oqish SET sahifa = $3, sahifalar = $4, oqilgan = $5, soniya = soniya + $6, xatchoplar = COALESCE($7, xatchoplar), belgilar = COALESCE($9::jsonb, belgilar),
                tugatdi = CASE WHEN $8 THEN COALESCE(tugatdi, NOW()) ELSE tugatdi END, yangilandi = NOW()
          WHERE login = $1 AND kitob_id = $2 RETURNING tugatdi IS NOT NULL AS tugatdi`,
        [me.login, kitob.id, Math.min(d.sahifa, jami), jami, hammasi, soniya, d.xatchoplar ?? null, hammasi.length >= jami * TUGADI, d.belgilar ? JSON.stringify(d.belgilar) : null]);
      if (yangi.length || soniya) {
        await db(`INSERT INTO elib_kunlik (login, kun, sahifa, soniya) VALUES ($1, ${BUGUN}, $2, $3)
          ON CONFLICT (login, kun) DO UPDATE SET sahifa = elib_kunlik.sahifa + EXCLUDED.sahifa, soniya = elib_kunlik.soniya + EXCLUDED.soniya`,
          [me.login, yangi.length, soniya]);
      }
      return { tugatdi: row!.tugatdi, oqilgan: hammasi.length };
    });
    res.json(holat);
  } catch (err) { replyError(res, err); }
});

// Shaxsiy natija: ketma-ket o'qigan kunlar, oxirgi 7 kun va jami
router.get("/elib/oqishim", requireAuth, async (req, res): Promise<void> => {
  const { login } = currentReader(req);
  try {
    const [kunlar, [jami]] = await Promise.all([
      query<{ oldin: number; sahifa: number; soniya: number }>(
        `SELECT ${BUGUN} - kun AS oldin, sahifa, soniya FROM elib_kunlik WHERE login = $1 AND sahifa > 0 ORDER BY kun DESC LIMIT 400`, [login]),
      query<{ sahifa: number; soniya: number; tugatgan: number }>(
        `SELECT COALESCE(SUM(cardinality(oqilgan)), 0)::int AS sahifa, COALESCE(SUM(soniya), 0)::int AS soniya,
                COUNT(tugatdi)::int AS tugatgan FROM elib_oqish WHERE login = $1`, [login]),
    ]);
    const bugun = kunlar.find((k) => k.oldin === 0)?.soniya ?? 0;
    const bor = new Map(kunlar.map((k) => [k.oldin, k.sahifa]));
    // Bugun hali o'qimagan bo'lsa, kechagi seriya uzilmaydi
    let seriya = 0;
    for (let i = bor.has(0) ? 0 : 1; bor.has(i); i++) seriya++;
    res.setHeader("Cache-Control", "no-store");
    res.json({ seriya, bugun: bor.get(0) ?? 0, bugunSoniya: bugun, hafta: Array.from({ length: 7 }, (_, i) => bor.get(6 - i) ?? 0), ...jami });
  } catch (err) { replyError(res, err); }
});

// Shu oyda eng ko'p sahifa o'qigan sinf va o'quvchilar (o'z maktabi ichida)
router.get("/elib/bellashuv", requireAuth, async (req, res): Promise<void> => {
  const me = currentReader(req);
  const MANBA = `FROM elib_kunlik k JOIN users u ON u.login = k.login
    WHERE k.kun >= date_trunc('month', ${BUGUN}) AND k.sahifa > 0 AND ($1::int IS NULL OR u.maktab_id = $1)`;
  try {
    const [oquvchilar, sinflar] = await Promise.all([
      query<{ login: string; name: string; class_name: string; sahifa: number }>(
        `SELECT u.login, u.full_name AS name, COALESCE(u.class_name, '') AS class_name, SUM(k.sahifa)::int AS sahifa ${MANBA}
          GROUP BY u.login, u.full_name, u.class_name ORDER BY sahifa DESC, name LIMIT 30`, [me.school]),
      query<{ class_name: string; maktab: string; sahifa: number; oquvchi: number }>(
        `SELECT u.class_name, COALESCE((SELECT nom FROM maktablar m WHERE m.id = u.maktab_id), '') AS maktab,
                SUM(k.sahifa)::int AS sahifa, COUNT(DISTINCT u.login)::int AS oquvchi ${MANBA} AND COALESCE(u.class_name, '') <> ''
          GROUP BY u.maktab_id, u.class_name ORDER BY sahifa DESC, u.class_name LIMIT 30`, [me.school]),
    ]);
    res.json({
      oquvchilar: oquvchilar.map(({ login, ...o }) => ({ ...o, me: login === me.login })),
      sinflar: sinflar.map((s) => ({ ...s, maktab: me.school === null ? s.maktab : "", me: s.class_name === me.className })),
    });
  } catch (err) { replyError(res, err); }
});

export default router;
