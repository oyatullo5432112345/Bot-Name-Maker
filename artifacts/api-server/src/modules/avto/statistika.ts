// Avto xabarlar uchun statistika: sinflar reytingi (rasm va matn) va har sinfning o'z hisobi. O'quvchi ismi hech qayerda chiqmaydi.
import { query, queryOne } from "../../lib/db.js";
import { tilda, type Til } from "../../lib/til.js";
import { esc, uzDateStr } from "../../lib/tg-shared.js";
import { korsatkichlar } from "../../lib/xabar.js";
import { renderCard, x } from "../../bot/games/cards.js";
import { chorakOf, mezonDan, sinflarUmumiy } from "../mezon/hisob.js";

export interface Qator { sinf: string; foiz: number | null; sababsiz: number }
/** qator o'rni: 1 dan, qiymati teng sinflarda teng */
export interface Reyting { tur: "kop_qoldirgan" | "ozlashtirish"; maktab: string; chorak: number; qatorlar: (Qator & { orin: number })[] }

const KAM_SINF = 3; // ikkita sinfdan reyting bo'lmaydi

/** Shu o'quv yilida ma'lumoti bor oxirgi chorakning sinflari. Hali yuklanmagan bo'lsa null */
export async function maktabHisobi(mid: number): Promise<{ yil: number; chorak: number; maktab: string; sinflar: Qator[] } | null> {
  const dan = await mezonDan(mid);
  if (dan === null) return null;
  const { yil } = chorakOf(uzDateStr());
  const r = await queryOne<{ chorak: number | null; maktab: string }>(
    `SELECT (SELECT max(k.chorak)::int FROM mezon_chorak k JOIN users u ON u.login = k.login WHERE u.maktab_id = m.id AND k.yil = $2) AS chorak, m.nom AS maktab FROM maktablar m WHERE m.id = $1`, [mid, yil]);
  if (!r?.chorak) return null;
  const sinflar = (await sinflarUmumiy(mid, dan, yil, r.chorak)).filter((s) => s.baholangan > 0 || s.sababsiz > 0);
  return sinflar.length ? { yil, chorak: r.chorak, maktab: r.maktab, sinflar } : null;
}

export async function reyting(mid: number, tur: Reyting["tur"]): Promise<Reyting | null> {
  const h = await maktabHisobi(mid);
  if (!h) return null;
  const l = tur === "ozlashtirish" ? h.sinflar.filter((s) => s.foiz !== null) : h.sinflar;
  if (l.length < KAM_SINF) return null;
  // O'zlashtirish teng bo'lsa kam dars qoldirgani yuqorida
  const farq = (a: Qator, b: Qator) => (tur === "ozlashtirish" ? b.foiz! - a.foiz! || a.sababsiz - b.sababsiz : b.sababsiz - a.sababsiz);
  l.sort((a, b) => farq(a, b) || a.sinf.localeCompare(b.sinf, undefined, { numeric: true }));
  return { tur, maktab: h.maktab, chorak: h.chorak, qatorlar: l.map((q) => ({ sinf: q.sinf, foiz: q.foiz, sababsiz: q.sababsiz, orin: 1 + l.filter((b) => farq(b, q) < 0).length })) };
}

const qiymat = (r: Reyting, q: Qator) => (r.tur === "ozlashtirish" ? q.foiz! : q.sababsiz);
const YOMON = ["#ff5d6c", "#ff8a5c", "#ffb950"], YAXSHI = ["#ffd65a", "#d5dce8", "#e3a36c"];

