import { h, chiz, $, api, OYIN, kimdan, och, kunOy } from '../yordam.js';
import { ulan } from '../app.js';
import { rasm } from '../figuralar.js';
export default async function (el, tid, uid) {
  const t = await api('turnir/' + tid), q = t.jadval.find((x) => x.id === uid);
  if (!q || t.holat !== 'tugadi') throw new Error('Diplom turnir tugagach tayyor bo\'ladi');
  const u = t.odamlar[uid], s = t.tur === 'shaxmat' ? 'KQRBNPNBRQK' : 'wWwWwWwWwWw';
  chiz(el, h`<div class="ichi"><p class="qator bosma-yoq"><button class="t asosiy" id="b">Chop etish yoki PDF saqlash</button><a class="t" href="#/turnir/${tid}">Turnirga qaytish</a></p></div>
    <article class="diplom o${Math.min(q.orin, 4)}"><div class="hoshiya">
      <div class="qator-f" aria-hidden="true">${[...s].map((x) => h`<img alt="" src="${rasm(t.tur, x, 'rishton')}">`)}</div>
      <h1>${q.orin <= 3 ? `${q.orin}-o'rin diplomi` : 'Faol ishtirok uchun'}</h1>
      <p>${t.nomi}. ${OYIN[t.tur]}</p>
      <p class="egasi">${u.ism}</p><p>${kimdan(u)}</p>
      <p>${t.soni} o'yinchi orasida ${och(q.ochko)} ochko bilan ${q.orin}-o'rin</p>
      <footer><span>${kunOy(t.tugadi)}</span><span class="imzo">Bosh hakam</span></footer></div></article>`);
  $('#b', el).onclick = () => print();
  ulan();
}
