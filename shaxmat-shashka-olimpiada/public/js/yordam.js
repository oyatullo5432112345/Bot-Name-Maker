// Umumiy yordamchilar: xavfsiz HTML, server bilan aloqa, vaqt va matnlar.
class Xom { constructor(s) { this.s = s; } toString() { return this.s; } }
const qochir = (v) => (v instanceof Xom ? v.s : Array.isArray(v) ? v.map(qochir).join('') : v === null || v === undefined || v === false ? '' : String(v).replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`));
/** Ichiga qo'yilgan qiymatlar avtomatik tozalanadi: h`<b>${ism}</b>` */
export const h = (s, ...v) => new Xom(s.reduce((a, x, i) => a + qochir(v[i - 1]) + x));
export const chiz = (el, x) => { el.innerHTML = qochir(x); };
export const $ = (s, el = document) => el.querySelector(s);
export const $$ = (s, el = document) => [...el.querySelectorAll(s)];

export async function api(yol, tana) {
  let r;
  try { r = await fetch('api/' + yol, tana === undefined ? {} : { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(tana) }); }
  catch { throw new Error('Server bilan aloqa yo\'q. Internetni tekshiring'); }
  const j = await r.json().catch(() => null);
  if (!r.ok) throw Object.assign(new Error(j?.xato ?? 'Serverda xato yuz berdi'), { kod: r.status });
  return j;
}

export function xabarBer(matn, xato = false) {
  const d = document.createElement('div');
  d.className = 'xabar' + (xato ? ' xato' : '');
  d.textContent = matn;
  $('#xabarlar').append(d);
  setTimeout(() => d.remove(), xato ? 6000 : 3500);
}
/** Tugma amali: bosilgan paytda bloklanadi, xatosi ko'rsatiladi */
export async function amal(tugma, f) {
  if (tugma) tugma.disabled = true;
  try { return await f(); } catch (e) { xabarBer(e.message, true); } finally { if (tugma) tugma.disabled = false; }
}
export function sora(savol, ha, izoh = '') {
  return new Promise((ok) => {
    const d = document.createElement('dialog');
    chiz(d, h`<form method="dialog"><h2>${savol}</h2>${izoh && h`<p>${izoh}</p>`}<div class="qator"><button class="t" value="yoq">Bekor qilish</button><button class="t asosiy" value="ha">${ha}</button></div></form>`);
    d.onclose = () => { ok(d.returnValue === 'ha'); d.remove(); };
    document.body.append(d);
    d.showModal();
  });
}

export const OYIN = { shaxmat: 'Shaxmat', shashka: 'Shashka' };
export const TIZIM = { shveytsariya: 'Shveytsariya', aylanma: 'Aylanma', nokaut: 'Nokaut' };
export const SABAB = {
  mot: 'mot', pat: 'pat', takror: 'pozitsiya 3 marta takrorlandi', ellik: '50 yurish qoidasi', 'kam-figura': 'mot qilishga figura yetmaydi',
  qamaldi: 'yuradigan dona qolmadi', 'dona-qolmadi': 'hamma donalar urildi', 'damka-durang': 'damkalar uzoq yurdi, urish bo\'lmadi',
  vaqt: 'vaqt tugadi', 'vaqt-durang': 'vaqt tugadi, raqibda yolg\'iz shoh', taslim: 'taslim bo\'ldi', kelishuv: 'kelishuv', kelmadi: 'raqib o\'yinga kelmadi', hakam: 'hakam qarori', bekor: 'o\'yin bekor qilindi',
};
export function natijaMatni(n) {
  if (!n) return '';
  if (n.sabab === 'bekor') return 'O\'yin bekor qilindi';
  return (n.g === 'w' ? 'Oqlar yutdi' : n.g === 'b' ? 'Qoralar yutdi' : 'Durang') + ': ' + (SABAB[n.sabab] ?? n.sabab);
}
export const natijaHisob = (n) => (!n ? '' : n.sabab === 'bekor' ? '-' : n.g === 'w' ? '1 : 0' : n.g === 'b' ? '0 : 1' : '½ : ½');
export const och = (x) => { const k = { 0.25: '¼', 0.5: '½', 0.75: '¾' }[x % 1] ?? ''; return k && x < 1 ? k : Math.floor(x) + k; };
export const vaqtNazorati = (v) => `${v.asos / 60} daqiqa` + (v.qosh ? ` + ${v.qosh} soniya` : '');
export function soatMatni(ms) {
  ms = Math.max(0, ms);
  if (ms < 10000) return `0:0${(Math.floor(ms / 100) / 10).toFixed(1)}`;
  const s = Math.ceil(ms / 1000), d = (x) => String(x).padStart(2, '0');
  return s >= 3600 ? `${Math.floor(s / 3600)}:${d(Math.floor(s / 60) % 60)}:${d(s % 60)}` : `${Math.floor(s / 60)}:${d(s % 60)}`;
}
const OY = ['yanvar', 'fevral', 'mart', 'aprel', 'may', 'iyun', 'iyul', 'avgust', 'sentabr', 'oktabr', 'noyabr', 'dekabr'];
export const sana = (t) => { const d = new Date(t); return `${d.getDate()}-${OY[d.getMonth()]}, ${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`; };
export const kunOy = (t) => { const d = new Date(t); return `${d.getFullYear()}-yil ${d.getDate()}-${OY[d.getMonth()]}`; };
export function qoldi(ms) {
  const s = Math.max(0, Math.ceil(ms / 1000)), k = Math.floor(s / 86400), c = Math.floor(s / 3600) % 24;
  return k ? `${k} kun ${c} soat` : soatMatni(Math.max(10000, s * 1000)).replace('0:10', s < 10 ? `0:0${s}` : '0:10');
}
export const sinflar = (s) => (s[0] === 1 && s[1] === 11 ? 'Barcha sinflar' : s[0] === s[1] ? `${s[0]}-sinf` : `${s[0]}-${s[1]}-sinflar`);
export const kimdan = (o) => [o.maktab, o.sinf && `${o.sinf}-sinf`].filter(Boolean).join(', ');