export function reytingRasmi(r: Reyting): Promise<Buffer | null> {
  const yaxshi = r.tur === "ozlashtirish", ranglar = yaxshi ? YAXSHI : YOMON;
  const q = r.qatorlar, h = q.length > 16 ? 52 : 72, bosh = 222, W = 900, H = bosh + q.length * h + 40;
  const mx = yaxshi ? 100 : Math.max(1, ...q.map((s) => s.sababsiz)), f = h > 60 ? 32 : 26;
  const qatorlar = q.map((s, i) => {
    const y = bosh + i * h, m = y + h / 2, rang = ranglar[s.orin - 1], n = qiymat(r, s);
    return `${rang ? `<rect x="40" y="${y}" width="820" height="${h}" fill="#1a2540"/>` : ""}<line x1="40" x2="860" y1="${y}" y2="${y}" stroke="#263150"/>
      <circle cx="100" cy="${m}" r="${h > 60 ? 25 : 20}" fill="${rang ?? "#222c47"}"/><text x="100" y="${m + 8}" text-anchor="middle" font-size="24" font-weight="700" fill="${rang ? "#2a1a0a" : "#c3cee3"}">${s.orin}</text>
      <text x="160" y="${m + f * 0.35}" font-size="${f}" font-weight="700" fill="#f2f5fb">${x(s.sinf)}</text>
      <text x="420" y="${m + f * 0.38}" text-anchor="end" font-size="${f + 4}" font-weight="700" fill="#f2f5fb">${n}${yaxshi ? "%" : ""}</text>
      <rect x="446" y="${m - 10}" width="${Math.max(4, (n / mx) * 384)}" height="20" rx="6" fill="${rang ?? "#5b6b91"}"/>`;
  }).join("");
  return renderCard(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${H}" width="${W}" height="${H}" font-family="Poppins, sans-serif">
    <defs><clipPath id="k"><rect x="40" y="166" width="820" height="${H - 206}" rx="26"/></clipPath></defs>
    <rect width="${W}" height="${H}" fill="#0c1322"/>
    <text x="40" y="88" font-size="42" font-weight="700" fill="#f2f5fb">${yaxshi ? "O'zlashtirish reytingi" : "Eng ko'p dars qoldirgan sinflar"}</text>
    <text x="40" y="130" font-size="23" fill="#9fb0cc">${x(r.maktab)}, ${r.chorak}-chorak. ${yaxshi ? "Hamma fandan o'rtacha foiz" : "Sababsiz qoldirilgan darslar"}</text>
    <g clip-path="url(#k)"><rect x="40" y="166" width="820" height="${H - 206}" fill="#141b2e"/><rect x="40" y="166" width="820" height="56" fill="#1e2740"/>
      <g font-size="21" font-weight="700" fill="#f2f5fb"><text x="100" y="202" text-anchor="middle">O'rin</text><text x="160" y="202">Sinf</text><text x="420" y="202" text-anchor="end">${yaxshi ? "Foiz" : "Soat"}</text></g>
      ${qatorlar}</g></svg>`);
}

const MEDAL = ["🥇", "🥈", "🥉"];
export function reytingMatni(r: Reyting, til: Til = "uz"): string {
  const L = tilda(til), yaxshi = r.tur === "ozlashtirish";
  const uchlik = r.qatorlar.slice(0, 3).map((q) => `${MEDAL[q.orin - 1]} <b>${esc(q.sinf)}</b>: ${yaxshi ? `${q.foiz}%` : L(`${q.sababsiz} soat`, `${q.sababsiz} ч.`)}`).join("\n");
  const oxiri = r.qatorlar.at(-1)!, birinchi = r.qatorlar[0]!;
  if (yaxshi) return `${L(`📈 <b>O'zlashtirish reytingi, ${r.chorak}-chorak</b>`, `📈 <b>Рейтинг успеваемости, ${r.chorak} четверть</b>`)}

${uchlik}

${L(`Tabriklaymiz, ${esc(birinchi.sinf)}! 👏 Sinfingiz nechanchi o'rinda? Rasmdan toping.

O'z foizingiz: platformada «Kundalik.com» bo'limi.`, `Поздравляем, ${esc(birinchi.sinf)}! 👏 На каком месте ваш класс? Смотрите на картинке.

Ваш процент: раздел «Kundalik.com» на платформе.`)}`;
  return `${L(`🏃 <b>Eng ko'p dars qoldirgan sinflar, ${r.chorak}-chorak</b>`, `🏃 <b>Кто пропустил больше всех уроков, ${r.chorak} четверть</b>`)}

${uchlik}

${L(`Bu ro'yxatda oxirgi bo'lgan yaxshi 😅 Haqiqiy g'olib: <b>${esc(oxiri.sinf)}</b> 👏

Shundan nechtasi sizniki? Platformada «Kundalik.com», keyin «Davomat».`, `В этом списке лучше быть последним 😅 Настоящий победитель: <b>${esc(oxiri.sinf)}</b> 👏

А сколько из них ваших? На платформе: «Kundalik.com», затем «Davomat».`)}`;
}

export interface SinfHisobi extends Qator { chorak: number; orin: number; sinflar: number; toza: number; oz: number; orta: number; kop: number }
/** Har sinf uchun: jami soat, maktabdagi o'rni va necha o'quvchi qancha qoldirgani */
export async function sinfHisoblari(mid: number): Promise<Map<string, SinfHisobi>> {
  const h = await maktabHisobi(mid);
  if (!h) return new Map();
  const taqsim = await query<{ sinf: string; toza: number; oz: number; orta: number; kop: number }>(
    `SELECT class_name AS sinf, count(*) FILTER (WHERE n = 0)::int AS toza, count(*) FILTER (WHERE n BETWEEN 1 AND 9)::int AS oz, count(*) FILTER (WHERE n BETWEEN 10 AND 29)::int AS orta, count(*) FILTER (WHERE n >= 30)::int AS kop
       FROM (SELECT u.class_name, u.login, sum(k.sababsiz) AS n FROM users u JOIN mezon_chorak k ON k.login = u.login AND k.yil = $2 AND k.chorak = $3 WHERE u.maktab_id = $1 GROUP BY u.class_name, u.login) t GROUP BY class_name`, [mid, h.yil, h.chorak]);
  return new Map(taqsim.flatMap((t) => {
    const s = h.sinflar.find((q) => q.sinf === t.sinf);
    return s ? [[t.sinf, { ...t, foiz: s.foiz, sababsiz: s.sababsiz, chorak: h.chorak, orin: 1 + h.sinflar.filter((q) => q.sababsiz > s.sababsiz).length, sinflar: h.sinflar.length }] as const] : [];
  }));
}

export function sinfHisobiMatni(s: SinfHisobi, til: Til = "uz"): string {
  const L = tilda(til);
  const n = (k: number) => L(`${k} o'quvchi`, `${k} уч.`);
  return `📊 <b>${L(`${esc(s.sinf)} sinf, ${s.chorak}-chorak hisobi`, `${esc(s.sinf)} класс, итоги ${s.chorak} четверти`)}</b>

${korsatkichlar([
    `⏰ ${L(`Sababsiz qoldirilgan: ${s.sababsiz} soat`, `Пропущено без причины: ${s.sababsiz} ч.`)}`,
    ...(s.foiz === null ? [] : [`📈 ${L("O'zlashtirish", "Успеваемость")}: ${s.foiz}%`]),
    ...(s.sinflar > 1 ? [`🏫 ${L(`Dars qoldirishda ${s.sinflar} sinf ichida ${s.orin}-o'rin`, `По пропускам: ${s.orin} место из ${s.sinflar}`)}`] : []),
  ])}

<b>${L("Siz qaysi birisiz?", "А вы кто?")}</b>
🏅 ${L("Bitta ham qoldirmagan", "Ни одного пропуска")}: ${n(s.toza)}
🙂 ${L("1–9 soat, partaning do'sti", "1–9 ч., друг парты")}: ${n(s.oz)}
🧳 ${L("10–29 soat, mehmon o'quvchi", "10–29 ч., гость")}: ${n(s.orta)}
👻 ${L("30 soat va ko'p, afsona", "30 ч. и больше, легенда")}: ${n(s.kop)}

${L("O'zingiznikini ko'ring: platformada «Kundalik.com», keyin «Davomat». Xato bo'lsa, sinf rahbariga ayting.", "Посмотрите свои: на платформе «Kundalik.com», затем «Davomat». Если есть ошибка, скажите классному руководителю.")}`;
}
