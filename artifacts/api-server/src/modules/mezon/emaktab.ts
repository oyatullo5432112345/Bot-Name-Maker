// eMaktab'dan yuklab olingan fan jurnalidagi ballarni qo'shish. Faylni brauzer o'qiydi (platform/modules/mezon/emaktab-fayl.ts).
// Qayta yuklansa o'sha ishlar yangilanadi. Faylda bo'sh turgan katak saytdagi ballni o'chirmaydi. O'quvchilarga xabar ketmaydi.
import { z } from "zod";
import { inTransaction, query } from "../../lib/db.js";
import { fanKaliti, fanRu } from "../../lib/fanlar-ru.js";
import { ismKaliti, ismOzagi, lotin } from "../../lib/ism.js";
import { Refusal } from "../../lib/reply-error.js";
import { uzDateStr } from "../../lib/tg-shared.js";
import { chosenSchool, isManager, type AuthUser } from "../faceid/access.js";
import { DATE_RE } from "../faceid/clock.js";
import { MAX, chorakOf, mezonDan, mezonli, type Tur } from "./hisob.js";

const Matn = z.string().trim().min(1).max(120);
export const Yuklama = z.object({
  saqla: z.boolean(),
  jurnallar: z.array(z.object({
    sinf: Matn, fan: Matn, ustoz: z.string().trim().max(120), yil: z.number().int().min(2020).max(2100), chorak: z.number().int().min(1).max(4),
    ishlar: z.array(z.object({ tur: z.enum(["fb", "bsb", "loyiha", "chsb"]), max: z.number().int().min(1).max(50), sana: z.string().regex(DATE_RE).refine((d) => !Number.isNaN(Date.parse(d))) })).max(120),
    qatorlar: z.array(z.object({ ism: Matn, ballar: z.array(z.number().int().min(0).max(50).nullable()).max(120) })).max(80),
  })).min(1).max(30),
  // Yozilishi farq qilgan ismlar: "11-A|Fayldagi ism" -> o'quvchi id. "" bo'lsa o'tkazib yuboriladi
  mosliklar: z.record(z.string().max(200), z.string().max(60)).default({}),
});
type Jurnal = z.infer<typeof Yuklama>["jurnallar"][number];

interface Bola { id: string; login: string; ism: string }
export interface Hisobot {
  sinf: string; fan: string; chorak: number; ustoz: string; ballar: number; ishlar: number; oquvchilar: number;
  /** Yozilishi farq qiladi: id bo'sh bo'lsa odam o'zi tanlaydi */
  ismlar: { kalit: string; ism: string; id: string }[];
  otkazildi: string[]; xato: string | null;
}

const sinfKaliti = (s: string) => lotin(s).toLowerCase().replace(/[^a-z0-9]/g, "");
const bittasi = <T,>(l: T[]): T | null => (l.length === 1 ? l[0]! : null);

/** Avval aniq yozuv, keyin o'zagi. Bitta o'quvchi ikki qatorga berilmaydi, ikkilanilsa odam tanlaydi */
export function ismlarniTop(fayl: string[], bolalar: Bola[]): Map<string, { bola: Bola; aniq: boolean }> {
  const topildi = new Map<string, { bola: Bola; aniq: boolean }>();
  for (const [aniq, kalit] of [[true, (s: string) => ismKaliti(s).slice(0, 2).join(" ")], [false, ismOzagi]] as const) {
    const band = new Set([...topildi.values()].map((t) => t.bola.id)), qolgan = fayl.filter((f) => !topildi.has(f));
    for (const f of qolgan) {
      const b = bittasi(bolalar.filter((x) => !band.has(x.id) && kalit(x.ism) === kalit(f)));
      if (b && qolgan.filter((x) => kalit(x) === kalit(f)).length === 1) topildi.set(f, { bola: b, aniq });
    }
  }
  return topildi;
}

