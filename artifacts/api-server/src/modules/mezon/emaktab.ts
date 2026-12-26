// eMaktab'dan yuklab olingan jurnaldagi ball, chorak bahosi va davomat belgilarini qo'shish.
// Faylni brauzer o'qiydi (platform/modules/mezon/emaktab-fayl.ts). Qayta yuklansa o'sha ishlar yangilanadi.
// Faylda bo'sh turgan katak saytdagi ballni o'chirmaydi. O'quvchilarga xabar ketmaydi. Face ID davomatiga tegilmaydi.
import { z } from "zod";
import { inTransaction, query } from "../../lib/db.js";
import { fanKaliti, fanRu } from "../../lib/fanlar-ru.js";
import { ismKaliti, ismOzagi, lotin } from "../../lib/ism.js";
import { Refusal } from "../../lib/reply-error.js";
import { uzDateStr } from "../../lib/tg-shared.js";
import { chosenSchool, isManager, type AuthUser } from "../faceid/access.js";
import { DATE_RE } from "../faceid/clock.js";
import { MAX, chorakOf, mezonDan, mezonli, type Tur } from "./hisob.js";

const Matn = z.string().trim().min(1).max(120), Soni = z.number().int().min(0).max(200);
export const Yuklama = z.object({
  saqla: z.boolean(),
  jurnallar: z.array(z.object({
    sinf: Matn, fan: Matn, ustoz: z.string().trim().max(120), yil: z.number().int().min(2020).max(2100), chorak: z.number().int().min(1).max(4),
    ishlar: z.array(z.object({ tur: z.enum(["fb", "bsb", "loyiha", "chsb"]), max: z.number().int().min(1).max(50), sana: z.string().regex(DATE_RE).refine((d) => !Number.isNaN(Date.parse(d))) })).max(120),
    qatorlar: z.array(z.object({
      ism: Matn, ballar: z.array(z.number().int().min(0).max(50).nullable()).max(120), baho: z.number().int().min(2).max(5).nullable(),
      kelmadi: z.object({ sababsiz: Soni, sababli: Soni, kech: Soni, boshqa: Soni }).nullable(),
    })).max(80),
  })).min(1).max(40),
  // Yozilishi farq qilgan ismlar: "11-A|Fayldagi ism" -> o'quvchi id. "" bo'lsa o'tkazib yuboriladi
  mosliklar: z.record(z.string().max(200), z.string().max(60)).default({}),
});
type Jurnal = z.infer<typeof Yuklama>["jurnallar"][number];

interface Bola { id: string; login: string; ism: string; bahosiz?: boolean }
interface Sinf { id: string; name: string; bolalar: Bola[]; fanlar: { fan: string; ozi: boolean }[] }
interface Xodim { login: string; ism: string }
export interface Hisobot {
  sinf: string; fan: string; chorak: number; ustoz: string; ballar: number; baholar: number; qoldirgan: number; oquvchilar: number;
  /** Yozilishi farq qiladi: id bo'sh bo'lsa odam o'zi tanlaydi */
  ismlar: { kalit: string; ism: string; id: string; soni: number }[];
  otkazildi: string[]; xato: string | null;
}

const sinfKaliti = (s: string) => lotin(s).toLowerCase().replace(/[^a-z0-9]/g, "");

/** "Familya I.O." : familya va ismning bosh harfi */
const qisqa = (s: string) => /^\S+\s+\p{L}{1,2}\.(?:\s*\p{L}{1,2}\.?)?$/u.test(s.trim());
const ozak = (s: string) => s.replace(/u/g, "o").replace(/y/g, "").replace(/(\p{L})\1+/gu, "$1");
function masofa(a: string, b: string): number {
  let q = Array.from({ length: b.length + 1 }, (_, i) => i);
  for (let i = 1; i <= a.length; i++) q = q.reduce<number[]>((y, tepa, j) => [...y, j ? Math.min(tepa + 1, y[j - 1]! + 1, q[j - 1]! + (a[i - 1] === b[j - 1] ? 0 : 1)) : i], []);
  return q[b.length]!;
}
const boshHarf = (fayl: string, bola: string) => ozak(ismKaliti(bola)[1] ?? "").startsWith(ozak(ismKaliti(fayl)[1] ?? "")) && (ozak(ismKaliti(fayl)[1] ?? "") !== "" || (ismKaliti(bola)[1] ?? "").startsWith("y"));
const familya = (s: string) => ismKaliti(s)[0] ?? "";
/** Aniqdan taxminiyga qarab. Birinchi ikkitasi ishonchli, qolganini odam tekshiradi */
const USULLAR: [boolean, (fayl: string, bola: string) => boolean][] = [
  [true, (f, b) => !qisqa(f) && ismKaliti(f).slice(0, 2).join(" ") === ismKaliti(b).slice(0, 2).join(" ")],
  [true, (f, b) => qisqa(f) && familya(f) === familya(b) && boshHarf(f, b)],
  [false, (f, b) => (qisqa(f) ? ozak(familya(f)) === ozak(familya(b)) && boshHarf(f, b) : ismOzagi(f) === ismOzagi(b))],
  [false, (f, b) => qisqa(f) && familya(f).length > 5 && masofa(ozak(familya(f)), ozak(familya(b))) <= 2 && boshHarf(f, b)],
];

