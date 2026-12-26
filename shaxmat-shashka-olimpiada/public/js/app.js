// Yo'naltirgich, umumiy holat va jonli oqim.
import { $, h, chiz, api, amal, xabarBer, sora } from './yordam.js';
import { ovoz } from './taxta.js';

export const holat = { men: null, tinglovchilar: new Set() };
const SAHIFA = {
  '': ['bosh', 'Bosh sahifa'], turnir: ['turnir', 'Turnir'], oyin: ['oyin', 'O\'yin'], mashq: ['mashq', 'Mashq'],
  reyting: ['reyting', 'Reyting'], korinish: ['korinish', 'Ko\'rinish'], kirish: ['kirish', 'Kirish'],
  hakam: ['hakam', 'Hakam xonasi'], diplom: ['diplom', 'Diplom'], qoida: ['qoida', 'Qoidalar'],
};
const MENYU = [['', 'Turnirlar'], ['mashq', 'Mashq'], ['reyting', 'Reyting'], ['qoida', 'Qoidalar'], ['korinish', 'Ko\'rinish']];
const manzil = () => location.hash.replace(/^#\/?/, '').split('/');

let oqim, kanal;
/** Jonli kanalga ulanish. Yangi oqim ochilgach eskisi yopiladi, orada xabar yo'qolmaydi. */
export function ulan(k = '') {
  kanal = k;
  const eski = oqim, y = new EventSource('api/oqim?kanal=' + encodeURIComponent(k));
  oqim = y;
  const yop = () => { eski?.close(); };
  y.onopen = () => { yop(); document.body.classList.remove('uzildi'); if (y.oldin) tarqat('yangila', {}); y.oldin = true; };
  y.onerror = () => {
    yop();
    document.body.classList.add('uzildi');
    if (y.readyState === 2 && oqim === y) setTimeout(() => { if (oqim === y) ulan(kanal); }, 3000);
  };
  y.addEventListener('holat', (e) => tarqat('holat', JSON.parse(e.data)));
  y.addEventListener('yangila', (e) => tarqat('yangila', JSON.parse(e.data)));
  y.addEventListener('oyin', (e) => {
    const { id } = JSON.parse(e.data);
    ovoz('bosh');
    menYangila();
    const [s, x] = manzil();
    if (s === 'diplom' || (s === 'oyin' && x === id)) return;
    xabarBer('O\'yiningiz boshlandi');
    location.hash = '#/oyin/' + id;
  });
}
const tarqat = (h, d) => { for (const f of [...holat.tinglovchilar]) f(h, d); };

export async function menYangila() {
  holat.men = await api('men').catch(() => holat.men);
  tepa();
}
function tepa() {
  const m = holat.men, [s] = manzil();
  chiz($('#menyu'), [...MENYU, ...(m?.rol === 'hakam' ? [['hakam', 'Hakam xonasi']] : [])].map(([k, n]) => h`<a href="#/${k}" ${s === k || (k === '' && s === 'turnir') ? h`aria-current="page"` : ''}>${n}</a>`));
  chiz($('#hisob'), m ? h`<span class="men">${m.ism}</span><button class="t kichkina" id="chiq">Chiqish</button>` : h`<a class="t kichkina" href="#/kirish">Kirish</a>`);
  const c = $('#chiq');
  if (c) c.onclick = async () => {
    if (!await sora('Hisobdan chiqasizmi?', 'Chiqish')) return;
    await amal(c, () => api('chiqish', {}));
    await menYangila();
    location.hash = '#/';
    chizSahifa();
  };
  const e = $('#eslatma'), kerak = m?.oyin && !(s === 'oyin' && manzil()[1] === m.oyin);
  e.hidden = !kerak;
  if (kerak) chiz(e, h`Sizning o'yiningiz ketmoqda. <a href="#/oyin/${m.oyin}">O'yinga qaytish</a>`);
}

let tozala, navbat = 0;
export async function chizSahifa() {
  const n = ++navbat, [s, ...p] = manzil(), [fayl, nomi] = SAHIFA[s] ?? SAHIFA[''];
  const joy = document.createElement('div');
  joy.className = 's-' + fayl;
  try {
    const m = await import(`./sahifa/${fayl}.js`);
    if (n !== navbat) return;
    tozala?.(); tozala = null;
    holat.tinglovchilar.clear();
    $('#asosiy').replaceChildren(joy);
    document.title = `${nomi} | Olimpiada`;
    tepa();
    scrollTo(0, 0);
    const t = await m.default(joy, ...p);
    if (n !== navbat) t?.(); else tozala = t;
  } catch (e) {
    if (n !== navbat) return;
    if (!joy.isConnected) $('#asosiy').replaceChildren(joy);
    chiz(joy, h`<section class="bosh-joy"><h1>${e.kod === 404 ? 'Topilmadi' : 'Sahifa ochilmadi'}</h1><p>${e.message}</p><p><a class="t asosiy" href="#/">Turnirlarga qaytish</a></p></section>`);
  }
}
addEventListener('hashchange', chizSahifa);
await menYangila();
chizSahifa();
