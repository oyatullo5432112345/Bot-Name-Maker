// "Aql o'yinlari" savollari tekshiruvi: har bir javob bu yerda boshqatdan, boshqa yo'l bilan hisoblanadi.
// Ishga tushirish: node scripts/check-aql.mjs   (ci-smoke.mjs ham chaqiradi)
import fs from "node:fs";
import path from "node:path";
import { pathToFileURL } from "node:url";

const eq = (a) => a.every((x) => x === a[0]);
const diffs = (a) => a.slice(1).map((x, i) => x - a[i]);

/** Qatorga mos keladigan hamma sodda qoidalar bo'yicha keyingi son (takrorsiz) */
export function fits(s) {
  const out = new Set(), n = s.length, last = s[n - 1], d1 = diffs(s), d2 = diffs(d1), d3 = diffs(d2);
  if (eq(d1)) out.add(last + d1[0]);
  if (!s.includes(0) && s.slice(1).every((x, i) => x * s[0] === s[i] * s[1])) out.add((last * s[1]) / s[0]);
  if (eq(d2)) out.add(last + d1[n - 2] + d2[0]);
  if (n >= 6 && eq(d3)) out.add(last + d1[n - 2] + d2[n - 3] + d3[0]);
  if (n >= 5 && d1.every((x, i) => x === d1[i % 2])) out.add(last + d1[(n - 1) % 2]);
  if (s.slice(2).every((x, i) => x === s[i] + s[i + 1])) out.add(last + s[n - 2]);
  if (s[1] !== s[0]) { // x → kx + c
    const k = (s[2] - s[1]) / (s[1] - s[0]), c = s[1] - k * s[0];
    if (Number.isInteger(k) && s.slice(1).every((x, i) => x === k * s[i] + c)) out.add(k * last + c);
  }
  if (n >= 6) { // ikki qator aralash
    const a = s.filter((_, i) => i % 2 === n % 2);
    if (eq(diffs(a)) && eq(diffs(s.filter((_, i) => i % 2 !== n % 2)))) out.add(a.at(-1) + diffs(a)[0]);
  }
  if (n >= 5) for (const p of [0, 1]) { // navbat bilan ko'paytirish va qo'shish
    const mul = [], add = [];
    for (let i = 0; i < n - 1; i++) (i % 2 === p ? mul.push(s[i + 1] / s[i]) : add.push(d1[i]));
    if (eq(mul) && eq(add)) out.add((n - 1) % 2 === p ? last * mul[0] : last + add[0]);
  }
  return [...out];
}

function solveSudoku(b, n, limit = 2) {
  const h = 2, w = n / 2, found = [];
  const go = (g) => {
    if (found.length >= limit) return;
    const i = g.indexOf(0);
    if (i < 0) { found.push([...g]); return; }
    const r = Math.floor(i / n), c = i % n;
    for (let v = 1; v <= n; v++) {
      if (g.some((x, k) => x === v && (Math.floor(k / n) === r || k % n === c
        || (Math.floor(Math.floor(k / n) / h) === Math.floor(r / h) && Math.floor((k % n) / w) === Math.floor(c / w))))) continue;
      g[i] = v; go(g); g[i] = 0;
    }
  };
  go([...b]);
  return found;
}

/** Eng kam harakat: to'lqin usuli */
function fewestMoves({ idish, maqsad, jomrak, boshlangich }) {
  let wave = [boshlangich ?? idish.map(() => 0)];
  const seen = new Set(wave.map(String));
  for (let step = 0; wave.length; step++) {
    if (wave.some((s) => s.includes(maqsad))) return step;
    const next = [];
    for (const s of wave) for (let i = 0; i < s.length; i++) for (let j = -2; j < s.length; j++) {
      if (j === i || (j < 0 && !jomrak)) continue;
      const t = [...s];
      if (j === -2) t[i] = idish[i];
      else if (j === -1) t[i] = 0;
      else { const m = Math.min(s[i], idish[j] - s[j]); t[i] -= m; t[j] += m; }
      if (!seen.has(String(t))) { seen.add(String(t)); next.push(t); }
    }
    wave = next;
  }
  return -1;
}

const DAYS = ["Dushanba", "Seshanba", "Chorshanba", "Payshanba", "Juma", "Shanba", "Yakshanba"];
const perms = (a) => a.length < 2 ? [a] : a.flatMap((x, i) => perms([...a.slice(0, i), ...a.slice(i + 1)]).map((p) => [x, ...p]));
const only = (list) => (list.length === 1 ? String(list[0]) : `(${list.length} ta javob)`);
const range = (n) => Array.from({ length: n }, (_, i) => i);