/** Bitta varaqda ikki marta uchragan ism ("Familya H.D." egizaklar) raqam bilan ajratiladi */
export function raqamla(ismlar: string[]): string[] {
  const n = new Map<string, number>();
  return ismlar.map((i) => { if (ismlar.indexOf(i) === ismlar.lastIndexOf(i)) return i; n.set(i, (n.get(i) ?? 0) + 1); return `${i} (${n.get(i)})`; });
}
const raqamsiz = (s: string) => s.replace(/ \(\d+\)$/, "");

// Harflar tartibi lotin va kirillda farq qiladi, x va h ham almashib yoziladi. Hamma holatda bir xil chiqsagina tartibga ishoniladi
const TARTIBLAR = ["abcdefghijklmnopqrstuvyz", "abcdefgijklmnopqrstuvhyz", "abvgdejziyklmnoprstufhq", "abvgdejziyklmnoprstufqh"];
function oldinmi(a: string, b: string): boolean {
  const i = [...a].findIndex((c, n) => c !== b[n]), x = a[i], y = b[i];
  return !!x && !!y && TARTIBLAR.every((t) => t.includes(x) && t.includes(y) && t.indexOf(x) < t.indexOf(y));
}
/** Familyasi va bosh harfi bir xil bolalar: eMaktab ro'yxati to'liq ism bo'yicha alifboda turadi, shu tartib ularni ajratadi */
function tartibBilan(qatorlar: string[], bolalar: Bola[]): [string, Bola][] {
  const mos = (f: string, b: Bola) => USULLAR.some(([, m]) => m(raqamsiz(f), b.ism)), ism = (b: Bola) => ismKaliti(b.ism).slice(1).join(" ");
  // Bitta bolaga ikki marta hisob ochilgan bo'lsa, birinchisi olinadi
  const yagona = bolalar.filter((b, n) => bolalar.findIndex((x) => ismKaliti(x.ism).join(" ") === ismKaliti(b.ism).join(" ")) === n);
  return qatorlar.flatMap((f, n) => {
    const l = yagona.filter((b) => mos(f, b)).sort((a, b) => (ism(a) < ism(b) ? -1 : 1)), guruh = qatorlar.filter((x) => l.some((b) => mos(x, b)));
    if (!l.length || l.length !== guruh.length || !guruh.every((x) => l.every((b) => mos(x, b)))) return [];
    const birXilYozuv = new Set(guruh.map((x) => /\p{Script=Cyrillic}/u.test(x))).size === 1, aniqTartib = l.every((b, i) => !i || oldinmi(ism(l[i - 1]!), ism(b)));
    return l.length === 1 || (birXilYozuv && aniqTartib) ? [[qatorlar[n]!, l[guruh.indexOf(f)]!] as [string, Bola]] : [];
  });
}

/** Qator va o'quvchi bir-biriga yagona mos kelsagina birlashadi. Ikkilanilsa odam tanlaydi */
export function ismlarniTop(fayl: string[], bolalar: Bola[]): Map<string, { bola: Bola; aniq: boolean }> {
  const topildi = new Map<string, { bola: Bola; aniq: boolean }>();
  for (const [aniq, mos] of USULLAR) {
    const band = new Set([...topildi.values()].map((t) => t.bola.id)), bolaQ = bolalar.filter((b) => !band.has(b.id)), faylQ = fayl.filter((f) => !topildi.has(f));
    for (const f of faylQ) {
      const l = bolaQ.filter((b) => mos(raqamsiz(f), b.ism));
      if (l.length === 1 && faylQ.filter((x) => mos(raqamsiz(x), l[0]!.ism)).length === 1) topildi.set(f, { bola: l[0]!, aniq });
    }
  }
  const band = new Set([...topildi.values()].map((t) => t.bola.id));
  for (const [f, bola] of tartibBilan(fayl.filter((x) => !topildi.has(x)), bolalar.filter((b) => !band.has(b.id)))) topildi.set(f, { bola, aniq: false });
  return topildi;
}

