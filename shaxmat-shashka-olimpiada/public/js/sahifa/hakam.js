import { h, chiz, $, api, amal, sora, xabarBer, OYIN, TIZIM, kimdan } from '../yordam.js';
import { holat, ulan } from '../app.js';

export default async function (el) {
  if (holat.men?.rol !== 'hakam') { location.hash = '#/kirish'; return; }
  const odamlar = await api('odamlar');
  const son = (nom, yozuv, q, a, b, izoh) => h`<label>${yozuv}<input type="number" name="${nom}" value="${q}" min="${a}" max="${b}" required>${izoh ? h`<small>${izoh}</small>` : ''}</label>`;
  const sinf = (nom, yozuv, q) => h`<label>${yozuv}<select name="${nom}">${Array.from({ length: 11 }, (_, i) => h`<option value="${i + 1}" ${q === i + 1 ? h`selected` : ''}>${i + 1}-sinf</option>`)}</select></label>`;
  chiz(el, h`<div class="ichi"><h1>Hakam xonasi</h1><div class="ikki"><section><h2>Yangi turnir</h2>
    <form id="f" class="panjara">
      <label class="toliq">Turnir nomi<input name="nomi" required minlength="3" maxlength="80" placeholder="Bahorgi olimpiada, 5-7-sinflar"></label>
      <label>O'yin<select name="tur">${Object.entries(OYIN).map(([k, n]) => h`<option value="${k}">${n}</option>`)}<option value="ikki">Shaxmat va shashka (2 ta turnir)</option></select></label>
      <label>Tizim<select name="tizim">${Object.entries(TIZIM).map(([k, n]) => h`<option value="${k}">${n}</option>`)}</select><small>Ko'p o'yinchiga shveytsariya, 24 tagacha aylanma</small></label>
      ${sinf('sinfDan', 'Sinf, dan', 1)}${sinf('sinfGacha', 'Sinf, gacha', 11)}
      ${son('daqiqa', 'Har o\'yinchiga, daqiqa', 10, 1, 90)}${son('qosh', 'Har yurishga qo\'shimcha soniya', 5, 0, 60)}
      ${son('turSoni', 'Turlar soni', 7, 1, 15, 'Faqat shveytsariya tizimida')}${son('tanaffus', 'Turlar orasidagi tanaffus, soniya', 60, 5, 1800)}
      ${son('kutish', 'Birinchi yurishni kutish, soniya', 90, 15, 900)}
      <label>Boshlanish vaqti<input type="datetime-local" name="boshlanish"><small>Bo'sh qolsa, o'zingiz boshlaysiz</small></label>
      <button class="t asosiy katta toliq">Turnirni yaratish</button></form></section>
    <aside><h2>O'yinchilar: ${odamlar.length}</h2><label>Ism, login yoki maktab bo'yicha qidirish<input type="search" id="q"></label><ul class="odamlar" id="o"></ul></aside></div></div>`);
  const royxat = () => {
    const q = $('#q', el).value.trim().toLowerCase();
    const r = odamlar.filter((u) => `${u.ism} ${u.login} ${u.maktab}`.toLowerCase().includes(q));
    chiz($('#o', el), h`${r.slice(0, 30).map((u) => h`<li><span class="kim">${u.ism}<small>${kimdan(u)}. Login: ${u.login}</small></span><button class="t kichkina" data-p="${u.id}">Yangi parol</button></li>`)}${r.length > 30 ? h`<li class="izoh">Yana ${r.length - 30} ta. Qidiruvni aniqlashtiring.</li>` : ''}${!r.length ? h`<li class="izoh">O'yinchi topilmadi.</li>` : ''}`);
  };
  $('#q', el).oninput = royxat;
  royxat();
  $('#o', el).onclick = (e) => {
    const b = e.target.closest('[data-p]');
    if (!b) return;
    const u = odamlar.find((x) => x.id === b.dataset.p);
    amal(b, async () => {
      if (!await sora(`${u.ism} uchun yangi parol berilsinmi?`, 'Yangi parol berish', 'Eski parol ishlamay qoladi.')) return;
      const { parol } = await api(`odam/${u.id}/parol`, {});
      await sora(`Yangi parol: ${parol}`, 'Yozib oldim', `Login: ${u.login}. Bu parol boshqa ko'rsatilmaydi.`);
    });
  };
  $('#f', el).onsubmit = (e) => {
    e.preventDefault();
    const d = Object.fromEntries(new FormData(e.target));
    d.boshlanish = d.boshlanish ? new Date(d.boshlanish).getTime() : null;
    amal($('button', e.target), async () => {
      if (d.tur !== 'ikki') { const { id } = await api('turnir', d); location.hash = '#/turnir/' + id; return; }
      for (const tur of ['shaxmat', 'shashka']) await api('turnir', { ...d, tur, nomi: `${d.nomi} (${OYIN[tur].toLowerCase()})`.slice(0, 80) });
      xabarBer('Ikkala turnir yaratildi. Birinchisi tugagach ikkinchisi boshlanadi');
      location.hash = '#/';
    });
  };
  ulan();
}