/** Mantiq savollari: javob hamma holatni ko'rib chiqib topiladi */
const SOLVE = {
  kun: ({ bosh, keyin }) => { let k = bosh; for (let i = 0; i < keyin; i++) k = k === 6 ? 0 : k + 1; return DAYS[k]; },
  qator: ({ bosh, oxir }) => only(range(100).filter((n) => n - bosh + 1 === oxir)),
  arra: ({ bolak }) => { let n = 1, cuts = 0; while (n < bolak) { n++; cuts++; } return String(cuts); },
  singil: ({ ogil }) => String(Math.min(...range(20).filter((girls) => girls >= 1).map((girls) => ogil + girls))),
  lift: ({ a, t, b }) => { let sec = 0; for (let f = 1; f < b; f++) sec += t / (a - 1); return String(sec); },
  yosh: ({ farq, jami }) => only(range(100).filter((u) => u + u + farq === jami)),
  oyoq: ({ bosh, oyoq }) => only(range(bosh + 1).filter((q) => q * 4 + (bosh - q) * 2 === oyoq)),
  shilliq: ({ balandlik, kunduz, kecha }) => { let h = 0; for (let d = 1; ; d++) { h += kunduz; if (h >= balandlik) return String(d); h -= kecha; } },
  qol: ({ n }) => { let c = 0; for (let i = 0; i < n; i++) for (let j = i + 1; j < n; j++) c++; return String(c); },
  paypoq: ({ rang }) => { for (let n = 1; ; n++) if (n > rang) return String(n); },
  tarozi: ({ n }) => {
    const need = [0, 0];
    for (let m = 2; m <= n; m++) { // k tadan ikki pallaga: eng yomon holat
      need[m] = Math.min(...range(Math.floor(m / 2)).map((i) => 1 + Math.max(need[i + 1], need[m - 2 * (i + 1)] ?? 0)));
    }
    return String(need[n]);
  },
  usta: ({ a, b }) => String((b * a) / b), // bitta stul = a usta-soat; b usta, b stul
  tartib: ({ ismlar, taqqos, orin }) => only([...new Set(perms(ismlar).filter((p) => taqqos.every(([x, y, t]) =>
    t === "baland" ? p.indexOf(x) < p.indexOf(y) : p.indexOf(x) > p.indexOf(y))).map((p) => p[orin]))]),
  rost: ({ ismlar, gaplar }) => only(ismlar.filter((_, kim) => gaplar.filter(([p, ha]) => (p === kim) === ha).length === 1)),
};

export function checkAll(dir) {
  const errs = [], read = (f) => JSON.parse(fs.readFileSync(path.join(dir, f), "utf-8"));
  const need = (cond, msg) => { if (!cond) errs.push(msg); };
  const options = (name, v, i) => need(v.length === 4 && new Set(v).size === 4 && i >= 0 && i < 4, `${name}: variantlar xato`);

  const sonlar = read("sonlar.json");
  need(sonlar.length === 10, "sonlar: 10 daraja bo'lishi kerak");
  sonlar.flat().forEach((q) => {
    const name = `sonlar ${q.qator.join(",")}`, f = fits(q.qator);
    options(name, q.variantlar, q.togri);
    need(f.length === 1 && f[0] === q.variantlar[q.togri], `${name}: qoida yagona emas yoki javob xato (${f})`);
  });

  const sudoku = read("sudoku.json");
  need(sudoku.length === 10, "sudoku: 10 daraja bo'lishi kerak");
  sudoku.forEach((d, l) => d.jumboqlar.forEach((j) => {
    const r = solveSudoku(j.boshlangich, d.olcham);
    need(r.length === 1 && String(r[0]) === String(j.yechim), `sudoku ${l + 1}-daraja: yechim yagona emas`);
  }));

  const letters = (w) => w.match(/sh|ch|[og]'|./g).sort().join("|");
  const words = read("sozlar.json").darajalar, all = words.flat();
  need(words.length === 10, "so'zlar: 10 daraja bo'lishi kerak");
  need(new Set(all.map((w) => w.soz)).size === all.length, "so'zlar: takror so'z bor");
  all.forEach((w) => {
    need(/^[a-z']+$/.test(w.soz) && w.belgi, `so'z ${w.soz}: yozuvi yoki belgisi xato`);
    (w.yana ?? []).forEach((y) => need(letters(y) === letters(w.soz), `so'z ${w.soz}: "${y}" boshqa harflardan`));
    all.forEach((o) => need(o === w || letters(o.soz) !== letters(w.soz) || w.yana?.includes(o.soz), `so'z ${w.soz}: "${o.soz}" ham mos`));
  });

  const suv = read("suv.json");
  need(suv.length === 10, "suv: 10 daraja bo'lishi kerak");
  suv.forEach((p, l) => need(fewestMoves(p) === p.engKam && p.engKam > 0, `suv ${l + 1}-daraja: eng kam harakat ${fewestMoves(p)}`));

  const zukko = read("zukko.json");
  let waiting = 0;
  zukko.forEach((q) => {
    options(`savol "${q.savol}"`, q.variantlar, q.togri);
    if (q.holat !== "tekshirilgan") { need(q.holat === "tekshirish kerak", `savol "${q.savol}": holat noto'g'ri`); waiting++; return; }
    if (!q.tekshir) { need(q.manba, `savol "${q.savol}": manba yo'q`); return; }
    const a = SOLVE[q.tekshir.tur](q.tekshir);
    need(a === q.variantlar[q.togri], `savol "${q.savol}": hisob ${a}, faylda ${q.variantlar[q.togri]}`);
  });
  for (let l = 1; l <= 10; l++) {
    need(zukko.filter((q) => q.daraja === l && q.holat === "tekshirilgan").length >= 6, `zukko ${l}-daraja: 6 tadan kam savol`);
  }
  return { errs, info: `${sonlar.flat().length} qator, ${sudoku.length * 3} sudoku, ${all.length} so'z, ${suv.length} suv jumbog'i, ${zukko.length - waiting} savol (yana ${waiting} tasi "tekshirish kerak")` };
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const { errs, info } = checkAll(path.resolve(import.meta.dirname, "../artifacts/platform/src/modules/brain/data"));
  errs.forEach((e) => console.error("❌ " + e));
  if (errs.length) process.exit(1);
  console.log("✅ Aql o'yinlari savollari to'g'ri: " + info);
}
