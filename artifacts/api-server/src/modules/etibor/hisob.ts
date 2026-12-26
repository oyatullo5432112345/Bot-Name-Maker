// E'tibor kerak bo'lgan o'quvchilar: davomat (Face ID) va baholardan. Faqat o'qiydi, "gaplashdim" belgisi alohida jadvalda.
import { telefonTayyor } from "../auth/telefon.js";
import { query } from "../../lib/db.js";
import { logger } from "../../lib/logger.js";
import { holidaysBetween } from "../../lib/tatil.js";
import { uzDateStr } from "../../lib/tg-shared.js";
import { tayyor as oilaTayyor } from "../oila/ombor.js";
import { excusedSql } from "../faceid/excuses.js";
import { tayyor as mezonTayyor } from "../mezon/schema.js";
import { xulosa, type Baho, type Kun, type Xulosa } from "./qoida.js";

// migrations/049_etibor.sql bilan bir xil
export const tayyor = oilaTayyor.then(() => query(`
CREATE TABLE IF NOT EXISTS etibor_ish (
  id         UUID        PRIMARY KEY DEFAULT gen_random_uuid(),
  login      TEXT        NOT NULL,
  maktab_id  INT         NOT NULL,
  kim        TEXT        NOT NULL,
  izoh       TEXT        NOT NULL DEFAULT '',
  vaqt       TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS etibor_ish_login ON etibor_ish (login, vaqt DESC);
`)).catch((err) => logger.error({ err }, "etibor_ish jadvalini yaratishda xato"));

const DAVR = 60; // necha kun orqaga qaraladi
const DARS_KUNI = 20; // shundan eng ko'pi bilan nechta dars kuni
const TINCH = 14; // gaplashilgandan keyin necha kun ro'yxatda alohida turadi

// Kun faqat sinfning kamida yarmi belgilangan bo'lsa hisoblanadi: kiosk ishlamagan kun hech kimga "kelmadi" bo'lib yozilmaydi.
// Yuzi kiritilmagan va muntazam kelmaydigan (kasal va h.k.) deb belgilanganlar kirmaydi.
// $1 maktab, $2 sinf (null: hammasi), $3 dan, $4 gacha, $5 ta'til kunlari
const KELGAN = `p AS (
    SELECT u.login, u.class_name, (fp.created_at AT TIME ZONE 'Asia/Tashkent')::date AS dan FROM users u JOIN face_profiles fp ON fp.student_login = u.login AND fp.consent
     WHERE u.maktab_id = $1 AND ($2::text IS NULL OR u.class_name = $2)
       AND NOT EXISTS (SELECT 1 FROM face_chronic ch WHERE ch.student_login = u.login AND (ch.until IS NULL OR ch.until >= $4::date))
  ), kelgan AS (
    SELECT p.class_name, f.date, COUNT(*) AS n FROM p JOIN face_checkins_arxiv f ON f.student_login = p.login AND f.checked_at IS NOT NULL
     WHERE f.date BETWEEN $3::date AND $4::date AND f.date <> ALL($5::date[]) GROUP BY 1, 2
  )`;
const YARMI = "k.n * 2 >= (SELECT COUNT(*) FROM p WHERE p.class_name = k.class_name AND p.dan <= k.date)";

/** Shu o'quvchi haqida "kelmadi" deyish mumkin bo'lgan kunlar */
export async function ishonchliKunlar(o: { login: string; maktab_id: number; class_name: string }, dan: string, gacha: string): Promise<Set<string>> {
  const tatil = [...(await holidaysBetween(o.maktab_id, dan, gacha))];
  const r = await query<{ sana: string }>(
    `WITH ${KELGAN} SELECT k.date::text AS sana FROM kelgan k JOIN p men ON men.class_name = k.class_name AND men.login = $6 AND men.dan <= k.date WHERE ${YARMI}`,
    [o.maktab_id, o.class_name, dan, gacha, tatil, o.login]);
  return new Set(r.map((x) => x.sana));
}

export interface Qator extends Xulosa {
  login: string; ism: string; sinf: string; telefon: string;
  ish: { kim: string; izoh: string; sana: string } | null;
}

