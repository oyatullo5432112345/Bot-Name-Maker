import { h, chiz, $, $$, api, OYIN, TIZIM, vaqtNazorati, sana, qoldi, sinflar, kimdan, natijaHisob, xabarBer, amal } from '../yordam.js';
import { holat, ulan, menYangila } from '../app.js';
import { Taxta } from '../taxta.js';
import { rasm } from '../figuralar.js';
import { Partiya } from '../../engine/partiya.js';

// Anderssen - Kizeritskiy, London, 1851: "O'lmas partiya"
const OLMAS = 'e2e4 e7e5 f2f4 e5f4 f1c4 d8h4 e1f1 b7b5 c4b5 g8f6 g1f3 h4h6 d2d3 f6h5 f3h4 h6g5 h4f5 c7c6 g2g4 h5f6 h1g1 c6b5 h2h4 g5g6 h4h5 g6g5 d1f3 f6g8 c1f4 g5f6 b1c3 f8c5 c3d5 f6b2 f4d6 c5g1 e4e5 b2a1 f1e2 b8a6 f5g7 e8d8 f3f6 g8f6 d6e7'.split(' ');
export const belgi = (tur) => h`<img class="tur-belgi" alt="" src="${rasm(tur, tur === 'shaxmat' ? 'n' : 'B', tur === 'shaxmat' ? 'klassik' : 'rishton')}">`;
const HOLAT = { ketmoqda: 'Ketmoqda', royxat: 'Ro\'yxat ochiq', tugadi: 'Tugadi' };

