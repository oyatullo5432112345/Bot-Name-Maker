import { h, chiz, $, $$ } from '../yordam.js';
import { ulan } from '../app.js';
import { Taxta, ovoz } from '../taxta.js';
import { TAXTALAR, TOPLAMLAR, rasm, korinish, ozgartir } from '../figuralar.js';
import { Partiya } from '../../engine/partiya.js';

const SH = 'e2e4 e7e5 g1f3 b8c6 f1b5 a7a6 b5c6 d7c6 e1g1 c8g4'.split(' ');
export default function (el) {
  const tanla = (nom, k, x, ich) => h`<label class="skin"><input type="radio" name="${nom}" value="${k}" ${korinish[nom] === k ? h`checked` : ''}>${ich}<span>${x.nom}</span></label>`;
  chiz(el, h`<div class="ichi"><h1>Ko'rinish</h1><p class="izoh">Tanlovingiz shu qurilmada saqlanadi va faqat sizga ko'rinadi.</p>
    <div class="ikki korinish"><form id="f">
      <fieldset><legend>Taxta</legend><div class="skinlar">${Object.entries(TAXTALAR).map(([k, x]) => tanla('taxta', k, x, h`<i class="namuna" style="--och:${x.och};--toq:${x.toq}"></i>`))}</div></fieldset>
      <fieldset><legend>Shaxmat figuralari</legend><div class="skinlar">${Object.entries(TOPLAMLAR).map(([k, x]) => tanla('shaxmat', k, x, h`<i class="figura"><img alt="" src="${rasm('shaxmat', 'K', k)}"><img alt="" src="${rasm('shaxmat', 'n', k)}"></i>`))}</div></fieldset>
      <fieldset><legend>Shashka donalari</legend><div class="skinlar">${Object.entries(TOPLAMLAR).map(([k, x]) => tanla('shashka', k, x, h`<i class="figura"><img alt="" src="${rasm('shashka', 'w', k)}"><img alt="" src="${rasm('shashka', 'B', k)}"></i>`))}</div></fieldset>
      <fieldset><legend>Sayt</legend><div class="qator">
        <label class="belgila"><input type="checkbox" name="tun" ${korinish.mavzu === 'tun' ? h`checked` : ''}> Tungi rejim</label>
        <label class="belgila"><input type="checkbox" name="ovoz" ${korinish.ovoz ? h`checked` : ''}> Yurish ovozi</label>
        <label class="belgila"><input type="checkbox" name="koordinata" ${korinish.koordinata ? h`checked` : ''}> Katak harf va raqamlari</label></div></fieldset>
    </form><div class="namunalar"><div id="n1"></div><div id="n2"></div></div></div></div>`);
  const t1 = new Taxta($('#n1', el)), t2 = new Taxta($('#n2', el));
  for (const t of [t1, t2]) { t.el.tabIndex = -1; t.el.removeAttribute('role'); t.el.setAttribute('aria-hidden', 'true'); }
  t1.kor(new Partiya('shaxmat', SH));
  const p = new Partiya('shashka');
  // Damka ham ko'rinsin
  p.holat.b[1] = 'W'; p.holat.b[62] = 'B'; p.holat.b[33] = 'w'; p.holat.b[42] = '';
  t2.kor(p);
  $('#f', el).onchange = (e) => {
    const { name, value, checked } = e.target;
    ozgartir(name === 'tun' ? { mavzu: checked ? 'tun' : 'kun' } : e.target.type === 'checkbox' ? { [name]: checked } : { [name]: value });
    t1.bezat(); t2.bezat();
    if (name === 'ovoz') ovoz('yur');
  };
  ulan();
}