/** Sinf fanlari ichidan shu fan: harf xatosi bo'lsa ham ("Infarmatika"). Topilmasa fayldagi nomi qoladi */
const fanTop = (fan: string, fanlar: string[]): string | null =>
  fanlar.find((f) => fanKaliti(f) === fanKaliti(fan)) ?? fanlar.find((f) => fanRu(f) !== f && fanRu(f) === fanRu(fan)) ?? null;

async function bitta(u: AuthUser, mid: number, dan: number | null, j: Jurnal, saqla: boolean, mosliklar: Record<string, string>): Promise<Hisobot & { bolalar: Bola[] }> {
  const h: Hisobot & { bolalar: Bola[] } = { sinf: j.sinf, fan: j.fan, chorak: j.chorak, ustoz: j.ustoz, ballar: 0, ishlar: 0, oquvchilar: 0, ismlar: [], otkazildi: [], xato: null, bolalar: [] };
  const xato = (m: string) => ({ ...h, xato: m });
  const sinf = (await query<{ id: string; name: string }>("SELECT id::text AS id, name FROM classes WHERE maktab_id = $1", [mid])).find((c) => sinfKaliti(c.name) === sinfKaliti(j.sinf));
  if (!sinf) return xato("Bunday sinf yo'q");
  h.sinf = sinf.name;
  // Hali yoqilmagan maktabda ko'rib chiqish mumkin, saqlash yo'q
  if ((dan !== null || saqla) && !mezonli(dan, sinf.name)) return xato("Bu sinf 5 ballik tizimda baholanadi");
  if (j.yil !== chorakOf(uzDateStr()).yil) return xato("Fayl boshqa o'quv yiliniki");
  const fanlar = await query<{ fan: string; ozi: boolean }>(
    `SELECT subject AS fan, bool_or(teacher_id::text = $2) AS ozi FROM (SELECT subject, teacher_id FROM timetable WHERE class_id::text = $1 UNION ALL SELECT subject, teacher_id FROM teacher_subjects WHERE class_id::text = $1) t
      WHERE subject IS NOT NULL GROUP BY subject ORDER BY subject`, [sinf.id, String(u["id"] ?? "")]);
  const fan = fanTop(j.fan, isManager(u) ? fanlar.map((f) => f.fan) : fanlar.filter((f) => f.ozi).map((f) => f.fan));
  if (!fan && !isManager(u)) return xato("Bu sinfda shu fandan dars bermaysiz");
  h.fan = fan ?? j.fan;

  const bolalar = await query<Bola>("SELECT id::text AS id, login, full_name AS ism FROM users WHERE maktab_id = $1 AND class_name = $2 ORDER BY full_name", [mid, sinf.name]);
  if (!bolalar.length) return xato("Bu sinfda o'quvchi yo'q");
  h.bolalar = bolalar;
  const topildi = ismlarniTop(j.qatorlar.map((q) => q.ism), bolalar), egasi = new Map<string, Bola>();
  for (const q of j.qatorlar) {
    const t = topildi.get(q.ism), kalit = `${sinf.name}|${q.ism}`, tanlangan = mosliklar[kalit];
    const b = tanlangan === undefined ? t?.bola : bolalar.find((x) => x.id === tanlangan);
    if (!t?.aniq) h.ismlar.push({ kalit, ism: q.ism, id: b?.id ?? "" });
    if (b) egasi.set(q.ism, b);
  }
  if (new Set([...egasi.values()].map((b) => b.id)).size < egasi.size) return xato("Bitta o'quvchi ikki marta tanlangan");
  h.oquvchilar = egasi.size;

  // Ustunlar: ballsiz va kelajakdagi kunlar qo'shilmaydi
  const ustunlar = j.ishlar.map((i, n) => ({ ...i, ballar: j.qatorlar.flatMap((q) => {
    const b = egasi.get(q.ism), v = q.ballar[n];
    return b && v !== null && v !== undefined && v <= i.max && (i.tur !== "fb" || v >= 1) ? [{ login: b.login, ball: v }] : [];
  }) })).filter((i) => i.ballar.length && i.sana <= uzDateStr() && (i.tur !== "fb" || i.max === MAX.fb) && (i.tur !== "chsb" || i.max === MAX.chsb));
  if (!ustunlar.length) return xato("Faylda ball yo'q");

  await inTransaction(async (db) => {
    if (saqla) await db("SELECT pg_advisory_xact_lock(hashtext($1))", [`mezon|${mid}|${sinf.name}|${h.fan}|${j.chorak}`]);
    const bor = await db<{ id: string; tur: Tur; max: number; sana: string }>(
      `SELECT id, tur, max_ball::int AS max, to_char(sana, 'YYYY-MM-DD') AS sana FROM mezon_ishlar WHERE maktab_id = $1 AND class_name = $2 AND fan = $3 AND yil = $4 AND chorak = $5 AND ochirildi IS NULL ORDER BY sana, yaratildi`,
      [mid, sinf.name, h.fan, j.yil, j.chorak]);
    const erkin = [...bor];
    let yigindi = bor.filter((b) => b.tur === "bsb" || b.tur === "loyiha").reduce((a, b) => a + b.max, 0);
    for (const i of ustunlar) {
      // O'sha kungi ish, BSB va CHSB sanasi ko'chgan bo'lsa ham o'shaning o'zi
      let n = erkin.findIndex((b) => b.tur === i.tur && b.sana === i.sana && b.max === i.max);
      if (n < 0 && i.tur !== "fb") n = erkin.findIndex((b) => b.tur === i.tur && b.max === i.max);
      let id = n >= 0 ? erkin.splice(n, 1)[0]!.id : null;
      if (!id && (i.tur === "bsb" || i.tur === "loyiha")) {
        if (yigindi + i.max > MAX.bsb) { h.otkazildi.push(i.tur); continue; }
        yigindi += i.max;
      }
      h.ishlar++; h.ballar += i.ballar.length;
      if (!saqla) continue;
      id ??= (await db<{ id: string }>(
        `INSERT INTO mezon_ishlar (maktab_id, class_name, fan, yil, chorak, tur, max_ball, sana, ustoz_login, ustoz_ism) VALUES ($1, $2, $3, $4, $5, $6, $7, $8::date, $9, $10) RETURNING id`,
        [mid, sinf.name, h.fan, j.yil, j.chorak, i.tur, i.max, i.sana, u.login, j.ustoz]))[0]!.id;
      await db(`INSERT INTO mezon_ballar (ish_id, login, ball) SELECT $1, * FROM unnest($2::text[], $3::int[])
                ON CONFLICT (ish_id, login) DO UPDATE SET ball = EXCLUDED.ball, qoyildi = NOW() WHERE mezon_ballar.ball <> EXCLUDED.ball`, [id, i.ballar.map((b) => b.login), i.ballar.map((b) => b.ball)]);
    }
  });
  return h;
}

export async function emaktabdan(u: AuthUser, v: z.infer<typeof Yuklama>): Promise<{ yoqilgan: boolean; jurnallar: Hisobot[]; sinflar: Record<string, { id: string; ism: string }[]> }> {
  const mid = chosenSchool(u), dan = await mezonDan(mid);
  if (v.saqla && dan === null) throw new Refusal(409, "Avval maktabda BSB va CHSB baholashini yoqing");
  const jurnallar: Hisobot[] = [], sinflar: Record<string, { id: string; ism: string }[]> = {};
  for (const j of v.jurnallar) {
    const { bolalar, ...h } = await bitta(u, mid, dan, j, v.saqla, v.mosliklar);
    jurnallar.push(h);
    if (h.ismlar.length) sinflar[h.sinf] = bolalar.map(({ id, ism }) => ({ id, ism }));
  }
  return { yoqilgan: dan !== null, jurnallar, sinflar };
}