/** eMaktab'dagi uzun yoki xato yozilgan nom, sinf jadvalida topilmasa shunday ko'rinadi */
const NOM: Record<string, string> = {
  informatikavaaxborottexnalogiya: "Informatika", informatikavaaxborottexnologiya: "Informatika", informatikavaaxborottexnologiyalari: "Informatika", rustilionatilidaemas: "Rus tili",
  musiqamadanyati: "Musiqa", musiqamadaniyati: "Musiqa", davlatvahuquqasoslari: "Huquq", kasibiytalimi: "Kasbiy ta'lim", chaqiruvgaqadarboshlangichtayyorgarlik: "ChQBT",
};
/** Sinf fanlari ichidan shu fan: harf xatosi bo'lsa ham ("Infarmatika") */
const fanTop = (fan: string, fanlar: string[]): string | null =>
  fanlar.find((f) => fanKaliti(f) === fanKaliti(fan)) ?? fanlar.find((f) => fanRu(f) !== f && fanRu(f) === fanRu(fan)) ?? null;

/** Fayldagi "Ism Otasining ismi Familya" bo'yicha xodim, yagona bo'lsa */
function ustozTop(ustoz: string, xodimlar: Xodim[]): string | null {
  const sozlar = new Set(ismKaliti(ustoz)), l = xodimlar.filter((x) => { const k = ismKaliti(x.ism).slice(0, 2); return k.length === 2 && k.every((s) => sozlar.has(s)); });
  return l.length === 1 ? l[0]!.login : null;
}

