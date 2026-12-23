import { Router, type IRouter, type Request, type Response } from "express";
import { randomBytes } from "node:crypto";
import { query, queryOne } from "../lib/db.js";
import { getAuthUser, schoolOf } from "../modules/auth/session.js";
import { generateCertificatePNG } from "../lib/certificate-generator.js";
import { clearHolidayCache } from "../lib/tatil.js";

const router: IRouter = Router();

const PASS_SCORE = 7;        // o'tish bali (10 tadan)
const MAX_ATTEMPTS = 3;      // urinishlar soni
const TEST_SIZE = 10;        // har bir testdagi savollar soni
const REPORT_ROLES = ["admin", "director", "zam_direktor", "zavuch"]; // MMTB = zam_direktor
const MAX_HOLIDAY_DAYS = 62;

type KursRol = "oquvchi" | "oqituvchi" | "sinf_rahbari" | "rahbariyat";

const KURS_NOMI: Record<KursRol, string> = {
  oquvchi: "O'quvchi uchun onlayn kurs",
  oqituvchi: "O'qituvchi uchun onlayn kurs",
  sinf_rahbari: "Sinf rahbari uchun onlayn kurs",
  rahbariyat: "Rahbariyat uchun onlayn kurs",
};

function kursRolOf(role: string): KursRol {
  if (role === "student") return "oquvchi";
  if (role === "sinf_rahbari") return "sinf_rahbari";
  if (["director", "zavuch", "zam_direktor", "admin"].includes(role)) return "rahbariyat";
  return "oqituvchi";
}

interface Me { login: string; role: string; full_name: string; maktab: number | null }

function me(req: Request, res: Response): Me | null {
  const u = getAuthUser(req.headers.authorization);
  if (!u) {
    res.status(401).json({ error: "Avtorizatsiya talab etiladi" });
    return null;
  }
  return {
    login: String(u["login"] ?? ""),
    role: String(u["role"] ?? ""),
    full_name: String(u["full_name"] ?? ""),
    maktab: schoolOf(u),
  };
}

