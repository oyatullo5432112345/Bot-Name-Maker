// Rus shashkasi (64 katak) qoidalari.
// w / b = oddiy dona, W / B = damka. Katak raqami shaxmatdagidek.
import { nom } from './shaxmat.js';
const DIAG = [[-1, -1], [-1, 1], [1, -1], [1, 1]];

export function boshlangich() {
  const b = Array(64).fill('');
  for (let i = 0; i < 64; i++) {
    const r = i >> 3;
    if ((r + i) & 1) b[i] = r < 3 ? 'b' : r > 4 ? 'w' : '';
  }
  return { b, t: 'w', h: 0 };
}

const oxirgi = (t) => (t === 'w' ? 0 : 7);
const ichida = (r, f) => r >= 0 && r < 8 && f >= 0 && f < 8;

/** Bir katakdan bitta sakrash variantlari: { to, u } (u - urilgan dona) */
function sakrash(b, i, damka, t, urilgan) {
  const chiq = [];
  for (const [a, c] of DIAG) {
    let r = (i >> 3) + a, f = (i & 7) + c;
    if (damka) while (ichida(r, f) && !b[r * 8 + f]) { r += a; f += c; }
    if (!ichida(r, f)) continue;
    const u = r * 8 + f;
    if (!b[u] || b[u].toLowerCase() === t || urilgan.includes(u)) continue;
    r += a; f += c;
    while (ichida(r, f) && !b[r * 8 + f]) {
      chiq.push({ to: r * 8 + f, u });
      if (!damka) break;
      r += a; f += c;
    }
  }
  return chiq;
}

function urishlar(s, i) {
  const b = s.b.slice(), chiq = [];
  const boshi = b[i] === b[i].toUpperCase();
  b[i] = ''; // yurayotgan dona o'z o'rnini bo'shatadi; urilganlar esa oxirigacha taxtada turadi
  const yur = (yol, urilgan, damka) => {
    const v = sakrash(b, yol.at(-1), damka, s.t, urilgan);
    if (!v.length) { if (urilgan.length) chiq.push({ y: yol, u: urilgan }); return; }
    const kengi = (x) => damka || x.to >> 3 === oxirgi(s.t);
    for (const u of new Set(v.map((x) => x.u))) {
      const shu = v.filter((x) => x.u === u);
      // Damka urishni davom ettira oladigan katakka to'xtashi shart
      const davom = shu.filter((x) => sakrash(b, x.to, kengi(x), s.t, [...urilgan, u]).length);
      for (const x of davom.length ? davom : shu) yur([...yol, x.to], [...urilgan, u], kengi(x));
    }
  };
  yur([i], [], boshi);
  return chiq;
}

/** Barcha qonuniy yurishlar: { y: yo'l, u: urilganlar }. Urish majburiy. */
export function yurishlar(s, faqatUrish = false) {
  const ur = [], oddiy = [];
  for (let i = 0; i < 64; i++) {
    const p = s.b[i];
    if (!p || p.toLowerCase() !== s.t) continue;
    ur.push(...urishlar(s, i));
    if (ur.length || faqatUrish) continue;
    const damka = p !== s.t;
    for (const [a, c] of DIAG) {
      if (!damka && a !== (s.t === 'w' ? -1 : 1)) continue;
      let r = (i >> 3) + a, f = (i & 7) + c;
      while (ichida(r, f) && !s.b[r * 8 + f]) {
        oddiy.push({ y: [i, r * 8 + f], u: [] });
        if (!damka) break;
        r += a; f += c;
      }
    }
  }
  return ur.length ? ur : oddiy;
}

export function qoy(s, m) {
  const b = s.b.slice(), p = b[m.y[0]];
  b[m.y[0]] = '';
  for (const u of m.u) b[u] = '';
  const aylandi = m.y.slice(1).some((i) => i >> 3 === oxirgi(s.t));
  b[m.y.at(-1)] = aylandi ? p.toUpperCase() : p;
  return { b, t: s.t === 'w' ? 'b' : 'w', h: m.u.length || p === s.t ? 0 : s.h + 1 };
}

export const kalit = (s) => s.b.map((x) => x || '.').join('') + s.t;
export const matn = (m) => m.y.map(nom).join('');
export const yozuv = (s, m) => m.y.map(nom).join(m.u.length ? ':' : '-');

export function yakun(s, takror) {
  if (!yurishlar(s).length) return { g: s.t === 'w' ? 'b' : 'w', sabab: s.b.some((p) => p.toLowerCase() === s.t) ? 'qamaldi' : 'dona-qolmadi' };
  if (takror >= 3) return { g: null, sabab: 'takror' };
  // Faqat damkalar yurib, urish bo'lmasa: 15 yurish; 3 tagacha damka qolganda 5 yurish
  const d = s.b.filter(Boolean);
  const kam = d.length <= 3 && d.every((p) => p === p.toUpperCase());
  if (s.h >= (kam ? 10 : 30)) return { g: null, sabab: 'damka-durang' };
  return null;
}

export const yutaOladi = () => true;

export function baho(s) {
  let v = 0;
  for (let i = 0; i < 64; i++) {
    const p = s.b[i];
    if (!p) continue;
    const oq = p.toLowerCase() === 'w', r = oq ? 7 - (i >> 3) : i >> 3, f = i & 7;
    const q = p === p.toUpperCase() ? 330 : 100 + r * 3 + (r === 0 ? 9 : 0) + (f > 1 && f < 6 ? 4 : 0);
    v += oq ? q : -q;
  }
  return s.t === 'w' ? v : -v;
}
