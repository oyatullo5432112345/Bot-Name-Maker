import { h, chiz, $, api, amal, sora, OYIN, TIZIM, vaqtNazorati, sana, qoldi, sinflar, kimdan, och, xabarBer } from '../yordam.js';
import { holat, ulan } from '../app.js';
import { belgi } from './bosh.js';

const IZOH = {
  shveytsariya: 'Hech kim chiqib ketmaydi. Har turda ochkosi yaqin o\'yinchilar o\'zaro o\'ynaydi, bir raqib bilan ikki marta uchrashilmaydi. G\'alaba 1, durang ½ ochko. Teng ochkoda Buxgolts (raqiblar ochkosi yig\'indisi), so\'ng Berger hisobi solishtiriladi.',
  aylanma: 'Hamma hamma bilan bir martadan o\'ynaydi. G\'alaba 1, durang ½ ochko. Teng ochkoda Berger hisobi solishtiriladi.',
  nokaut: 'Yutqazgan chiqib ketadi. Durangda ranglar almashib, yarim vaqt bilan qayta o\'ynaladi. Uchinchi durangda qora o\'ynagan o\'tadi. Yarim finalda yutqazganlar 3-o\'rin uchun o\'ynaydi.',
};

export default async function (el, id) {
  let t, kor = 'jadval', turi = null, olingan = 0;
  const yangila = async () => { t = await api('turnir/' + id); olingan = Date.now(); render(); };
  const o = (x) => t.odamlar[x];
  const ism = (x) => h`<span class="kim ${holat.men?.id === x ? 'men-ozim' : ''}">${o(x).ism}<small>${kimdan(o(x))}</small></span>`;

  function render() {
    const m = holat.men, hakam = m?.rol === 'hakam';
    chiz(el, h`
      <section class="bosh-qator ichi">${belgi(t.tur)}<div><h1>${t.nomi}</h1>
        <p>${OYIN[t.tur]}, ${TIZIM[t.tizim].toLowerCase()} tizimi. ${sinflar(t.sinf)}. ${vaqtNazorati(t.vaqt)}. ${t.soni} o'yinchi.</p></div>
        <div class="amal">${amallar(m)}</div></section>
      ${hakam ? h`<section class="ichi hakam-qator" aria-label="Hakam amallari">${hakamAmal()}</section>` : ''}
      ${t.holat === 'tugadi' && t.jadval.length ? shohsupa() : ''}
      <div class="ichi"><div class="tablar" role="tablist">${[['jadval', 'Jadval'], ['turlar', 'Turlar'], ['maktab', 'Maktablar'], ['nizom', 'Nizom']].map(([k, n]) => h`<button role="tab" aria-selected="${kor === k}" data-tab="${k}">${n}</button>`)}</div>
      <div role="tabpanel">${{ jadval, turlar, maktab, nizom }[kor]()}</div></div>`);
    sanoq();
  }
  const amallar = (m) => {
    if (t.holat === 'tugadi') return h`<p class="hol tugadi">Tugadi</p>`;
    const s = t.holat === 'royxat' ? h`<p class="sanoq" data-t="${t.boshlanish ?? ''}"></p>` : h`<p class="sanoq" data-k>${t.tn}-tur, jami ${t.turSoni}</p>`;
    if (m?.rol === 'hakam') return s;
    if (t.men) return h`${s}<button class="t" data-a="chiq">${t.holat === 'royxat' ? 'Yozilishni bekor qilish' : 'Turnirdan chiqish'}</button>`;
    return t.holat === 'royxat' ? h`${s}<button class="t asosiy" data-a="qoshil">Turnirga yozilish</button>` : s;
  };
  const hakamAmal = () => h`
    ${t.holat === 'royxat' ? h`<button class="t asosiy" data-a="boshla">Turnirni boshlash</button><button class="t" data-a="ochir">O'chirish</button>${t.band ? h`<span class="izoh">${t.band} o'yinchi boshqa turnirda o'ynayapti. U tugagach boshlash mumkin.</span>` : ''}` : ''}
    ${t.holat === 'ketmoqda' ? h`${t.keyingi !== null ? h`<button class="t asosiy" data-a="keyingi">Keyingi turni boshlash</button>` : ''}<button class="t" data-a="pauza">${t.pauza ? 'Davom ettirish' : 'Turlar orasida to\'xtatish'}</button><button class="t" data-a="yakunla">Turnirni yakunlash</button>` : ''}
    ${t.holat === 'tugadi' ? h`<button class="t" data-a="ochir">O'chirish</button>` : ''}
    <a class="t" href="api/turnir/${t.id}/csv" download>Excel uchun yuklash</a>`;
  const shohsupa = () => h`<section class="shohsupa ichi">${[1, 0, 2].filter((i) => t.jadval[i]).map((i) => { const q = t.jadval[i]; return h`<div class="p${i + 1}"><b>${i + 1}</b>${ism(q.id)}<a href="#/diplom/${t.id}/${q.id}">Diplom</a></div>`; })}</section>`;

  const katak = (n) => (!n ? '' : n.raqib ? h`<td class="${n.ochko === 1 ? 'g' : n.ochko === 0 ? 'm' : ''}" title="${n.rang === 'w' ? 'Oq' : 'Qora'}, raqib: ${o(n.raqib).ism}"><i class="rang ${n.rang}"></i>${n.ochko === null ? '…' : och(n.ochko)}</td>` : h`<td title="Raqibsiz tur">${och(n.ochko)}</td>`);
  const jadval = () => (!t.jadval.length ? h`<p class="bosh-holat">Hali hech kim yozilmagan. Birinchi bo'ling.</p>`
    : h`<div class="keng"><table class="jadval"><thead><tr><th>O'rin</th><th>O'yinchi</th><th>Reyting</th>${t.turlar.map((_, i) => h`<th>${i + 1}-t</th>`)}${t.tn ? h`<th>Ochko</th><th>${t.tizim === 'aylanma' ? 'Berger' : 'Buxgolts'}</th>` : ''}${holat.men?.rol === 'hakam' && t.holat !== 'tugadi' ? h`<th></th>` : ''}</tr></thead><tbody>
      ${t.jadval.map((q) => h`<tr class="${o(q.id).faol ? '' : 'chiqqan'} ${holat.men?.id === q.id ? 'ozim' : ''}"><td>${t.tn ? q.orin : ''}</td><td>${ism(q.id)}</td><td>${o(q.id).r}</td>
        ${t.turlar.map((_, i) => (q.natijalar[i] ? katak(q.natijalar[i]) : h`<td></td>`))}
        ${t.tn ? h`<td class="ochko">${och(q.ochko)}</td><td>${och(t.tizim === 'aylanma' ? q.berger : q.buxgolts)}</td>` : ''}
        ${holat.men?.rol === 'hakam' && t.holat !== 'tugadi' ? h`<td>${o(q.id).faol ? h`<button class="t kichkina" data-chetlat="${q.id}">Chetlatish</button>` : 'chiqqan'}</td>` : ''}</tr>`)}</tbody></table></div>`);
  const turlar = () => {
    if (!t.turlar.length) return h`<p class="bosh-holat">Juftliklar turnir boshlanganda tuziladi.</p>`;
    const k = turi ?? t.turlar.length - 1;
    return h`<div class="tur-tanla">${t.turlar.map((_, i) => h`<button class="t kichkina" aria-pressed="${i === k}" data-turi="${i}">${i + 1}-tur</button>`)}</div>
      <ol class="juftlar">${t.turlar[k].filter((j) => j.a).map((j) => { const g = j.oyinlar.at(-1);
        const ich = h`${ism(j.a)}<b class="hisob">${!j.b ? 'raqibsiz' : j.n ? `${och(j.n[0])} : ${och(j.n[1])}` : 'o\'ynalmoqda'}</b>${j.b ? ism(j.b) : h`<span></span>`}`;
        return h`<li>${j.uchinchi ? h`<small class="uch">3-o'rin uchun</small>` : ''}${g ? h`<a href="#/oyin/${g}">${ich}</a>` : h`<div>${ich}</div>`}${j.oyinlar.length > 1 ? h`<small class="uch">Durang bo'lgan o'yinlar: ${j.oyinlar.slice(0, -1).map((x, i) => h`<a href="#/oyin/${x}">${i + 1}-o'yin</a> `)}</small>` : ''}</li>`; })}</ol>`;
  };
  const maktab = () => (!t.maktablar.length || !t.tn ? h`<p class="bosh-holat">Jamoaviy hisob birinchi turdan keyin chiqadi.</p>` : h`<p class="izoh">Har maktabdan eng yaxshi 3 o'yinchining ochkosi qo'shiladi.</p>
    <table class="jadval"><thead><tr><th>O'rin</th><th>Maktab</th><th>O'yinchilar</th><th>Ochko</th></tr></thead><tbody>${t.maktablar.map((m, i) => h`<tr><td>${i + 1}</td><td>${m.maktab}</td><td>${m.soni}</td><td class="ochko">${och(m.ochko)}</td></tr>`)}</tbody></table>`);
  const nizom = () => h`<div class="matn"><h2>${TIZIM[t.tizim]} tizimi</h2><p>${IZOH[t.tizim]}</p>
    <h2>Vaqt</h2><p>Har o'yinchiga ${vaqtNazorati(t.vaqt)}. Soat ikkala tomon birinchi yurishini qilgach yuradi. Birinchi yurish uchun ${t.vaqt.kutish} soniya beriladi: ulgurmagan yutqazadi, ikki marta kelmagan turnirdan chiqariladi. Turlar orasidagi tanaffus ${t.tanaffus} soniya.</p>
    <h2>Halol o'yin</h2><p>Dastur yoki boshqa odamdan yordam olish taqiqlanadi. O'yin paytida boshqa oynaga o'tishlar soni hakamga ko'rinadi. Bahsli holatda qarorni hakam chiqaradi.</p><p><a href="#/qoida">O'yin qoidalari</a></p></div>`;

  function sanoq() {
    const s = $('.sanoq', el);
    if (!s) return;
    if ('t' in s.dataset) { const b = Number(s.dataset.t); s.textContent = !b ? 'Hakam boshlashini kutyapmiz' : b > Date.now() ? `Boshlanishiga ${qoldi(b - Date.now())}` : t.band ? 'Oldingi turnir tugashini kutyapmiz' : t.soni < 2 ? 'Yana o\'yinchi kerak' : 'Hozir boshlanadi'; }
    else if (t.keyingi !== null) s.textContent = t.pauza ? 'Tanaffus: hakam davom ettiradi' : `${t.tn + 1}-turgacha ${qoldi(t.keyingi - (Date.now() - olingan))}`;
  }
  el.onclick = (e) => {
    const b = e.target.closest('button');
    if (!b) return;
    const d = b.dataset;
    if (d.tab) { kor = d.tab; render(); $(`[data-tab="${kor}"]`, el).focus(); return; }
    if (d.turi) { turi = Number(d.turi) === t.turlar.length - 1 ? null : Number(d.turi); render(); return; }
    if (d.a === 'qoshil' && !holat.men) {
      try { sessionStorage.setItem('qayt', location.hash); } catch { /* xotira yopiq */ }
      location.hash = '#/kirish/yangi'; return;
    }
    amal(b, async () => {
      if (d.chetlat) {
        if (!await sora(`${o(d.chetlat).ism} chetlatilsinmi?`, 'Chetlatish', 'Joriy o\'yini yutqazilgan hisoblanadi.')) return;
        await api(`turnir/${id}/chetlat`, { uid: d.chetlat });
      } else if (d.a) {
        const s = { chiq: t.holat === 'ketmoqda' && ['Turnirdan chiqasizmi?', 'Chiqish', 'Joriy o\'yiningiz yutqazilgan hisoblanadi, qaytib bo\'lmaydi.'], ochir: ['Turnir o\'chirilsinmi?', 'O\'chirish', 'Jadval va natijalar qaytarilmaydi.'], yakunla: ['Turnir yakunlansinmi?', 'Yakunlash', 'Tugamagan o\'yinlar bekor bo\'ladi.'] }[d.a];
        if (s && !await sora(...s)) return;
        await api(`turnir/${id}/${d.a}`, {});
        if (d.a === 'ochir') { location.hash = '#/'; return; }
        if (d.a === 'qoshil') xabarBer('Yozildingiz. Turnir boshlanganda sahifa ochiq tursin');
      }
      await yangila();
    });
  };
  await yangila();
  ulan('t:' + id);
  holat.tinglovchilar.add((x) => { if (x === 'yangila') yangila().catch(() => {}); });
  const s = setInterval(sanoq, 500);
  return () => clearInterval(s);
}