async function bitta(u: AuthUser, mid: number, dan: number | null, sinf: Sinf | undefined, xodimlar: Xodim[], xomJ: Jurnal, saqla: boolean, mosliklar: Record<string, string>): Promise<Hisobot> {
  const nomlar = raqamla(xomJ.qatorlar.map((q) => q.ism)), j: Jurnal = { ...xomJ, qatorlar: xomJ.qatorlar.map((q, n) => ({ ...q, ism: nomlar[n]! })) };
  const h: Hisobot = { sinf: sinf?.name ?? j.sinf, fan: j.fan, chorak: j.chorak, ustoz: j.ustoz, ballar: 0, baholar: 0, qoldirgan: 0, oquvchilar: 0, ismlar: [], otkazildi: [], xato: null };
  const xato = (m: string) => ({ ...h, xato: m });
  if (!sinf) return xato("Bunday sinf yo'q");
  // Hali yoqilmagan maktabda ko'rib chiqish mumkin, saqlash yo'q
  if (!mezonli(dan ?? 5, sinf.name)) return xato("Bu sinf 5 ballik tizimda baholanadi");
  if (j.yil !== chorakOf(uzDateStr()).yil) return xato("Fayl boshqa o'quv yiliniki");
  const fan = fanTop(j.fan, sinf.fanlar.filter((f) => f.ozi || isManager(u)).map((f) => f.fan));
  if (!fan && !isManager(u)) return xato("Bu sinfda shu fandan dars bermaysiz");
  h.fan = fan ?? NOM[fanKaliti(j.fan)] ?? j.fan.replace(/\s+/g, " ");
  if (!sinf.bolalar.length) return xato("Bu sinfda o'quvchi yo'q");

  const topildi = ismlarniTop(j.qatorlar.map((q) => q.ism), sinf.bolalar), egasi = new Map<string, Bola>();
  for (const q of j.qatorlar) {
    const t = topildi.get(q.ism), kalit = `${sinf.name}|${q.ism}`, tanlangan = mosliklar[kalit];
    const b = tanlangan === undefined ? t?.bola : sinf.bolalar.find((x) => x.id === tanlangan);
    if (!t?.aniq) h.ismlar.push({ kalit, ism: q.ism, id: b?.id ?? "", soni: q.ballar.filter((x) => x !== null).length });
    if (b) egasi.set(q.ism, b);
  }
  if (new Set([...egasi.values()].map((b) => b.id)).size < egasi.size) return xato("Bitta o'quvchi ikki marta tanlangan");
  h.oquvchilar = egasi.size;

  // Ustunlar: ballsiz va kelajakdagi kunlar qo'shilmaydi
  const ustunlar = j.ishlar.map((i, n) => ({ ...i, ballar: j.qatorlar.flatMap((q) => {
    const b = egasi.get(q.ism), v = q.ballar[n];
    return b && v !== null && v !== undefined && v <= i.max && (i.tur !== "fb" || v >= 1) ? [{ login: b.login, ball: v }] : [];
  }) })).filter((i) => i.ballar.length && i.sana <= uzDateStr() && (i.tur !== "fb" || i.max === MAX.fb) && (i.tur !== "chsb" || i.max === MAX.chsb));
  const choraklik = j.qatorlar.flatMap((q) => { const b = egasi.get(q.ism); return b && (q.baho !== null || q.kelmadi) ? [{ login: b.login, baho: q.baho, ...(q.kelmadi ?? { sababsiz: 0, sababli: 0, kech: 0, boshqa: 0 }) }] : []; });
  if (!ustunlar.length && !choraklik.length) return h.ismlar.length ? h : xato("Hali baho qo'yilmagan");
  h.baholar = choraklik.filter((c) => c.baho !== null).length;
  h.qoldirgan = choraklik.reduce((a, c) => a + c.sababsiz + c.sababli + c.boshqa, 0);

  const ustozLogin = ustozTop(j.ustoz, xodimlar);
  await inTransaction(async (db) => {
    if (saqla) await db("SELECT pg_advisory_xact_lock(hashtext($1))", [`mezon|${mid}|${sinf.name}|${h.fan}|${j.chorak}`]);
    const erkin = await db<{ id: string; tur: Tur; max: number; sana: string; ism: string; login: string }>(
      `SELECT id, tur, max_ball::int AS max, to_char(sana, 'YYYY-MM-DD') AS sana, ustoz_ism AS ism, ustoz_login AS login FROM mezon_ishlar WHERE maktab_id = $1 AND class_name = $2 AND fan = $3 AND yil = $4 AND chorak = $5 AND ochirildi IS NULL ORDER BY sana, yaratildi`,
      [mid, sinf.name, h.fan, j.yil, j.chorak]);
    let yigindi = erkin.filter((b) => b.tur === "bsb" || b.tur === "loyiha").reduce((a, b) => a + b.max, 0);
    const yangi: typeof ustunlar = [], tayyorlar: { id: string; ballar: { login: string; ball: number }[] }[] = [];
    for (const i of ustunlar) {
      // O'sha kungi ish (guruhlarda har o'qituvchiniki alohida). BSB va CHSB sanasi ko'chgan bo'lsa ham o'shaning o'zi
      const ozi = (b: (typeof erkin)[number]) => b.tur === i.tur && b.max === i.max;
      let n = erkin.findIndex((b) => ozi(b) && b.sana === i.sana && (!j.ustoz || b.ism === j.ustoz || b.login === ustozLogin));
      if (n < 0 && i.tur !== "fb") n = erkin.findIndex(ozi);
      h.ballar += i.ballar.length;
      if (n >= 0) { tayyorlar.push({ id: erkin.splice(n, 1)[0]!.id, ballar: i.ballar }); continue; }
      if (i.tur === "bsb" || i.tur === "loyiha") {
        if (yigindi + i.max > MAX.bsb) { h.otkazildi.push(i.tur); h.ballar -= i.ballar.length; continue; }
        yigindi += i.max;
      }
      yangi.push(i);
    }
    if (!saqla) return;
    if (yangi.length) {
      const idlar = await db<{ id: string; n: number }>(
        `WITH kirish AS (SELECT gen_random_uuid() AS id, n, tur, max, sana FROM unnest($6::text[], $7::int[], $8::date[]) WITH ORDINALITY AS t(tur, max, sana, n)),
              qoshildi AS (INSERT INTO mezon_ishlar (id, maktab_id, class_name, fan, yil, chorak, tur, max_ball, sana, ustoz_login, ustoz_ism) SELECT id, $1, $2, $3, $4, $5, tur, max, sana, $9, $10 FROM kirish)
         SELECT id, n::int AS n FROM kirish`,
        [mid, sinf.name, h.fan, j.yil, j.chorak, yangi.map((i) => i.tur), yangi.map((i) => i.max), yangi.map((i) => i.sana), ustozLogin ?? u.login, j.ustoz]);
      for (const { id, n } of idlar) tayyorlar.push({ id, ballar: yangi[n - 1]!.ballar });
    }
    const qator = tayyorlar.flatMap((i) => i.ballar.map((b) => ({ id: i.id, ...b })));
    if (qator.length) await db(
      `INSERT INTO mezon_ballar (ish_id, login, ball) SELECT * FROM unnest($1::uuid[], $2::text[], $3::int[])
       ON CONFLICT (ish_id, login) DO UPDATE SET ball = EXCLUDED.ball, qoyildi = NOW() WHERE mezon_ballar.ball <> EXCLUDED.ball`, [qator.map((q) => q.id), qator.map((q) => q.login), qator.map((q) => q.ball)]);
    if (choraklik.length) await db(
      `INSERT INTO mezon_chorak (login, fan, yil, chorak, baho, sababsiz, sababli, kech, boshqa) SELECT l, $1, $2, $3, b, a1, a2, a3, a4 FROM unnest($4::text[], $5::int[], $6::int[], $7::int[], $8::int[], $9::int[]) AS t(l, b, a1, a2, a3, a4)
       ON CONFLICT (login, yil, chorak, fan) DO UPDATE SET baho = COALESCE(EXCLUDED.baho, mezon_chorak.baho), sababsiz = EXCLUDED.sababsiz, sababli = EXCLUDED.sababli, kech = EXCLUDED.kech, boshqa = EXCLUDED.boshqa, yangilandi = NOW()`,
      [h.fan, j.yil, j.chorak, choraklik.map((c) => c.login), choraklik.map((c) => c.baho), choraklik.map((c) => c.sababsiz), choraklik.map((c) => c.sababli), choraklik.map((c) => c.kech), choraklik.map((c) => c.boshqa)]);
  });
  return h;
}

