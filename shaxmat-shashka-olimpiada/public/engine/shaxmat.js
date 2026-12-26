// Shaxmat qoidalari. Server ham, brauzer ham shu faylni ishlatadi.
// Katak raqami: 0 = a8 ... 63 = h1. Oq figuralar katta harf bilan.
export const nom = (i) => 'abcdefgh'[i & 7] + (8 - (i >> 3));
export const raqam = (s) => (8 - +s[1]) * 8 + (s.charCodeAt(0) - 97);

const OT = [[1, 2], [2, 1], [-1, 2], [-2, 1], [1, -2], [2, -1], [-1, -2], [-2, -1]];
const TOGRI = [[1, 0], [-1, 0], [0, 1], [0, -1]];
const DIAG = [[1, 1], [1, -1], [-1, 1], [-1, -1]];
const HAMMA = [...TOGRI, ...DIAG];
const oqmi = (p) => p < 'a';

export function boshlangich() {
  return {
    b: [...'rnbqkbnrpppppppp', ...Array(32).fill(''), ...'PPPPPPPPRNBQKBNR'],
    t: 'w', c: 'KQkq', e: -1, h: 0,
  };
}

export function fendan(fen) {
  const [joy, t, c, e, h] = fen.split(' ');
  const b = [];
  for (const x of joy.replaceAll('/', '')) {
    if (x > '0' && x < '9') for (let i = 0; i < +x; i++) b.push('');
    else b.push(x);
  }
  return { b, t, c: c === '-' ? '' : c, e: !e || e === '-' ? -1 : raqam(e), h: +h || 0 };
}

/** `sq` katagiga `kim` ('w' | 'b') hujum qilyaptimi */
export function hujumda(b, sq, kim) {
  const r = sq >> 3, f = sq & 7;
  const P = kim === 'w' ? (x) => x.toUpperCase() : (x) => x;
  const ol = (rr, ff) => (rr < 0 || rr > 7 || ff < 0 || ff > 7 ? null : b[rr * 8 + ff]);
  const pr = kim === 'w' ? r + 1 : r - 1;
  if (ol(pr, f - 1) === P('p') || ol(pr, f + 1) === P('p')) return true;
  for (const [a, c] of OT) if (ol(r + a, f + c) === P('n')) return true;
  for (const [a, c] of HAMMA) if (ol(r + a, f + c) === P('k')) return true;
  const nur = (yon, x, y) => {
    for (const [a, c] of yon) {
      let rr = r + a, ff = f + c, p;
      while ((p = ol(rr, ff)) === '') { rr += a; ff += c; }
      if (p && (p === x || p === y)) return true;
    }
    return false;
  };
  return nur(TOGRI, P('r'), P('q')) || nur(DIAG, P('b'), P('q'));
}

export function shohda(s, kim = s.t) {
  const k = s.b.indexOf(kim === 'w' ? 'K' : 'k');
  return hujumda(s.b, k, kim === 'w' ? 'b' : 'w');
}

/** Barcha qonuniy yurishlar: { y: [qayerdan, qayerga], a: aylanish, ol: urish } */
export function yurishlar(s, faqatUrish = false) {
  const { b, t } = s, oq = t === 'w', chiq = [];
  const qosh = (f, to, a) => {
    const ol = b[to] !== '' || (to === s.e && b[f].toLowerCase() === 'p');
    if (faqatUrish && !ol && !a) return;
    const m = { y: [f, to], a, ol };
    if (!shohda({ b: surish(s, m) }, t)) chiq.push(m);
  };
  for (let i = 0; i < 64; i++) {
    const p = b[i];
    if (!p || oqmi(p) !== oq) continue;
    const r = i >> 3, f = i & 7, x = p.toLowerCase();
    if (x === 'p') {
      const d = oq ? -1 : 1, bosh = oq ? 6 : 1, oxir = oq ? 0 : 7;
      const pq = (to) => {
        if (to >> 3 === oxir) for (const a of 'qrbn') qosh(i, to, a);
        else qosh(i, to);
      };
      if (b[i + 8 * d] === '') {
        pq(i + 8 * d);
        if (r === bosh && b[i + 16 * d] === '') qosh(i, i + 16 * d);
      }
      for (const c of [-1, 1]) {
        if (f + c < 0 || f + c > 7) continue;
        const to = i + 8 * d + c;
        if ((b[to] && oqmi(b[to]) !== oq) || to === s.e) pq(to);
      }
      continue;
    }
    const uzoq = x === 'r' || x === 'b' || x === 'q';
    const yon = x === 'n' ? OT : x === 'r' ? TOGRI : x === 'b' ? DIAG : HAMMA;
    for (const [a, c] of yon) {
      let rr = r + a, ff = f + c;
      while (rr >= 0 && rr < 8 && ff >= 0 && ff < 8) {
        const to = rr * 8 + ff;
        if (b[to] === '') qosh(i, to);
        else { if (oqmi(b[to]) !== oq) qosh(i, to); break; }
        if (!uzoq) break;
        rr += a; ff += c;
      }
    }
    if (x === 'k' && !faqatUrish) {
      const dush = oq ? 'b' : 'w';
      const boshKatak = oq ? 60 : 4;
      if (i === boshKatak && !hujumda(b, i, dush)) {
        if (s.c.includes(oq ? 'K' : 'k') && !b[i + 1] && !b[i + 2] && !hujumda(b, i + 1, dush)) qosh(i, i + 2);
        if (s.c.includes(oq ? 'Q' : 'q') && !b[i - 1] && !b[i - 2] && !b[i - 3] && !hujumda(b, i - 1, dush)) qosh(i, i - 2);
      }
    }
  }
  return chiq;
}

