// Tangaga olingan Pro kunlar. Pullik davr boshlanmagan bo'lsa zaxirada turadi; muddat tugab, kabinet yopiladigan kuni
// navbatdagisi o'zi yoqiladi (hisob.ts). Shuning uchun bepul yoki to'langan kunlarga ustma-ust tushib, yo'qolmaydi.
import { inTransaction, query, queryOne, type Db } from "../../lib/db.js";
import { logger } from "../../lib/logger.js";
import { uzDateStr } from "../../lib/tg-shared.js";

export const proTayyor: Promise<unknown> = query(`
CREATE TABLE IF NOT EXISTS pro_kunlar (
  id         BIGSERIAL   PRIMARY KEY,
  login      TEXT        NOT NULL,
  kun        INT         NOT NULL CHECK (kun > 0),
  tanga      INT         NOT NULL CHECK (tanga > 0),
  olindi     TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  boshi      DATE,
  oxiri      DATE
);
CREATE INDEX IF NOT EXISTS pro_kunlar_login ON pro_kunlar (login, oxiri);
`).catch((err: unknown) => logger.error({ err }, "pro_kunlar jadvalini yaratishda xato"));

export const PRO_REJALAR = [{ kun: 7, tanga: 200 }, { kun: 30, tanga: 700 }] as const;
/** Bir oyda shuncha kungacha: pullik xizmat butunlay tekinga aylanib ketmasin */
export const PRO_OYLIK = 30;

export interface Pro { zaxira: number; oxiri: string | null; qoldi: number }
export async function proHolati(login: string, db: Db = query): Promise<Pro> {
  await proTayyor;
  const [r] = await db<{ zaxira: number; oxiri: string | null; oyda: number }>(
    `SELECT COALESCE(SUM(kun) FILTER (WHERE boshi IS NULL), 0)::int AS zaxira, to_char(MAX(oxiri) FILTER (WHERE oxiri >= $2::date), 'YYYY-MM-DD') AS oxiri,
            COALESCE(SUM(kun) FILTER (WHERE to_char(olindi AT TIME ZONE 'Asia/Tashkent', 'YYYY-MM') = to_char($2::date, 'YYYY-MM')), 0)::int AS oyda
       FROM pro_kunlar WHERE login = $1`, [login, uzDateStr()]);
  return { zaxira: r!.zaxira, oxiri: r!.oxiri, qoldi: Math.max(0, PRO_OYLIK - r!.oyda) };
}

/** PRO belgisi: zaxirasi yoki ishlayotgan Pro kuni bor o'quvchilar */
export async function prolar(loginlar: string[], db: Db = query): Promise<Set<string>> {
  await proTayyor;
  const r = await db<{ login: string }>("SELECT DISTINCT login FROM pro_kunlar WHERE login = ANY($1) AND (boshi IS NULL OR oxiri >= $2::date)", [loginlar, uzDateStr()]);
  return new Set(r.map((x) => x.login));
}

export const PRO_OXIRI = "(SELECT MAX(oxiri) FROM pro_kunlar WHERE login = ";

/** Kabinet yopiladigan bo'lsa zaxiradagi navbatdagi paketni bugundan yoqadi. Zaxira bo'lmasa null */
export async function proYoq(login: string): Promise<string | null> {
  await proTayyor;
  // Ko'pchilikda zaxira yo'q: ularga har safar tranzaksiya ochilmaydi
  if (!(await queryOne("SELECT 1 FROM pro_kunlar WHERE login = $1 AND boshi IS NULL", [login]))) return null;
  return inTransaction(async (tx) => {
    await tx("SELECT pg_advisory_xact_lock(hashtext('tolov:' || $1))", [login]);
    const bugun = uzDateStr();
    const [bor] = await tx<{ oxiri: string }>("SELECT to_char(MAX(oxiri), 'YYYY-MM-DD') AS oxiri FROM pro_kunlar WHERE login = $1 AND oxiri >= $2::date HAVING MAX(oxiri) IS NOT NULL", [login, bugun]);
    if (bor) return bor.oxiri; // yonma-yon kelgan so'rov hozirgina yoqdi
    const [r] = await tx<{ oxiri: string }>(
      `UPDATE pro_kunlar SET boshi = $2::date, oxiri = $2::date + kun - 1
        WHERE id = (SELECT id FROM pro_kunlar WHERE login = $1 AND boshi IS NULL ORDER BY id LIMIT 1) RETURNING to_char(oxiri, 'YYYY-MM-DD') AS oxiri`, [login, bugun]);
    return r?.oxiri ?? null;
  });
}
