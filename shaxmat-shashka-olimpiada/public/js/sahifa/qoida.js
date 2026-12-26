import { h, chiz } from '../yordam.js';
import { ulan } from '../app.js';
export default function (el) {
  chiz(el, h`<div class="ichi matn"><h1>Qoidalar</h1>
    <h2>Olimpiada tartibi</h2>
    <ol><li>Ro'yxatdan o'ting va sinfingizga mos turnirga yoziling.</li><li>Turnir boshlanishidan oldin saytga kirib, sahifani ochiq qoldiring. O'yin boshlanganda taxta o'zi ochiladi.</li><li>Birinchi yurishni belgilangan vaqtda qiling, aks holda yutqazgan hisoblanasiz.</li><li>Internet uzilsa, sahifani qayta oching: o'yin joyida turadi, lekin soatingiz yuraveradi.</li></ol>
    <h2>Shaxmat</h2>
    <p>Xalqaro (FIDE) qoidalari. Rokirovka uchun shohni ikki katak suring. O'yin quyidagi hollarda o'zi durang bo'ladi: pat, pozitsiya uch marta takrorlansa, 50 yurish davomida urish va piyoda yurishi bo'lmasa, mot qilishga figura yetmasa. Vaqtingiz tugasa yutqazasiz, raqibda faqat shoh qolgan bo'lsa durang.</p>
    <h2>Shashka</h2>
    <p>Rus shashkasi, 64 katak.</p>
    <ul><li>Oddiy dona oldinga yuradi, oldinga ham, orqaga ham uradi.</li><li>Urish majburiy. Bir necha yo'l bo'lsa, istaganingizni tanlaysiz, lekin tanlangan yo'l oxirigacha uriladi.</li><li>Damka diagonal bo'ylab istalgan masofaga yuradi. Urishni davom ettira oladigan katakka to'xtashi shart.</li><li>Dona urish paytida oxirgi qatorga yetsa, darhol damka bo'lib urishda davom etadi.</li><li>Yuradigan donasi qolmagan yutqazadi.</li><li>Pozitsiya uch marta takrorlansa yoki 15 yurish davomida faqat damkalar yurib, urish bo'lmasa, durang. Taxtada uchta va undan kam damka qolsa, bu chegara 5 yurish.</li></ul>
    <h2>Halol o'yin</h2><p>Dastur yoki boshqa odam yordami taqiqlanadi. O'yin paytida boshqa oynaga o'tishlaringiz soni hakamga ko'rinadi. Bahsda hakam qarori yakuniy.</p></div>`);
  ulan();
}
