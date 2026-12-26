import { h, chiz, $, $$, api, amal, sora, soatMatni, natijaMatni, natijaHisob, kimdan, xabarBer, vaqtNazorati, OYIN } from '../yordam.js';
import { holat, ulan, menYangila } from '../app.js';
import { Taxta, ovoz } from '../taxta.js';
import { rasm, korinish } from '../figuralar.js';
import { Partiya } from '../../engine/partiya.js';

const BOSH = { shaxmat: { p: 8, n: 2, b: 2, r: 2, q: 1 }, shashka: { w: 12 } };
/** Urib olingan donalar qatori */
export function olingan(p, n, rang) {
  const b = p.holatlar[n].b, chiq = [];
  if (p.tur === 'shashka') {
    const d = rang === 'w' ? 'b' : 'w', k = 12 - b.filter((x) => x.toLowerCase() === d).length;
    return Array(k).fill(d);
  }
  for (const x of 'qrbnp') {
    const d = rang === 'w' ? x : x.toUpperCase();
    for (let i = b.filter((y) => y === d).length; i < BOSH.shaxmat[x]; i++) chiq.push(d);
  }
  return chiq;
}
export const yozuvlar = (p, n) => h`<ol class="yozuv">${Array.from({ length: Math.ceil(p.yozuv.length / 2) }, (_, i) => h`<li>${[0, 1].map((k) => (p.yozuv[i * 2 + k] ? h`<button data-n="${i * 2 + k + 1}" ${n === i * 2 + k + 1 ? h`aria-current="true"` : ''}>${p.yozuv[i * 2 + k]}</button>` : ''))}</li>`)}</ol>`;
export const kochirgich = h`<div class="kochir"><button class="t" data-k="bosh" aria-label="Boshiga">|‹</button><button class="t" data-k="orqa" aria-label="Oldingi yurish">‹</button><button class="t" data-k="oldin" aria-label="Keyingi yurish">›</button><button class="t" data-k="oxir" aria-label="Oxiriga">›|</button><button class="t" data-k="ayla">Aylantirish</button></div>`;

/** Yurishlarni varaqlash: o'yin va mashq sahifalari uchun umumiy */
export function varaqla(el, taxta, chizdi) {
  const k = (q) => {
    const p = taxta.p, oxir = p.holatlar.length - 1;
    if (q === 'ayla') taxta.ayla();
    else { const n = { bosh: 0, orqa: taxta.n - 1, oldin: taxta.n + 1, oxir }[q] ?? q; taxta.kor(p, Math.max(0, Math.min(oxir, n))); }
    chizdi();
  };
  el.addEventListener('click', (e) => { const b = e.target.closest('[data-k],[data-n]'); if (b) k(b.dataset.k ?? Number(b.dataset.n)); });
  const tugma = (e) => { if (e.target.closest?.('input,select,textarea,.taxta,dialog')) return; const q = { ArrowLeft: 'orqa', ArrowRight: 'oldin', Home: 'bosh', End: 'oxir' }[e.key]; if (q) { e.preventDefault(); k(q); } };
  addEventListener('keydown', tugma);
  return () => removeEventListener('keydown', tugma);
}

