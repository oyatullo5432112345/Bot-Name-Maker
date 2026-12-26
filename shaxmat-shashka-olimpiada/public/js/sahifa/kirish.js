import { h, chiz, $, api, amal } from '../yordam.js';
import { menYangila } from '../app.js';

export default function (el, tur) {
  const yangi = tur === 'yangi';
  chiz(el, h`<section class="forma"><h1>${yangi ? 'Ro\'yxatdan o\'tish' : 'Hisobga kirish'}</h1>
    <form id="f">
      ${yangi ? h`
        <label>Ism va familiya<input name="ism" required minlength="3" maxlength="60" autocomplete="name"><small>Jadval va diplomda shunday yoziladi</small></label>
        <label>Maktab<input name="maktab" required maxlength="60" placeholder="3-maktab"></label>
        <label>Sinf<select name="sinf" required><option value="">Tanlang</option>${Array.from({ length: 11 }, (_, i) => h`<option value="${i + 1}">${i + 1}-sinf</option>`)}</select></label>` : ''}
      <label>Login<input name="login" required autocapitalize="none" spellcheck="false" autocomplete="username" ${yangi ? h`pattern="[A-Za-z0-9_.]{3,20}" title="3-20 ta lotin harfi, raqam, nuqta yoki _"` : ''}></label>
      <label>Parol<input name="parol" type="password" required ${yangi ? h`minlength="6"` : ''} autocomplete="${yangi ? 'new-password' : 'current-password'}">${yangi ? h`<small>Kamida 6 belgi. Unutsangiz, hakam yangi parol beradi</small>` : ''}</label>
      <button class="t asosiy katta">${yangi ? 'Ro\'yxatdan o\'tish' : 'Kirish'}</button>
    </form>
    <p>${yangi ? h`Hisobingiz bormi? <a href="#/kirish">Kirish</a>` : h`Birinchi marta keldingizmi? <a href="#/kirish/yangi">Ro'yxatdan o'tish</a>`}</p></section>`);
  $('#f', el).onsubmit = (e) => {
    e.preventDefault();
    const d = Object.fromEntries(new FormData(e.target));
    amal($('button', e.target), async () => {
      const m = await api(yangi ? 'royxat' : 'kirish', d);
      await menYangila();
      let qayt = '';
      try { qayt = sessionStorage.getItem('qayt') || ''; sessionStorage.removeItem('qayt'); } catch { /* xotira yopiq */ }
      location.hash = m.rol === 'hakam' ? '#/hakam' : qayt || '#/';
    });
  };
}
