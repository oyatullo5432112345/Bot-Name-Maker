import { h, chiz, api, OYIN } from '../yordam.js';
import { holat, ulan } from '../app.js';

export default async function (el, tur = 'shaxmat') {
  if (!OYIN[tur]) tur = 'shaxmat';
  const r = await api('reyting?tur=' + tur);
  chiz(el, h`<div class="ichi"><h1>Reyting</h1><p class="izoh">Hamma 1200 dan boshlaydi. Reyting faqat turnir o'yinlaridan keyin o'zgaradi: kuchliroq raqibni yutsangiz, ko'proq qo'shiladi.</p>
    <div class="tablar">${Object.entries(OYIN).map(([k, n]) => h`<a href="#/reyting/${k}" ${k === tur ? h`aria-current="page"` : ''}>${n}</a>`)}</div>
    ${r.length ? h`<div class="keng"><table class="jadval"><thead><tr><th>O'rin</th><th>O'yinchi</th><th>Maktab</th><th>Sinf</th><th>O'yinlar</th><th>Reyting</th></tr></thead><tbody>
      ${r.map((u, i) => h`<tr class="${holat.men?.id === u.id ? 'ozim' : ''}"><td>${i + 1}</td><td>${u.ism}</td><td>${u.maktab}</td><td>${u.sinf}</td><td>${u.soni}</td><td class="ochko">${u.r}</td></tr>`)}</tbody></table></div>`
      : h`<p class="bosh-holat">Hali reytingli o'yin bo'lmagan. Birinchi turnirdan keyin ro'yxat to'ladi.</p>`}</div>`);
  ulan();
}