function surish(s, m) {
  const b = s.b.slice(), [f, to] = m.y, p = b[f], x = p.toLowerCase();
  b[f] = '';
  if (x === 'p' && to === s.e) b[to + (s.t === 'w' ? 8 : -8)] = '';
  b[to] = m.a ? (s.t === 'w' ? m.a.toUpperCase() : m.a) : p;
  if (x === 'k' && Math.abs(to - f) === 2) {
    const o = to > f;
    b[o ? to - 1 : to + 1] = b[o ? to + 1 : to - 2];
    b[o ? to + 1 : to - 2] = '';
  }
  return b;
}

const HUQUQ = { 60: 'KQ', 4: 'kq', 63: 'K', 56: 'Q', 7: 'k', 0: 'q' };
export function qoy(s, m) {
  const [f, to] = m.y, piyoda = s.b[f].toLowerCase() === 'p';
  let c = s.c;
  for (const i of m.y) if (HUQUQ[i]) for (const x of HUQUQ[i]) c = c.replace(x, '');
  return {
    b: surish(s, m), t: s.t === 'w' ? 'b' : 'w', c,
    e: piyoda && Math.abs(to - f) === 16 ? (f + to) / 2 : -1,
    h: piyoda || m.ol ? 0 : s.h + 1,
  };
}

export function kalit(s) {
  // En passant faqat haqiqatan urish mumkin bo'lsa pozitsiyani farqlaydi
  let e = '';
  if (s.e >= 0 && yurishlar(s, true).some((m) => m.y[1] === s.e && s.b[m.y[0]].toLowerCase() === 'p')) e = s.e;
  return s.b.map((x) => x || '.').join('') + s.t + s.c + e;
}

export const matn = (m) => nom(m.y[0]) + nom(m.y[1]) + (m.a || '');

/** Xalqaro (SAN) yozuv: Nf3, exd5, O-O, e8=Q# */
export function yozuv(s, m) {
  const [f, to] = m.y, x = s.b[f].toUpperCase();
  let r;
  if (x === 'K' && Math.abs(to - f) === 2) r = to > f ? 'O-O' : 'O-O-O';
  else if (x === 'P') r = (m.ol ? nom(f)[0] + 'x' : '') + nom(to) + (m.a ? '=' + m.a.toUpperCase() : '');
  else {
    const bosh = yurishlar(s).filter((k) => k.y[1] === to && k.y[0] !== f && s.b[k.y[0]] === s.b[f]).map((k) => k.y[0]);
    let q = '';
    if (bosh.length) {
      if (!bosh.some((k) => (k & 7) === (f & 7))) q = nom(f)[0];
      else if (!bosh.some((k) => k >> 3 === f >> 3)) q = nom(f)[1];
      else q = nom(f);
    }
    r = x + q + (m.ol ? 'x' : '') + nom(to);
  }
  const n = qoy(s, m);
  if (shohda(n)) r += yurishlar(n).length ? '+' : '#';
  return r;
}

/** O'yin tugaganmi: null yoki { g: 'w' | 'b' | null, sabab } */
export function yakun(s, takror) {
  if (!yurishlar(s).length) return shohda(s) ? { g: s.t === 'w' ? 'b' : 'w', sabab: 'mot' } : { g: null, sabab: 'pat' };
  const f = [];
  s.b.forEach((p, i) => { if (p && p.toLowerCase() !== 'k') f.push([p.toLowerCase(), ((i >> 3) + i) & 1]); });
  if (!f.length || (f.length === 1 && 'bn'.includes(f[0][0])) || f.every(([p, r]) => p === 'b' && r === f[0][1])) return { g: null, sabab: 'kam-figura' };
  if (takror >= 3) return { g: null, sabab: 'takror' };
  if (s.h >= 100) return { g: null, sabab: 'ellik' };
  return null;
}

/** Vaqt tugaganda raqib yuta oladimi (yolg'iz shoh yuta olmaydi) */
export const yutaOladi = (s, kim) => s.b.some((p) => p && oqmi(p) === (kim === 'w') && p.toLowerCase() !== 'k');

// --- Mashq uchun baholash ---
const QIYMAT = { p: 100, n: 320, b: 335, r: 500, q: 950, k: 0 };
export function baho(s) {
  let v = 0, kuch = 0;
  for (const p of s.b) if (p) { const x = p.toLowerCase(); if (x !== 'p') kuch += QIYMAT[x]; }
  const oxirgi = kuch < 2600;
  for (let i = 0; i < 64; i++) {
    const p = s.b[i];
    if (!p) continue;
    const oq = oqmi(p), x = p.toLowerCase(), r = oq ? 7 - (i >> 3) : i >> 3, f = i & 7;
    const markaz = 6 - (Math.abs(f - 3.5) + Math.abs(r - 3.5));
    let q = QIYMAT[x];
    if (x === 'p') q += r * (oxirgi ? 12 : 4) + (f > 1 && f < 6 ? markaz * 5 : 0);
    else if (x === 'n') q += markaz * 9;
    else if (x === 'b') q += markaz * 5 + (r ? 8 : 0);
    else if (x === 'q') q += markaz * 2;
    else if (x === 'r') q += r === 6 ? 20 : 0;
    else q += oxirgi ? markaz * 8 : (r ? -r * 22 : (f < 3 || f > 5 ? 28 : 0));
    v += oq ? q : -q;
  }
  return s.t === 'w' ? v : -v;
}
