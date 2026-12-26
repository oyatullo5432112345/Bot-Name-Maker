import { h, chiz, $, OYIN, natijaMatni, xabarBer } from '../yordam.js';
import { ulan } from '../app.js';
import { Taxta, ovoz } from '../taxta.js';
import { Partiya } from '../../engine/partiya.js';
import { yozuvlar, kochirgich, varaqla } from './oyin.js';

const DARAJA = { 1: 'Boshlovchi', 2: 'Havaskor', 3: 'Kuchli', 4: 'Usta' };
export default function (el) {
  let s = { tur: 'shaxmat', daraja: 1, rang: 'w' };
  try { s = { ...s, ...JSON.parse(localStorage.getItem('mashq') || '{}') }; } catch { /* asl holat */ }
  let p, bot, soni = 0, oylayapti = false;
  chiz(el, h`<div class="oyin ichi"><div class="stol"><div id="taxta"></div></div><div class="yon"><h1>Mashq</h1>
    <form id="f" class="mashq-f">
      <label>O'yin<select name="tur">${Object.entries(OYIN).map(([k, n]) => h`<option value="${k}">${n}</option>`)}</select></label>
      <label>Kompyuter darajasi<select name="daraja">${Object.entries(DARAJA).map(([k, n]) => h`<option value="${k}">${n}</option>`)}</select></label>
      <label>Sizning rangingiz<select name="rang"><option value="w">Oq</option><option value="b">Qora</option></select></label>
      <button class="t asosiy">Yangi o'yin</button></form>
    <div id="hol" aria-live="polite"></div><div class="qator"><button class="t" id="qaytar">Yurishni qaytarish</button></div><div id="yoz"></div>${kochirgich}</div></div>`);
  const f = $('#f', el);
  for (const k in s) f.elements[k].value = s[k];
  const taxta = new Taxta($('#taxta', el), { yur: (m) => yur(m) });
  taxta.el.classList.add('faol');

  const ishchi = () => {
    bot?.terminate();
    bot = new Worker(new URL('../bot.js', import.meta.url), { type: 'module' });
    bot.onmessage = ({ data: d }) => { if (d.id !== soni) return; oylayapti = false; yur(d.yurish); };
    bot.onerror = () => { oylayapti = false; xabarBer('Kompyuter raqib ishga tushmadi. Sahifani yangilang', true); korsat(); };
    oylayapti = false;
  };
  function yur(m) {
    const n = p.holat.b.filter(Boolean).length;
    if (!p.yur(m)) return;
    taxta.kor(p);
    ovoz(p.natija ? 'tugadi' : p.holat.b.filter(Boolean).length < n ? 'ur' : 'yur');
    navbat();
  }
  function navbat() {
    if (!p.natija && p.navbat !== s.rang) {
      oylayapti = true;
      const id = ++soni, tarix = p.tarix.slice();
      setTimeout(() => { if (id === soni) bot.postMessage({ id, tur: s.tur, yurishlar: tarix, daraja: Number(s.daraja) }); }, 300);
    }
    korsat();
  }
  const korsat = () => {
    chiz($('#hol', el), h`<p class="${p.natija ? 'natija' : 'navbat-m'}">${p.natija ? h`<strong>${p.natija.g === null ? 'Durang' : p.natija.g === s.rang ? 'Siz yutdingiz' : 'Kompyuter yutdi'}</strong><span>${natijaMatni(p.natija)}</span>` : oylayapti ? 'Kompyuter o\'ylayapti' : 'Sizning navbatingiz'}</p>`);
    chiz($('#yoz', el), yozuvlar(p, taxta.n));
    $('#qaytar', el).disabled = !p.tarix.length || (p.tarix.length === 1 && s.rang === 'b');
  };
  const yangi = () => {
    soni++; ishchi();
    p = new Partiya(s.tur);
    taxta.kim = s.rang; taxta.ayla(s.rang === 'b');
    taxta.kor(p); navbat();
  };
  f.onsubmit = (e) => {
    e.preventDefault();
    s = Object.fromEntries(new FormData(f));
    try { localStorage.setItem('mashq', JSON.stringify(s)); } catch { /* xotira yopiq */ }
    yangi();
  };
  $('#qaytar', el).onclick = () => {
    soni++; ishchi();
    const t = p.tarix.slice(0, -1);
    if ('wb'[t.length % 2] !== s.rang) t.pop();
    p = new Partiya(s.tur, t);
    taxta.kor(p); navbat();
  };
  const eski = varaqla(el, taxta, korsat);
  ulan();
  yangi();
  return () => { soni++; bot.terminate(); eski(); };
}