export async function emaktabdan(u: AuthUser, v: z.infer<typeof Yuklama>): Promise<{ yoqilgan: boolean; jurnallar: Hisobot[]; sinflar: Record<string, { id: string; ism: string; bahosiz: boolean }[]> }> {
  const mid = chosenSchool(u), dan = await mezonDan(mid);
  if (v.saqla && dan === null) throw new Refusal(409, "Avval maktabda BSB va CHSB baholashini yoqing");
  const kerak = new Set(v.jurnallar.map((j) => sinfKaliti(j.sinf)));
  const topilgan = (await query<{ id: string; name: string }>("SELECT id::text AS id, name FROM classes WHERE maktab_id = $1", [mid])).filter((c) => kerak.has(sinfKaliti(c.name)));
  const [bolalar, fanlar, xodimlar] = await Promise.all([
    query<Bola & { sinf: string; bahosiz: boolean }>("SELECT id::text AS id, login, full_name AS ism, class_name AS sinf, NOT EXISTS (SELECT 1 FROM mezon_ballar b WHERE b.login = users.login) AS bahosiz FROM users WHERE maktab_id = $1 AND class_name = ANY($2) ORDER BY full_name, registration_date", [mid, topilgan.map((c) => c.name)]),
    query<{ sinf: string; fan: string; ozi: boolean }>(
      `SELECT class_id::text AS sinf, subject AS fan, bool_or(teacher_id::text = $2) AS ozi FROM (SELECT class_id, subject, teacher_id FROM timetable UNION ALL SELECT class_id, subject, teacher_id FROM teacher_subjects) t
        WHERE class_id::text = ANY($1) AND subject IS NOT NULL GROUP BY 1, 2 ORDER BY 2`, [topilgan.map((c) => c.id), String(u["id"] ?? "")]),
    query<Xodim>("SELECT login, full_name AS ism FROM staff WHERE maktab_id = $1", [mid]),
  ]);
  const sinflar = new Map<string, Sinf>(topilgan.map((c) => [sinfKaliti(c.name), { ...c, bolalar: bolalar.filter((b) => b.sinf === c.name), fanlar: fanlar.filter((f) => f.sinf === c.id) }]));
  const jurnallar: Hisobot[] = [], royxat: Record<string, { id: string; ism: string; bahosiz: boolean }[]> = {};
  for (const j of v.jurnallar) {
    const sinf = sinflar.get(sinfKaliti(j.sinf)), h = await bitta(u, mid, dan, sinf, xodimlar, j, v.saqla, v.mosliklar);
    jurnallar.push(h);
    if (h.ismlar.length && sinf) royxat[h.sinf] = sinf.bolalar.map(({ id, ism, bahosiz }) => ({ id, ism, bahosiz: !!bahosiz }));
  }
  return { yoqilgan: dan !== null, jurnallar, sinflar: royxat };
}
