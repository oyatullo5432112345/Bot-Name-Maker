// 100 ballik baho: kundalik baholarning o'rtachasi (10) + BSB va loyiha ishlari yig'indisi (50) + CHSB (40).
// Manba: eMaktab yo'riqnomasi, 14-qadam (ballar) va 18-qadam (besh ballikka o'girish).
import { query, queryOne } from "../../lib/db.js";
import { fanYozuvi } from "../../lib/fanlar-ru.js";
import { tayyor } from "./schema.js";

export type Tur = "fb" | "bsb" | "loyiha" | "chsb";
export const MAX = { fb: 10, bsb: 50, loyiha: 50, chsb: 40 } as const;

export interface Ish { id: string; fan: string; tur: Tur; max: number; sana: string }
export interface Natija { fb: number | null; bsb: number | null; bsb_max: number; chsb: number | null; jami: number; mumkin: number; /** O'zlashtirish: qo'yilgan qismlardan olingan ball ulushi */ foiz: number | null; baho: number | null }

export const bahoga = (foiz: number): number => (foiz >= 86 ? 5 : foiz >= 66 ? 4 : foiz >= 30 ? 3 : 2);

/** O'quv yili (boshlangan yili) va chorak. Yanvarning birinchi yarmi hali II chorak: CHSB shu kunlarga o'tadi */
export function chorakOf(sana: string): { yil: number; chorak: number } {
  const [y, m, d] = sana.split("-").map(Number) as [number, number, number];
  return { yil: m >= 9 ? y : y - 1, chorak: m >= 9 && m <= 10 ? 1 : m >= 11 || (m === 1 && d < 18) ? 2 : m <= 3 ? 3 : 4 };
}

/** Bitta o'quvchining bitta fandan chorak natijasi. Baho faqat hamma qism qo'yilganda chiqadi */
export function natija(qoyilgan: { tur: Tur; max: number; ball: number }[]): Natija | null {
  if (!qoyilgan.length) return null;
  const yig = (l: typeof qoyilgan, k: "ball" | "max") => l.reduce((a, b) => a + b[k], 0);
  const fbl = qoyilgan.filter((q) => q.tur === "fb"), bsbl = qoyilgan.filter((q) => q.tur === "bsb" || q.tur === "loyiha"), chsbl = qoyilgan.filter((q) => q.tur === "chsb").slice(-1);
  const fb = fbl.length ? yig(fbl, "ball") / fbl.length : null, bsb = bsbl.length ? yig(bsbl, "ball") : null, chsb = chsbl.length ? chsbl[0]!.ball : null;
  const bsb_max = yig(bsbl, "max"), aniq = (fb ?? 0) + (bsb ?? 0) + (chsb ?? 0), jami = Math.round(aniq), mumkin = (fb === null ? 0 : MAX.fb) + bsb_max + (chsb === null ? 0 : MAX.chsb);
  return {
    fb: fb === null ? null : Math.round(fb * 10) / 10, bsb, bsb_max, chsb, jami, mumkin, foiz: mumkin ? Math.round((aniq / mumkin) * 100) : null,
    baho: fb !== null && chsb !== null && bsb_max === MAX.bsb ? bahoga(jami) : null,
  };
}

/** Maktabda nechanchi sinfdan yoqilgan; o'chiq bo'lsa null */
export async function mezonDan(mid: number): Promise<number | null> {
  await tayyor;
  return (await queryOne<{ mezon_dan: number | null }>("SELECT mezon_dan FROM maktablar WHERE id = $1", [mid]))?.mezon_dan ?? null;
}
export const mezonli = (dan: number | null, sinf: string | null | undefined): boolean => dan !== null && (parseInt(sinf ?? "", 10) || 0) >= dan;

export interface Qoyilgan extends Ish { login: string; ball: number; ustoz: string }
/** Shu o'quvchilarning chorakdagi hamma ballari. Boshqa sinfdan o'tgan bola ballari ham o'zi bilan keladi */
export async function ballar(loginlar: string[], yil: number, chorak: number, fan: string | null = null): Promise<Qoyilgan[]> {
  await tayyor;
  return query<Qoyilgan>(
    `SELECT i.id, i.fan, i.tur, i.max_ball::int AS max, to_char(i.sana, 'YYYY-MM-DD') AS sana, i.ustoz_ism AS ustoz, b.login, b.ball::int AS ball
       FROM mezon_ballar b JOIN mezon_ishlar i ON i.id = b.ish_id
      WHERE b.login = ANY($1) AND i.ochirildi IS NULL AND i.yil = $2 AND i.chorak = $3 AND ($4::text IS NULL OR i.fan = $4)
      ORDER BY i.sana, i.yaratildi`, [loginlar, yil, chorak, fan]);
}

/** eMaktab jurnalidan: o'qituvchi qo'ygan chorak bahosi va qoldirilgan darslar */
export interface Qoldirgan { sababsiz: number; sababli: number; kech: number; boshqa: number }
export interface Choraklik extends Qoldirgan { login: string; fan: string; baho: number | null }
export async function choraklik(loginlar: string[], yil: number, chorak: number, fan: string | null = null): Promise<Choraklik[]> {
  await tayyor;
  return query<Choraklik>(
    `SELECT login, fan, baho::int AS baho, sababsiz::int AS sababsiz, sababli::int AS sababli, kech::int AS kech, boshqa::int AS boshqa
       FROM mezon_chorak WHERE login = ANY($1) AND yil = $2 AND chorak = $3 AND ($4::text IS NULL OR fan = $4)`, [loginlar, yil, chorak, fan]);
}
const BOSH: Natija = { fb: null, bsb: null, bsb_max: 0, chsb: null, jami: 0, mumkin: 0, foiz: null, baho: null };
/** Qo'yilgan chorak bahosi hisoblangan tavsiyadan ustun turadi */
export const toliq = (n: Natija | null, c: Choraklik | undefined): (Natija & { qoldirgan: Qoldirgan | null }) | null =>
  n || c ? { ...(n ?? BOSH), baho: c?.baho ?? n?.baho ?? null, qoldirgan: c && c.sababsiz + c.sababli + c.kech + c.boshqa ? { sababsiz: c.sababsiz, sababli: c.sababli, kech: c.kech, boshqa: c.boshqa } : null } : null;