export default async function (el) {
  chiz(el, h`
    <section class="kirish-qism"><div class="ichi">
      <div class="namoyish"><div id="katta"></div><p id="katta-izoh"></p></div>
      <div class="chaqiriq" id="chaqiriq"></div>
    </div></section>
    <div class="ichi ikki">
      <section><h2>Turnirlar</h2><div id="turnirlar"></div></section>
      <aside>
        <h2>Tezkor o'yin</h2>
        <p class="izoh">Turnirsiz, 5 daqiqa + 3 soniya. Reytingga ta'sir qilmaydi.</p>
        <div id="tezkor" class="qator"></div>
        <h2>Maktablar medallari</h2><div id="medallar"></div>
      </aside>
    </div>
    <section class="ichi" id="jonli-qism" hidden><h2>Hozir o'ynalmoqda</h2><div class="jonli" id="jonli"></div></section>`);

  let namoyish = new Partiya('shaxmat', OLMAS), n = 0, jonliId, partiya, mal;
  const katta = new Taxta($('#katta', el), { kichik: false });
  katta.el.tabIndex = -1; katta.el.removeAttribute('role'); katta.el.setAttribute('aria-hidden', 'true');
  const sokin = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const kadr = () => {
    if (jonliId) return;
    katta.kor(namoyish, sokin ? OLMAS.length : n);
    $('#katta-izoh', el).textContent = 'O\'lmas partiya. Anderssen va Kizeritskiy, London, 1851-yil';
    n = n >= OLMAS.length + 4 ? 0 : n + 1;
  };
  // Oxirgi pozitsiyada bir oz to'xtab turadi
  const kadrSoat = setInterval(() => { if (n > OLMAS.length) { n = n >= OLMAS.length + 4 ? 0 : n + 1; return; } if (!sokin) kadr(); }, 1300);
  kadr();

  const yangila = async () => {
    mal = await api('bosh');
    const kel = mal.turnirlar.find((t) => t.holat === 'royxat') ?? mal.turnirlar.find((t) => t.holat === 'ketmoqda');
    chiz($('#chaqiriq', el), kel ? h`
      <h1>${kel.nomi}</h1>
      <p class="katta-matn">${OYIN[kel.tur]}. ${sinflar(kel.sinf)}. Har o'yinchiga ${vaqtNazorati(kel.vaqt)}.</p>
      ${kel.holat === 'royxat' ? h`<p class="sanoq" data-t="${kel.boshlanish ?? ''}"></p>` : h`<p class="sanoq">${kel.tn}-tur o'ynalmoqda</p>`}
      <p class="qator"><a class="t asosiy katta" href="#/turnir/${kel.id}">${kel.holat === 'royxat' ? 'Turnirga yozilish' : 'Turnirni ko\'rish'}</a><a class="t och-t katta" href="#/mashq">Mashq qilish</a></p>`
      : h`<h1>Shaxmat va shashka olimpiadasi</h1>
      <p class="katta-matn">Maktab o'quvchilari brauzerda jonli bellashadi: juftlash, soat va jadvalni sayt o'zi yuritadi.</p>
      <p class="qator">${holat.men ? h`<a class="t asosiy katta" href="#/mashq">Mashq qilish</a>` : h`<a class="t asosiy katta" href="#/kirish/yangi">Ro'yxatdan o'tish</a><a class="t och-t katta" href="#/mashq">Mashq qilish</a>`}</p>`);
    sanoq();

    chiz($('#turnirlar', el), mal.turnirlar.length ? h`<ul class="turnirlar">${mal.turnirlar.map((t) => h`<li><a href="#/turnir/${t.id}">
      ${belgi(t.tur)}
      <span class="nomi"><b>${t.nomi}</b><small>${OYIN[t.tur]}, ${TIZIM[t.tizim].toLowerCase()} tizimi, ${t.turSoni} tur. ${sinflar(t.sinf)}</small>
        ${t.golib?.length ? h`<small>G'olib: ${t.golib[0].ism}, ${t.golib[0].maktab}</small>` : ''}</span>
      <span class="soni">${t.soni} o'yinchi</span>
      <span class="hol ${t.holat}">${t.holat === 'royxat' && t.boshlanish ? sana(t.boshlanish) : t.holat === 'ketmoqda' ? `${t.tn}-tur` : HOLAT[t.holat]}</span></a></li>`)}</ul>`
      : h`<p class="bosh-holat">Hozircha turnir yo'q. ${holat.men?.rol === 'hakam' ? h`<a href="#/hakam">Birinchi turnirni yarating</a>` : 'Hakam turnir ochishi bilan shu yerda ko\'rinadi.'}</p>`);

    chiz($('#medallar', el), mal.medallar.length ? h`<table class="medal"><thead><tr><th>Maktab</th><th><i class="m1"></i><span class="yashirin">Oltin</span></th><th><i class="m2"></i><span class="yashirin">Kumush</span></th><th><i class="m3"></i><span class="yashirin">Bronza</span></th></tr></thead>
      <tbody>${mal.medallar.map((m) => h`<tr><td>${m.maktab}</td>${m.s.map((x) => h`<td>${x}</td>`)}</tr>`)}</tbody></table>`
      : h`<p class="izoh">Birinchi turnir tugagach maktablar hisobi shu yerda chiqadi.</p>`);

    const j = mal.jonli[0];
    if (j) {
      if (jonliId !== j.id || partiya.tarix.join() !== j.yurishlar.join()) {
        if (jonliId === j.id && j.yurishlar.length === partiya.tarix.length + 1) partiya.yur(j.yurishlar.at(-1)); else partiya = new Partiya(j.tur, j.yurishlar);
        jonliId = j.id;
        katta.kor(partiya);
      }
      chiz($('#katta-izoh', el), h`Jonli: ${j.oq.ism} va ${j.qora.ism}. <a href="#/oyin/${j.id}">Tomosha qilish</a>`);
    } else if (jonliId) { jonliId = null; n = 0; kadr(); }
    const q = $('#jonli-qism', el);
    q.hidden = mal.jonli.length < 2;
    $('h2', q).textContent = `Hozir o'ynalmoqda: ${mal.jonliSoni} ta o'yin`;
    chiz($('#jonli', el), mal.jonli.slice(1).map((g) => h`<a href="#/oyin/${g.id}"><div data-g="${g.id}"></div><span>${g.oq.ism}</span><span>${g.qora.ism}</span></a>`));
    for (const d of $$('[data-g]', q)) { const g = mal.jonli.find((x) => x.id === d.dataset.g); new Taxta(d, { kichik: true }).kor(new Partiya(g.tur, g.yurishlar)); }
    tezkor();
  };
  const sanoq = () => {
    const s = $('.sanoq[data-t]', el);
    if (!s) return;
    const t = Number(s.dataset.t);
    s.textContent = !t ? 'Hakam boshlashini kutyapmiz' : t > Date.now() ? `Boshlanishiga ${qoldi(t - Date.now())}` : 'Hozir boshlanadi';
  };
  const tezkor = () => {
    const m = holat.men, q = $('#tezkor', el);
    if (m?.rol === 'hakam') return chiz(q, h`<p class="izoh">Hakam hisobi bilan o'ynab bo'lmaydi.</p>`);
    chiz(q, m?.navbat ? h`<span class="kutish">${OYIN[m.navbat]}: raqib qidirilmoqda</span><button class="t" data-bekor>Bekor qilish</button>`
      : Object.entries(OYIN).map(([k, x]) => h`<button class="t" data-tur="${k}">${x}</button>`));
  };
  $('#tezkor', el).onclick = (e) => {
    const b = e.target.closest('button');
    if (!b) return;
    if (!holat.men) { xabarBer('Avval hisobingizga kiring'); location.hash = '#/kirish'; return; }
    amal(b, async () => {
      if ('bekor' in b.dataset) await api('tezkor/bekor', {});
      else { const { id } = await api('tezkor', { tur: b.dataset.tur }); if (id) location.hash = '#/oyin/' + id; }
      await menYangila(); tezkor();
    });
  };
  await yangila();
  ulan('bosh');
  holat.tinglovchilar.add((x) => { if (x === 'yangila') yangila().catch(() => {}); });
  const s1 = setInterval(sanoq, 1000), s2 = setInterval(() => { if (jonliId && !document.hidden) yangila().catch(() => {}); }, 4000);
  return () => { clearInterval(kadrSoat); clearInterval(s1); clearInterval(s2); };
}