export default async function (el, id) {
  let g = await api('oyin/' + id), kelgan = performance.now(), p = new Partiya(g.tur, g.yurishlar), kutilmoqda = false, ogoh = false;
  const uid = holat.men?.id, men = uid === g.oq.id ? 0 : uid === g.qora.id ? 1 : -1, hakam = holat.men?.rol === 'hakam';
  chiz(el, h`<div class="oyin ichi"><div class="stol"><div class="oyinchi" id="u1"></div><div id="taxta"></div><div class="oyinchi" id="u0"></div></div>
    <div class="yon"><div id="hol" aria-live="polite"></div><div id="amal" class="qator"></div><div id="yoz"></div>${kochirgich}<div id="past"></div></div></div>`);
  const taxta = new Taxta($('#taxta', el), { yur });
  if (men === 1) taxta.ayla(true);
  taxta.kim = men < 0 ? null : 'wb'[men];
  taxta.el.classList.toggle('faol', men >= 0 && !g.natija);

  async function yur(m) {
    const n = p.tarix.length;
    p.yur(m); kutilmoqda = true;
    const u = p.holatlar[n].b.filter(Boolean).length > p.holat.b.filter(Boolean).length;
    taxta.kor(p); ovoz(u ? 'ur' : 'yur');
    korsat();
    for (let i = 0; ; i++) {
      try { await api(`oyin/${id}/yur`, { yurish: m, n }); break; } catch (e) {
        if (!e.kod && i < 5) { await new Promise((r) => setTimeout(r, 1000)); continue; } // aloqa uzildi: qayta yuboramiz
        const y = await api('oyin/' + id).catch(() => null);
        if (y?.yurishlar[n] === m) { kutilmoqda = false; return qabul(y); } // yurish aslida yetib borgan
        xabarBer(e.message, true);
        kutilmoqda = false;
        if (y) { p = new Partiya(y.tur, y.yurishlar); taxta.kor(p); qabul(y); }
        return;
      }
    }
    kutilmoqda = false;
    korsat();
  }

  function qabul(y) {
    if (y.id !== id || (kutilmoqda && y.yurishlar.length < p.tarix.length)) return;
    const tugadi = !g.natija && y.natija;
    g = { ...g, ...y }; kelgan = performance.now();
    if (y.yurishlar.join() !== p.tarix.join()) {
      const oxirda = taxta.n === p.holatlar.length - 1, oldin = p.holat.b.filter(Boolean).length;
      if (y.yurishlar.length === p.tarix.length + 1 && y.yurishlar.slice(0, -1).join() === p.tarix.join()) p.yur(y.yurishlar.at(-1));
      else p = new Partiya(y.tur, y.yurishlar);
      if (oxirda || taxta.p !== p || men >= 0) taxta.kor(p);
      ovoz(p.holat.b.filter(Boolean).length < oldin ? 'ur' : 'yur');
    }
    if (tugadi) { ovoz('tugadi'); menYangila(); taxta.kim = null; taxta.el.classList.remove('faol'); taxta.kor(p); }
    korsat();
  }

  function korsat() {
    const past = taxta.aylangan ? 1 : 0;
    for (const joy of [0, 1]) {
      const t = joy ? 1 - past : past, u = t ? g.qora : g.oq;
      const e = $('#u' + joy, el);
      e.className = 'oyinchi' + (!g.natija && p.tarix.length % 2 === t ? ' navbat' : '');
      e.dataset.t = t;
      chiz(e, h`<i class="nuqta ${g.onlayn[t] ? 'bor' : ''}" title="${g.onlayn[t] ? 'Onlayn' : 'Oflayn'}"></i><div class="kim"><b>${u.ism}</b><small>${kimdan(u)}${kimdan(u) ? '. ' : ''}Reyting ${u.r}${g.dr ? h` <b class="${g.dr[t] < 0 ? 'kam' : 'kop'}">${g.dr[t] > 0 ? '+' : ''}${g.dr[t]}</b>` : ''}</small>
        <span class="olingan">${olingan(p, taxta.n, 'wb'[t]).map((x) => h`<img alt="" src="${rasm(g.tur, x, korinish[g.tur])}">`)}</span></div><time class="soat"></time>`);
    }
    soatlar();
    const d = g.durang, navbat = p.tarix.length % 2;
    chiz($('#hol', el), h`${g.turnir ? h`<p><a href="#/turnir/${g.turnir.id}">${g.turnir.nomi}</a>, ${g.turnir.tn}-tur</p>` : h`<p>Tezkor o'yin, ${OYIN[g.tur].toLowerCase()}</p>`}
      ${g.natija ? h`<p class="natija"><b>${natijaHisob(g.natija)}</b>${men >= 0 && g.natija.sabab !== 'bekor' ? h`<strong>${g.natija.g === null ? 'Durang' : g.natija.g === 'wb'[men] ? 'Siz yutdingiz' : 'Bu safar raqib kuchli keldi'}</strong>` : ''}<span>${natijaMatni(g.natija)}</span></p>`
        : h`<p class="navbat-m">${men < 0 ? `${navbat ? 'Qora' : 'Oq'}lar yuradi` : navbat === men ? 'Sizning navbatingiz' : 'Raqib o\'ylayapti'}</p>${g.birinchi !== null ? h`<p class="izoh" id="birinchi"></p>` : ''}`}
      ${!g.natija && men >= 0 && navbat === men && g.tur === 'shashka' && p.yurishlar()[0]?.u.length ? h`<p class="izoh">Urish majburiy: belgilangan donalardan biri bilan uring.</p>` : ''}`);
    chiz($('#amal', el), g.natija ? h`${g.turnir ? h`<a class="t asosiy" href="#/turnir/${g.turnir.id}">Turnirga qaytish</a>` : h`<a class="t asosiy" href="#/">Turnirlar</a>`}<a class="t" href="api/oyin/${id}/pgn" download>Partiyani yuklash</a>`
      : men >= 0 ? (d === 1 - men ? h`<span>Raqib durang taklif qildi</span><button class="t asosiy" data-a="durang">Rozi bo'lish</button><button class="t" data-a="rad">Rad etish</button>`
        : h`<button class="t" data-a="durang" ${d === men ? h`disabled` : ''}>${d === men ? 'Durang taklif qilindi' : 'Durang taklif qilish'}</button><button class="t xavf" data-a="taslim">Taslim bo'lish</button>`) : '');
    chiz($('#yoz', el), yozuvlar(p, taxta.n));
    const a = $('#yoz [aria-current]', el), y = $('#yoz .yozuv', el);
    if (a) y.scrollTop = a.offsetTop - y.offsetTop - y.clientHeight / 2;
    chiz($('#past', el), hakam ? h`<div class="hakam-quti"><h2>Hakam qarori</h2>${g.chiqish ? h`<p class="izoh">Boshqa oynaga o'tishlar: oq ${g.chiqish[0]}, qora ${g.chiqish[1]} marta</p>` : ''}
      ${!g.natija || g.turnir ? h`<div class="qator"><button class="t" data-hakam="w">Oq yutdi</button><button class="t" data-hakam="">Durang</button><button class="t" data-hakam="b">Qora yutdi</button></div>` : ''}</div>` : '');
  }
  function soatlar() {
    const o = performance.now() - kelgan;
    for (const e of $$('.oyinchi', el)) {
      const t = Number(e.dataset.t);
      // Soat qaysi tomonda yurishini serverdan kelgan holat belgilaydi
      const yuryapti = g.yuradi && g.yurishlar.length % 2 === t;
      const q = g.soat[t] - (yuryapti && !kutilmoqda ? o : 0), s = $('.soat', e);
      s.textContent = soatMatni(q);
      s.classList.toggle('oz', !g.natija && q < 20000);
      if (yuryapti && t === men && q < 20000 && !ogoh) { ogoh = true; ovoz('ur'); }
    }
    const b = $('#birinchi', el);
    if (b) b.textContent = `Birinchi yurish uchun ${Math.max(0, Math.ceil((g.birinchi - o) / 1000))} soniya qoldi`;
  }
  const eski = varaqla(el, taxta, korsat);
  el.addEventListener('click', (e) => {
    const b = e.target.closest('[data-a],[data-hakam]');
    if (!b) return;
    amal(b, async () => {
      const a = b.dataset.a;
      if (a === 'taslim') { if (await sora('Taslim bo\'lasizmi?', 'Taslim bo\'lish')) await api(`oyin/${id}/taslim`, {}); }
      else if (a) await api(`oyin/${id}/durang`, { rad: a === 'rad' });
      else if (await sora(`Natija: ${b.textContent}. Tasdiqlaysizmi?`, 'Tasdiqlash')) await api(`oyin/${id}/hakam`, { natija: b.dataset.hakam || null });
    });
  });
  const chiqdi = () => { if (document.hidden && men >= 0 && !g.natija) api(`oyin/${id}/chiqdi`, {}).catch(() => {}); };
  document.addEventListener('visibilitychange', chiqdi);
  taxta.kor(p); korsat();
  ulan('g:' + id);
  holat.tinglovchilar.add((x, d) => { if (x === 'holat') qabul(d); });
  const s = setInterval(soatlar, 100);
  return () => { clearInterval(s); eski(); document.removeEventListener('visibilitychange', chiqdi); };
}
