// Mashq uchun kompyuter raqib. Alohida oqimda (Web Worker) ishlaydi, sahifa qotmaydi.
import { Partiya } from '../engine/partiya.js';

const DARAJA = { // chuqurlik, vaqt (ms), tasodif (baho birligida)
  1: [1, 200, 160], 2: [2, 400, 60], 3: [3, 900, 15], 4: [12, 1800, 0],
};
const MOT = 1e6;
let q, tugash, tugun;
class Vaqt extends Error {}

const tartib = (s, y) => (q === undefined ? y : y.sort((a, b) => kuch(s, b) - kuch(s, a)));
const OGIR = { p: 1, n: 3, b: 3, r: 5, q: 9, k: 0 };
function kuch(s, m) {
  if (m.u) return m.u.length;
  let v = m.a === 'q' ? 90 : 0;
  if (m.ol) v += 100 + (OGIR[s.b[m.y[1]]?.toLowerCase()] ?? 1) * 10 - OGIR[s.b[m.y[0]].toLowerCase()];
  return v;
}

function izla(s, d, a, b, ply, bor) {
  if (!(++tugun & 511) && performance.now() > tugash) throw new Vaqt();
  const shaxmat = 'c' in s;
  if (d <= 0) {
    if (shaxmat) {
      const v = q.baho(s);
      if (v >= b || d < -6) return v;
      if (v > a) a = v;
      for (const m of tartib(s, q.yurishlar(s, true))) {
        const n = -izla(q.qoy(s, m), d - 1, -b, -a, ply + 1, bor);
        if (n > a) { a = n; if (a >= b) break; }
      }
      return a;
    }
    // Shashkada urish turganida pozitsiyani baholab bo'lmaydi: urishni oxirigacha ko'ramiz
    if (!q.yurishlar(s, true).length) return q.yurishlar(s).length ? q.baho(s) : ply - MOT;
  }
  if (bor.has(q.kalit(s)) && ply) return 0;
  const y = tartib(s, q.yurishlar(s));
  if (!y.length) return shaxmat && !q.shohda(s) ? 0 : ply - MOT;
  for (const m of y) {
    const n = -izla(q.qoy(s, m), d - 1, -b, -a, ply + 1, bor);
    if (n > a) { a = n; if (a >= b) break; }
  }
  return a;
}

export function tanla(tur, yurishlar, daraja) {
  const p = new Partiya(tur, yurishlar);
  q = p.q; tugun = 0;
  const [chuqur, ms, tasodif] = DARAJA[daraja];
  tugash = performance.now() + ms;
  const bor = new Set(p.soni.keys());
  let y = tartib(p.holat, p.yurishlar().slice()).map((m) => ({ m, v: 0 }));
  if (y.length === 1) return q.matn(y[0].m);
  try {
    for (let d = 1; d <= chuqur; d++) {
      const yangi = [];
      let a = -Infinity;
      for (const { m } of y) {
        // Tasodif kerak bo'lsa har yurishning aniq bahosi kerak, shuning uchun oyna ochiq qoladi
        const v = -izla(q.qoy(p.holat, m), d - 1, -Infinity, tasodif ? Infinity : -a, 1, bor);
        yangi.push({ m, v });
        if (v > a) a = v;
      }
      y = yangi.sort((x, z) => z.v - x.v);
      if (Math.abs(y[0].v) > MOT / 2) break;
    }
  } catch (e) { if (!(e instanceof Vaqt)) throw e; }
  if (tasodif && Math.abs(y[0].v) < MOT / 2) for (const x of y) x.v += Math.random() * tasodif;
  y.sort((x, z) => z.v - x.v);
  return q.matn(y[0].m);
}

if (typeof self !== 'undefined' && typeof window === 'undefined')
  self.onmessage = ({ data: d }) => self.postMessage({ id: d.id, yurish: tanla(d.tur, d.yurishlar, d.daraja) });
