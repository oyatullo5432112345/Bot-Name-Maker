// Skinlar: taxtalar, shaxmat figuralari va shashka donalari. Hammasi SVG, kod bilan chizilgan.

export const TAXTALAR = {
  rishton: { nom: 'Rishton', och: '#dfeaf0', toq: '#4f86ad' },
  zumrad: { nom: 'Zumrad', och: '#eef0dc', toq: '#5f8f63' },
  yongoq: { nom: 'Yong\'oq', och: '#ecd2a6', toq: '#a56b3f' },
  marmar: { nom: 'Marmar', och: '#e8e8ea', toq: '#8b919c' },
  atlas: { nom: 'Atlas', och: '#f6dfae', toq: '#b1455b' },
  siyoh: { nom: 'Siyohrang', och: '#e7e1f2', toq: '#7c69a8' },
  tungi: { nom: 'Tungi', och: '#7f8ea3', toq: '#3c4a60' },
};

// oq / qora: [to'ldirish yuqorisi, pasti, chiziq, bezak]
export const TOPLAMLAR = {
  klassik: { nom: 'Klassik', oq: ['#ffffff', '#f1efe9', '#2a2f38', '#2a2f38'], qora: ['#4a4f59', '#23262d', '#0c0e12', '#e9ebef'] },
  yogoch: { nom: 'Yog\'och', oq: ['#fbe3b4', '#d9a863', '#6b4119', '#8a5a2a'], qora: ['#8a4b2c', '#4b2112', '#260e06', '#e8b98a'] },
  rishton: { nom: 'Kulol', oq: ['#ffffff', '#dcebf4', '#12477f', '#1a8fa0'], qora: ['#2166a6', '#0f3568', '#071c3b', '#8fe0df'] },
  oltin: { nom: 'Oltin va po\'lat', oq: ['#ffe9a3', '#d3931b', '#6d4505', '#8f5c08'], qora: ['#8d9bb0', '#3d495c', '#161d29', '#e3ebf6'] },
  tanga: { nom: 'Tanga', tanga: true, oq: ['#ffffff', '#ece6d8', '#5c4a2c', '#5c4a2c'], qora: ['#3b3f4c', '#1d2029', '#0b0c10', '#f1d38a'] },
  chizma: { nom: 'Chizma', chizma: true, oq: ['#ffffff', '#ffffff', '#1b2a44', '#1b2a44'], qora: ['#1b2a44', '#1b2a44', '#ffffff', '#ffffff'] },
};

const TAG = '<path d="M27 90c-2-7 1-11 6-13h34c5 2 8 6 6 13z"/>';
// Har bir figura: [tana, bezak chiziqlari]
const SHAKL = {
  p: ['<path d="M41 47h18c0 13 4 21 11 30H30c7-9 11-17 11-30z"/><path d="M36 43h28v6H36z"/><circle cx="50" cy="31" r="13.5"/>' + TAG, ''],
  r: ['<path d="M34 42h32l3 35H31z"/><path d="M28 17h11v8h6v-8h10v8h6v-8h11v20l-7 7H35l-7-7z"/>' + TAG, '<path d="M34 44h32M32 68h36"/>'],
  n: ['<path d="M31 77c-1-17 15-22 15-35-6 6-12 5-17 11l-8-9c3-11 11-20 20-26l1-9 9 7c20 2 29 21 24 61z"/>' + TAG, '<circle cx="42" cy="31" r="2.6" class="t"/><path d="M59 27c8 9 10 24 8 42"/>'],
  b: ['<path d="M41 60h18l8 17H33z"/><path d="M50 16c13 11 19 21 19 30 0 8-5 13-11 16H42c-6-3-11-8-11-16 0-9 6-19 19-30z"/><circle cx="50" cy="13" r="5"/>' + TAG, '<path d="M50 30v18M41 39h18M39 62h22"/>'],
  q: ['<path d="M20 29l13 21 4-29 13 26 13-26 4 29 13-21-9 38 1 10H28l1-10z"/><circle cx="19" cy="26" r="5"/><circle cx="37" cy="18" r="5"/><circle cx="63" cy="18" r="5"/><circle cx="81" cy="26" r="5"/><circle cx="50" cy="42" r="4"/>' + TAG, '<path d="M31 66c12-4 26-4 38 0"/>'],
  k: ['<path d="M46 7h8v7h7v8h-7v11h-8V22h-7v-8h7z"/><path d="M50 40c5-13 31-12 31 6 0 10-9 14-11 23l1 8H29l1-8c-2-9-11-13-11-23 0-18 26-19 31-6z"/>' + TAG, '<path d="M50 41v24M31 67c12-4 26-4 38 0"/>'],
};

const TOJ = 'M31 62l-5-25 13 10 11-17 11 17 13-10-5 25z';
const yulduz = (r1, r2, n = 8) => Array.from({ length: n * 2 }, (_, i) => {
  const a = (i * Math.PI) / n, r = i % 2 ? r2 : r1;
  return `${(50 + r * Math.sin(a)).toFixed(1)},${(50 - r * Math.cos(a)).toFixed(1)}`;
}).join(' ');