export async function etiborRoyxati(mid: number, sinf: string | null): Promise<Qator[]> {
  await tayyor;
  await mezonTayyor;
  await telefonTayyor;
  const dan = uzDateStr(-DAVR), gacha = uzDateStr(-1); // bugungi kun hali tugamagan
  const tatil = [...(await holidaysBetween(mid, dan, gacha))];
  const [oquvchilar, kunlar, baholar] = await Promise.all([
    query<{ login: string; ism: string; sinf: string; telefon: string; ish: Qator["ish"] }>(
      `SELECT u.login, u.full_name AS ism, u.class_name AS sinf,
              COALESCE((SELECT a.telefon FROM oila_azolari men JOIN oila_azolari a ON a.oila = men.oila AND a.ochirildi IS NULL AND a.tur = 'tashqi' AND a.telefon <> ''
                         WHERE men.shaxs = u.id AND men.ochirildi IS NULL ORDER BY a.qoshildi LIMIT 1), NULLIF(u.phone_number, ''), '+' || NULLIF(u.telefon_ozi, ''), '') AS telefon,
              (SELECT jsonb_build_object('kim', e.kim, 'izoh', e.izoh, 'sana', to_char(e.vaqt AT TIME ZONE 'Asia/Tashkent', 'DD.MM.YYYY')) FROM etibor_ish e
                WHERE e.login = u.login AND e.vaqt > NOW() - make_interval(days => $3) ORDER BY e.vaqt DESC LIMIT 1) AS ish
         FROM users u WHERE u.maktab_id = $1 AND u.class_name <> '' AND ($2::text IS NULL OR u.class_name = $2) ORDER BY u.class_name, u.full_name`, [mid, sinf, TINCH]),
    query<{ login: string; kunlar: Kun[] }>(
      `WITH ${KELGAN}, kun AS (
         SELECT k.class_name, k.date, ROW_NUMBER() OVER (PARTITION BY k.class_name ORDER BY k.date DESC) AS r FROM kelgan k
          WHERE ${YARMI}
       )
       SELECT p.login, array_agg(CASE WHEN fa.checked_at IS NOT NULL THEN CASE WHEN fa.status = 'late' THEN 'kech' ELSE 'keldi' END
                                      WHEN ${excusedSql("p.login", "kun.date", "fa")} THEN 'sababli' ELSE 'sababsiz' END ORDER BY kun.date DESC) AS kunlar
         FROM p JOIN kun ON kun.class_name = p.class_name AND kun.r <= $6 AND kun.date >= p.dan
         LEFT JOIN face_checkins_arxiv fa ON fa.student_login = p.login AND fa.date = kun.date
        GROUP BY p.login`, [mid, sinf, dan, gacha, tatil, DARS_KUNI]),
    query<{ login: string; fan: string; baho: number; yangi: boolean }>(
      `SELECT g.student_login AS login, g.subject AS fan, g.grade::float8 AS baho, g.created_at >= NOW() - INTERVAL '30 days' AS yangi
         FROM grades g JOIN users u ON u.login = g.student_login WHERE u.maktab_id = $1 AND ($2::text IS NULL OR u.class_name = $2) AND g.created_at >= NOW() - INTERVAL '90 days'
       UNION ALL
       -- 100 ballik tizimdagi har bir ball besh ballik shkalaga o'giriladi (mezon/hisob.ts: bahoga)
       SELECT b.login, i.fan, CASE WHEN b.ball * 100 >= i.max_ball * 86 THEN 5 WHEN b.ball * 100 >= i.max_ball * 66 THEN 4 WHEN b.ball * 100 >= i.max_ball * 30 THEN 3 ELSE 2 END::float8, i.sana >= CURRENT_DATE - 30
         FROM mezon_ballar b JOIN mezon_ishlar i ON i.id = b.ish_id JOIN users u ON u.login = b.login
        WHERE u.maktab_id = $1 AND ($2::text IS NULL OR u.class_name = $2) AND i.ochirildi IS NULL AND i.sana >= CURRENT_DATE - 90`, [mid, sinf]),
  ]);
  const kunMap = new Map(kunlar.map((k) => [k.login, k.kunlar])), bahoMap = new Map<string, Baho[]>();
  for (const { login, ...b } of baholar) { const l = bahoMap.get(login); if (l) l.push(b); else bahoMap.set(login, [b]); }
  return oquvchilar.flatMap((o) => { const x = xulosa(kunMap.get(o.login) ?? [], bahoMap.get(o.login) ?? []); return x ? [{ ...o, ...x }] : []; })
    .sort((a, b) => Number(b.daraja === "qizil") - Number(a.daraja === "qizil"));
}