export interface FanNatija extends Natija { fan: string; qoldirgan: Qoldirgan | null; ishlar: { tur: Tur; max: number; ball: number; sana: string; ustoz: string }[] }
/** O'quvchi va ota-ona ko'radigan ko'rinish: har fan alohida */
export async function bolaMezoni(login: string, yil: number, chorak: number): Promise<FanNatija[]> {
  const [qoyilgan, chorakliklar] = (await Promise.all([ballar([login], yil, chorak), choraklik([login], yil, chorak)])).map((l) => l.map((x) => ({ ...x, fan: fanYozuvi(x.fan) }))) as [Qoyilgan[], Choraklik[]];
  const fanlar = new Map<string, Qoyilgan[]>(chorakliklar.map((c) => [c.fan, []]));
  for (const q of qoyilgan) fanlar.set(q.fan, [...(fanlar.get(q.fan) ?? []), q]);
  return [...fanlar].map(([fan, l]) => ({ fan, ...toliq(natija(l), chorakliklar.find((c) => c.fan === fan))!, ishlar: l.map(({ tur, max, ball, sana, ustoz }) => ({ tur, max, ball, sana, ustoz })).reverse() }))
    .sort((a, b) => a.fan.localeCompare(b.fan, "uz"));
}

export const ISH_NOMI: Record<"uz" | "ru", Record<Tur, string>> = {
  uz: { fb: "Kundalik", bsb: "BSB", loyiha: "Loyiha ishi", chsb: "CHSB" },
  ru: { fb: "Текущие", bsb: "СОР", loyiha: "Проект", chsb: "СОЧ" },
};

/** Haftalik xulosa uchun: "8/10, 9/10" */
export async function haftaBallari(login: string, dan: string, gacha: string): Promise<{ fan: string; tur: Tur; ballar: string }[]> {
  await tayyor;
  return query(
    `SELECT i.fan, i.tur, string_agg(b.ball || '/' || i.max_ball, ', ' ORDER BY i.sana) AS ballar FROM mezon_ballar b JOIN mezon_ishlar i ON i.id = b.ish_id
      WHERE b.login = $1 AND i.ochirildi IS NULL AND i.sana BETWEEN $2::date AND $3::date GROUP BY i.fan, i.tur ORDER BY i.fan, i.tur DESC`, [login, dan, gacha]);
}

export interface SinfUmumiy { sinf: string; oquvchi: number; baholangan: number; foiz: number | null; bsb: number | null; chsb: number | null; sababsiz: number }
/** Har sinfning o'zlashtirishi va qoldirgan darslari. natija() bilan bir xil: fan foizi, keyin o'quvchining o'rtachasi, keyin sinfniki */
export const sinflarUmumiy = (mid: number, dan: number, yil: number, chorak: number): Promise<SinfUmumiy[]> => query<SinfUmumiy>(
    `WITH o AS (SELECT login, class_name FROM users WHERE maktab_id = $1 AND COALESCE(substring(class_name FROM '^[0-9]+')::int, 0) >= $2),
          f AS (SELECT b.login, i.fan, avg(b.ball) FILTER (WHERE i.tur = 'fb') AS fb, sum(b.ball) FILTER (WHERE i.tur IN ('bsb', 'loyiha')) AS bsb, sum(i.max_ball) FILTER (WHERE i.tur IN ('bsb', 'loyiha')) AS bsb_max, max(b.ball) FILTER (WHERE i.tur = 'chsb') AS chsb
                  FROM mezon_ballar b JOIN mezon_ishlar i ON i.id = b.ish_id WHERE i.yil = $3 AND i.chorak = $4 AND i.ochirildi IS NULL AND b.login IN (SELECT login FROM o) GROUP BY b.login, i.fan),
          b AS (SELECT login, avg(100.0 * (COALESCE(fb, 0) + COALESCE(bsb, 0) + COALESCE(chsb, 0)) / NULLIF((fb IS NOT NULL)::int * 10 + COALESCE(bsb_max, 0) + (chsb IS NOT NULL)::int * 40, 0)) AS foiz,
                       avg(100.0 * bsb / NULLIF(bsb_max, 0)) AS bsb, avg(100.0 * chsb / 40) AS chsb FROM f GROUP BY login),
          k AS (SELECT login, sum(sababsiz) AS n FROM mezon_chorak WHERE yil = $3 AND chorak = $4 AND login IN (SELECT login FROM o) GROUP BY login)
     SELECT o.class_name AS sinf, count(*)::int AS oquvchi, count(b.foiz)::int AS baholangan, round(avg(b.foiz))::int AS foiz, round(avg(b.bsb))::int AS bsb, round(avg(b.chsb))::int AS chsb, COALESCE(sum(k.n), 0)::int AS sababsiz
       FROM o LEFT JOIN b ON b.login = o.login LEFT JOIN k ON k.login = o.login GROUP BY o.class_name`, [mid, dan, yil, chorak]);