function shashkaSvg(s, nomi, [a, b, c, d], damka) {
  let ich;
  if (nomi === 'rishton') ich = `<polygon points="${yulduz(31, 22)}" fill="none" stroke="${d}" stroke-width="3" stroke-linejoin="round"/>` + (damka ? '' : `<circle cx="50" cy="50" r="9" fill="${d}"/>`);
  else if (nomi === 'yogoch') ich = [30, 22, 14].map((r) => `<circle cx="50" cy="50" r="${r}" fill="none" stroke="${d}" stroke-width="2.4" opacity=".75"/>`).slice(0, damka ? 1 : 3).join('');
  else if (nomi === 'oltin') ich = `<circle cx="50" cy="50" r="33" fill="none" stroke="${d}" stroke-width="3" stroke-dasharray="3 5"/>` + (damka ? '' : `<polygon points="${yulduz(18, 9, 5)}" fill="${d}"/>`);
  else if (nomi === 'tanga') ich = `<circle cx="50" cy="50" r="32" fill="none" stroke="${d}" stroke-width="2.5"/>` + (damka ? '' : `<path d="M50 32l18 18-18 18-18-18z" fill="none" stroke="${d}" stroke-width="3.5"/>`);
  else if (nomi === 'chizma') ich = damka ? '' : `<circle cx="50" cy="50" r="24" fill="none" stroke="${d}" stroke-width="4"/>`;
  else ich = `<circle cx="50" cy="50" r="29" fill="none" stroke="${d}" stroke-width="3" opacity=".55"/>`;
  const toj = damka ? `<path d="${TOJ}" transform="translate(9 9) scale(.82)" fill="#e9a820" stroke="${c}" stroke-width="4" stroke-linejoin="round"/>` : '';
  return `<circle cx="50" cy="54" r="40" fill="${c}"/><circle cx="50" cy="49" r="40" fill="${s.chizma ? a : 'url(#g)'}" stroke="${c}" stroke-width="3"/>${ich}${toj}`;
}

function shaxmatSvg(s, [a, b, c, d], x) {
  const [tana, bezak] = SHAKL[x];
  const toldir = s.chizma ? a : 'url(#g)';
  if (s.tanga) return `<circle cx="50" cy="53" r="43" fill="${c}"/><circle cx="50" cy="49" r="43" fill="url(#g)" stroke="${c}" stroke-width="2.5"/><circle cx="50" cy="49" r="37" fill="none" stroke="${d}" stroke-width="1.6" opacity=".6"/><g transform="translate(18 15) scale(.64)" fill="${d}">${tana}</g>`;
  return `<g fill="${toldir}" stroke="${c}" stroke-width="${s.chizma ? 4 : 3.2}" stroke-linejoin="round">${tana}</g><g fill="none" stroke="${d}" stroke-width="${s.chizma ? 3.4 : 2.8}" stroke-linecap="round">${bezak.replace('class="t"', `fill="${d}"`)}</g>`;
}

const kesh = new Map();
/** Dona rasmi. belgi: shaxmatda 'K','q'..., shashkada 'w','W','b','B' */
export function rasm(tur, belgi, toplam) {
  const k = tur + belgi + toplam;
  if (kesh.has(k)) return kesh.get(k);
  const s = TOPLAMLAR[toplam] ?? TOPLAMLAR.klassik;
  const katta = belgi === belgi.toUpperCase();
  const oq = tur === 'shaxmat' ? katta : belgi.toLowerCase() === 'w';
  const r = oq ? s.oq : s.qora;
  const ich = tur === 'shaxmat' ? shaxmatSvg(s, r, belgi.toLowerCase()) : shashkaSvg(s, toplam, r, katta);
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100"><defs><linearGradient id="g" x1="0" y1="0" x2=".35" y2="1"><stop stop-color="${r[0]}"/><stop offset="1" stop-color="${r[1]}"/></linearGradient></defs>${ich}</svg>`;
  const u = 'data:image/svg+xml,' + encodeURIComponent(svg);
  kesh.set(k, u);
  return u;
}

// ---------- Tanlangan ko'rinish ----------
const ASL = { taxta: 'rishton', shaxmat: 'klassik', shashka: 'yogoch', mavzu: 'kun', ovoz: true, koordinata: true };
let saqlangan = {};
try { saqlangan = JSON.parse(localStorage.getItem('korinish') || '{}'); } catch { /* buzilgan bo'lsa asl holat */ }
export const korinish = { ...ASL, ...saqlangan };
export function ozgartir(q) {
  Object.assign(korinish, q);
  try { localStorage.setItem('korinish', JSON.stringify(korinish)); } catch { /* xotira yopiq */ }
  document.documentElement.dataset.mavzu = korinish.mavzu;
}