function shuffle<T>(arr: T[]): T[] {
  const a = arr.slice();
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

interface StoredQuestion {
  id: string;
  matn: string;
  variantlar: string[];   // aralashtirilgan variantlar
  togri_matn: string;     // server ichida; klientga yuborilmaydi
}

// ─── Modullar + holat ──────────────────────────────────────────────────────
// GET /api/kurs/holat
router.get("/kurs/holat", async (req, res): Promise<void> => {
  const u = me(req, res);
  if (!u) return;
  const rol = kursRolOf(u.role);
  try {
    const modullar = await query<{ id: string; tartib: number; sarlavha: string; matn: string }>(
      "SELECT id, tartib, sarlavha, matn FROM kurs_modullar WHERE rol = $1 ORDER BY tartib",
      [rol]
    );
    const urinishlar = await query<{ id: string; raqam: number; ball: number | null; jami: number; otdi: boolean | null; created_at: string }>(
      "SELECT id, raqam, ball, jami, otdi, created_at FROM kurs_urinishlar WHERE login = $1 AND kurs_rol = $2 ORDER BY raqam",
      [u.login, rol]
    );
    const tugagan = urinishlar.filter((x) => x.ball !== null);
    const ochiq = urinishlar.find((x) => x.ball === null) ?? null;
    const sert = await queryOne<{ kod: string; berilgan: string }>(
      "SELECT kod, berilgan::text AS berilgan FROM kurs_sertifikatlar WHERE login = $1 AND kurs_rol = $2",
      [u.login, rol]
    );
    res.json({
      rol,
      kurs_nomi: KURS_NOMI[rol],
      modullar,
      urinishlar: tugagan.map((x) => ({ raqam: x.raqam, ball: x.ball, jami: x.jami, otdi: x.otdi, sana: x.created_at })),
      eng_yuqori: tugagan.reduce((m, x) => Math.max(m, x.ball ?? 0), 0),
      qolgan_urinish: Math.max(0, MAX_ATTEMPTS - tugagan.length),
      ochiq_urinish_id: ochiq?.id ?? null,
      otdi: !!sert,
      sertifikat: sert ? { kod: sert.kod, berilgan: sert.berilgan } : null,
      o_tish_bali: PASS_SCORE,
      savollar_soni: TEST_SIZE,
      max_urinish: MAX_ATTEMPTS,
    });
  } catch (err) {
    res.status(500).json({ error: "Kurs ma'lumotini olishda xatolik", details: String(err) });
  }
});

// ─── Testni boshlash ───────────────────────────────────────────────────────
// POST /api/kurs/test/boshlash
router.post("/kurs/test/boshlash", async (req, res): Promise<void> => {
  const u = me(req, res);
  if (!u) return;
  const rol = kursRolOf(u.role);
  try {
    const sert = await queryOne("SELECT 1 FROM kurs_sertifikatlar WHERE login = $1 AND kurs_rol = $2", [u.login, rol]);
    if (sert) {
      res.status(400).json({ error: "Siz kursni muvaffaqiyatli tugatgansiz" });
      return;
    }

    // Ochiq (tugallanmagan) urinish bo'lsa, o'sha testni davom ettiramiz
    const ochiq = await queryOne<{ id: string; savollar: StoredQuestion[] }>(
      "SELECT id, savollar FROM kurs_urinishlar WHERE login = $1 AND kurs_rol = $2 AND ball IS NULL ORDER BY raqam DESC LIMIT 1",
      [u.login, rol]
    );
    if (ochiq) {
      res.json({ urinish_id: ochiq.id, savollar: ochiq.savollar.map(stripAnswer) });
      return;
    }

    const soni = await queryOne<{ n: number }>(
      "SELECT COUNT(*)::int AS n FROM kurs_urinishlar WHERE login = $1 AND kurs_rol = $2",
      [u.login, rol]
    );
    const urinilgan = soni?.n ?? 0;
    if (urinilgan >= MAX_ATTEMPTS) {
      res.status(400).json({ error: `Urinishlar tugagan (${MAX_ATTEMPTS} marta)` });
      return;
    }

    const tanlangan = await query<{ id: string; matn: string; javoblar: string[]; togri: number }>(
      "SELECT id, matn, javoblar, togri FROM kurs_savollar WHERE rol = $1 AND faol ORDER BY random() LIMIT $2",
      [rol, TEST_SIZE]
    );
    if (tanlangan.length < TEST_SIZE) {
      res.status(500).json({ error: "Bu rol uchun savollar yetarli emas" });
      return;
    }

    const savollar: StoredQuestion[] = tanlangan.map((s) => {
      const variantlar = shuffle(s.javoblar);
      return { id: s.id, matn: s.matn, variantlar, togri_matn: s.javoblar[s.togri] ?? "" };
    });

    const yangi = await queryOne<{ id: string }>(
      "INSERT INTO kurs_urinishlar (login, kurs_rol, raqam, savollar, jami) VALUES ($1, $2, $3, $4::jsonb, $5) RETURNING id",
      [u.login, rol, urinilgan + 1, JSON.stringify(savollar), savollar.length]
    );
    res.json({ urinish_id: yangi?.id, savollar: savollar.map(stripAnswer) });
  } catch (err) {
    res.status(500).json({ error: "Testni boshlashda xatolik", details: String(err) });
  }
});

function stripAnswer(s: StoredQuestion) {
  return { id: s.id, matn: s.matn, variantlar: s.variantlar };
}

// ─── Testni topshirish ─────────────────────────────────────────────────────
// POST /api/kurs/test/topshirish  { urinish_id, javoblar: { [savol_id]: "tanlangan matn" } }
router.post("/kurs/test/topshirish", async (req, res): Promise<void> => {
  const u = me(req, res);
  if (!u) return;
  const rol = kursRolOf(u.role);
  const body = (req.body ?? {}) as { urinish_id?: string; javoblar?: Record<string, string> };
  if (!body.urinish_id || typeof body.urinish_id !== "string") {
    res.status(400).json({ error: "urinish_id kerak" });
    return;
  }
  const javoblar: Record<string, string> = body.javoblar && typeof body.javoblar === "object" ? body.javoblar : {};

  try {
    const urinish = await queryOne<{ id: string; savollar: StoredQuestion[] }>(
      "SELECT id, savollar FROM kurs_urinishlar WHERE id = $1 AND login = $2 AND kurs_rol = $3 AND ball IS NULL",
      [body.urinish_id, u.login, rol]
    );
    if (!urinish) {
      res.status(404).json({ error: "Faol test topilmadi" });
      return;
    }

    const savollar = urinish.savollar;
    let ball = 0;
    const natijalar = savollar.map((s) => {
      const tanlangan = javoblar[s.id] ?? null;
      const togri = tanlangan !== null && tanlangan === s.togri_matn;
      if (togri) ball++;
      return { matn: s.matn, tanlangan, togri: s.togri_matn, togri_mi: togri };
    });
    const otdi = ball >= PASS_SCORE;

    await query(
      "UPDATE kurs_urinishlar SET ball = $1, jami = $2, otdi = $3, javoblar = $4::jsonb WHERE id = $5",
      [ball, savollar.length, otdi, JSON.stringify(javoblar), urinish.id]
    );

    if (otdi) {
      const kod = randomBytes(5).toString("hex").toUpperCase();
      const mid = u.maktab ?? 3;
      await query(
        `INSERT INTO kurs_sertifikatlar (login, kurs_rol, ism, maktab_id, kod)
         VALUES ($1, $2, $3, $4, $5)
         ON CONFLICT (login, kurs_rol) DO NOTHING`,
        [u.login, rol, u.full_name, mid, kod]
      );
    }

    const tugagan = await queryOne<{ n: number }>(
      "SELECT COUNT(*)::int AS n FROM kurs_urinishlar WHERE login = $1 AND kurs_rol = $2 AND ball IS NOT NULL",
      [u.login, rol]
    );
    res.json({
      ball,
      jami: savollar.length,
      otdi,
      o_tish_bali: PASS_SCORE,
      qolgan_urinish: Math.max(0, MAX_ATTEMPTS - (tugagan?.n ?? 0)),
      natijalar,
    });
  } catch (err) {
    res.status(500).json({ error: "Testni topshirishda xatolik", details: String(err) });
  }
});

// ─── Sertifikat ────────────────────────────────────────────────────────────
// GET /api/kurs/sertifikat  — PNG
router.get("/kurs/sertifikat", async (req, res): Promise<void> => {
  const u = me(req, res);
  if (!u) return;
  const rol = kursRolOf(u.role);
  try {
    const sert = await queryOne<{ ism: string; berilgan: string; kod: string }>(
      "SELECT ism, berilgan::text AS berilgan, kod FROM kurs_sertifikatlar WHERE login = $1 AND kurs_rol = $2",
      [u.login, rol]
    );
    if (!sert) {
      res.status(404).json({ error: "Sertifikat hali berilmagan" });
      return;
    }
    const png = await generateCertificatePNG({
      fullName: sert.ism,
      role: u.role,
      subjects: [KURS_NOMI[rol]],
      date: sert.berilgan,
    });
    res.set("Content-Type", "image/png");
    res.set("Content-Disposition", `attachment; filename="kurs-sertifikat-${sert.kod}.png"`);
    res.send(png);
  } catch (err) {
    res.status(500).json({ error: "Sertifikat yaratishda xatolik", details: String(err) });
  }
});

// ─── Hisobot (admin, direktor, zavuch, MMTB) ───────────────────────────────
// GET /api/kurs/hisobot?rol=oquvchi|oqituvchi|sinf_rahbari|rahbariyat
router.get("/kurs/hisobot", async (req, res): Promise<void> => {
  const u = me(req, res);
  if (!u) return;
  if (!REPORT_ROLES.includes(u.role)) {
    res.status(403).json({ error: "Ruxsat yo'q" });
    return;
  }
  const rolFilter = typeof req.query["rol"] === "string" && req.query["rol"] !== "" ? String(req.query["rol"]) : null;
  try {
    const qatorlar = await query<{
      login: string; full_name: string; sinf: string; kurs_rol: string;
      eng_yuqori: number; urinish: number; sertifikat_sana: string | null;
    }>(
      `WITH roster AS (
         SELECT u.login, u.full_name, COALESCE(u.class_name, '') AS sinf, 'oquvchi'::text AS kurs_rol, u.maktab_id
           FROM users u
          WHERE ($1::int IS NULL OR u.maktab_id = $1)
         UNION ALL
         SELECT s.login, s.full_name, '' AS sinf,
                CASE WHEN s.role = 'sinf_rahbari' THEN 'sinf_rahbari'
                     WHEN s.role IN ('director', 'zavuch', 'zam_direktor', 'admin') THEN 'rahbariyat'
                     ELSE 'oqituvchi' END AS kurs_rol,
                s.maktab_id
           FROM staff s
          WHERE ($1::int IS NULL OR s.maktab_id = $1)
       )
       SELECT r.login, r.full_name, r.sinf, r.kurs_rol,
              COALESCE((SELECT MAX(k.ball) FROM kurs_urinishlar k
                         WHERE k.login = r.login AND k.kurs_rol = r.kurs_rol AND k.ball IS NOT NULL), 0)::int AS eng_yuqori,
              (SELECT COUNT(*) FROM kurs_urinishlar k
                WHERE k.login = r.login AND k.kurs_rol = r.kurs_rol AND k.ball IS NOT NULL)::int AS urinish,
              c.berilgan::text AS sertifikat_sana
         FROM roster r
         LEFT JOIN kurs_sertifikatlar c ON c.login = r.login AND c.kurs_rol = r.kurs_rol
        WHERE ($2::text IS NULL OR r.kurs_rol = $2)
        ORDER BY r.kurs_rol, r.full_name`,
      [u.maktab, rolFilter]
    );
    const jami = qatorlar.length;
    const sertifikatli = qatorlar.filter((x) => x.sertifikat_sana !== null).length;
    res.json({
      jami,
      sertifikatli,
      sertifikatsiz: jami - sertifikatli,
      qatorlar: qatorlar.map((x) => ({
        login: x.login,
        full_name: x.full_name,
        sinf: x.sinf,
        kurs_rol: x.kurs_rol,
        kurs_nomi: KURS_NOMI[x.kurs_rol as KursRol] ?? x.kurs_rol,
        urinish: x.urinish,
        eng_yuqori: x.eng_yuqori,
        sertifikat: x.sertifikat_sana !== null,
        sertifikat_sana: x.sertifikat_sana,
      })),
    });
  } catch (err) {
    res.status(500).json({ error: "Hisobotni olishda xatolik", details: String(err) });
  }
});

// ─── Tatil sanalari ────────────────────────────────────────────────────────
// GET /api/kurs/tatillar — hamma kirgan foydalanuvchilar uchun
router.get("/kurs/tatillar", async (req, res): Promise<void> => {
  const u = me(req, res);
  if (!u) return;
  try {
    const rows = await query<{ id: string; sana: string; izoh: string }>(
      "SELECT id, sana::text AS sana, izoh FROM maktab_tatillar WHERE maktab_id = $1 ORDER BY sana DESC LIMIT 300",
      [u.maktab ?? 3]
    );
    res.json(rows);
  } catch (err) {
    res.status(500).json({ error: "Tatil sanalarini olishda xatolik", details: String(err) });
  }
});

// POST /api/kurs/tatillar  { dan: "YYYY-MM-DD", gacha?: "YYYY-MM-DD", izoh?: string }
router.post("/kurs/tatillar", async (req, res): Promise<void> => {
  const u = me(req, res);
  if (!u) return;
  if (!REPORT_ROLES.includes(u.role)) {
    res.status(403).json({ error: "Ruxsat yo'q" });
    return;
  }
  const body = (req.body ?? {}) as { dan?: string; gacha?: string; izoh?: string };
  const dan = body.dan ?? "";
  const gacha = body.gacha && body.gacha !== "" ? body.gacha : dan;
  const izoh = typeof body.izoh === "string" ? body.izoh.slice(0, 200) : "";
  const sanaRe = /^\d{4}-\d{2}-\d{2}$/;
  if (!sanaRe.test(dan) || !sanaRe.test(gacha)) {
    res.status(400).json({ error: "Sanalar YYYY-MM-DD formatida bo'lishi kerak" });
    return;
  }
  const kunlar = (Date.parse(gacha) - Date.parse(dan)) / 86400000 + 1;
  if (!(kunlar >= 1) || kunlar > MAX_HOLIDAY_DAYS) {
    res.status(400).json({ error: `Oraliq 1 dan ${MAX_HOLIDAY_DAYS} kungacha bo'lishi kerak` });
    return;
  }
  try {
    await query(
      `INSERT INTO maktab_tatillar (maktab_id, sana, izoh)
       SELECT $1, d::date, $4 FROM generate_series($2::date, $3::date, interval '1 day') AS d
       ON CONFLICT (maktab_id, sana) DO UPDATE SET izoh = EXCLUDED.izoh`,
      [u.maktab ?? 3, dan, gacha, izoh]
    );
    clearHolidayCache();
    res.json({ ok: true, kunlar });
  } catch (err) {
    res.status(500).json({ error: "Tatil sanasini saqlashda xatolik", details: String(err) });
  }
});

// DELETE /api/kurs/tatillar/:id
router.delete("/kurs/tatillar/:id", async (req, res): Promise<void> => {
  const u = me(req, res);
  if (!u) return;
  if (!REPORT_ROLES.includes(u.role)) {
    res.status(403).json({ error: "Ruxsat yo'q" });
    return;
  }
  try {
    await query("DELETE FROM maktab_tatillar WHERE id = $1 AND maktab_id = $2", [req.params["id"], u.maktab ?? 3]);
    clearHolidayCache();
    res.json({ ok: true });
  } catch (err) {
    res.status(500).json({ error: "Tatil sanasini o'chirishda xatolik", details: String(err) });
  }
});

export default router;
