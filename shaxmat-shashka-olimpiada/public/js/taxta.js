// Taxta: chizish, sichqoncha/barmoq/klaviatura bilan yurish, harakat animatsiyasi.
import { rasm, korinish, TAXTALAR } from './figuralar.js';
import { nom, raqam } from '../engine/shaxmat.js';

const NOMI = { p: 'piyoda', n: 'ot', b: 'fil', r: 'ruh', q: 'farzin', k: 'shoh' };
const sokin = matchMedia('(prefers-reduced-motion: reduce)');

export class Taxta {
  /** @param sozlama { yur: (matn) => void, kichik: bool, taxta, toplam } */
  constructor(el, sozlama = {}) {
    this.el = el; this.s = sozlama;
    this.aylangan = false;
    this.kim = null;       // qaysi tomon yura oladi: 'w' | 'b' | 'ikki' | null
    this.yol = [];
    this.kursor = 52;
    el.classList.add('taxta');
    el.classList.toggle('kichik', !!sozlama.kichik);
    el.innerHTML = '<div class="kataklar"></div><div class="donalar"></div>';
    [this.kataklar, this.donalar] = el.children;
    this.k = Array.from({ length: 64 }, () => this.kataklar.appendChild(document.createElement('i')));
    this.bezat();
    if (!sozlama.kichik) this.#boshqaruv();
  }

  bezat() {
    const t = TAXTALAR[this.s.taxta ?? korinish.taxta] ?? TAXTALAR.rishton;
    this.el.style.setProperty('--och', t.och);
    this.el.style.setProperty('--toq', t.toq);
    this.#joyla();
    if (this.p) this.#chiz();
  }
  #joyla() {
    const koor = !this.s.kichik && korinish.koordinata;
    this.k.forEach((k, joy) => {
      const i = this.aylangan ? 63 - joy : joy;
      k.dataset.i = i;
      k.className = ((i >> 3) + i) & 1 ? 'toq' : 'och';
      k.dataset.r = koor && !(joy & 7) ? nom(i)[1] : '';
      k.dataset.f = koor && joy > 55 ? nom(i)[0] : '';
    });
  }
  ayla(b = !this.aylangan) { if (b !== this.aylangan) { this.aylangan = b; this.#joyla(); if (this.p) this.#chiz(); } }
  #kat(i) { return this.k[this.aylangan ? 63 - i : i]; }
  #joy(i) { const j = this.aylangan ? 63 - i : i; return [(j & 7) * 100, (j >> 3) * 100]; }

  /** partiyaning n-holatini ko'rsatadi (n berilmasa - oxirgisi) */
  kor(p, n = p.holatlar.length - 1) {
    const oldingi = this.p === p ? this.n : undefined;
    this.p = p; this.n = n;
    const ozi = this.oziYurdi; this.oziYurdi = false;
    this.yol = [];
    this.tanlov?.remove();
    this.#chiz();
    if (oldingi === n - 1 && !ozi) this.#jonlantir(p.tarix[n - 1]);
  }
  #erkin() { return this.p && this.n === this.p.holatlar.length - 1 && !this.p.natija && (this.kim === 'ikki' || this.kim === this.p.navbat); }

  #chiz() {
    const { p, n } = this, h = p.holatlar[n], b = h.b;
    const toplam = this.s.toplam ?? korinish[p.tur];
    this.dona = {};
    // Urish zanjiri o'rtasida: dona oraliq katakda turadi
    const vaqtincha = this.yol.length > 1;
    const f = document.createDocumentFragment();
    b.forEach((x, i) => {
      if (!x) return;
      const im = document.createElement('img');
      im.src = rasm(p.tur, x, toplam); im.alt = ''; im.draggable = false;
      const [a, c] = this.#joy(vaqtincha && i === this.yol[0] ? this.yol.at(-1) : i);
      im.style.transform = `translate(${a}%, ${c}%)`;
      f.append(im);
      this.dona[i] = im;
    });
    this.donalar.replaceChildren(f);
    this.#belgila();
  }

  #belgila() {
    const { p, n } = this;
    for (const k of this.k) k.classList.remove('oxirgi', 'tanlangan', 'mumkin', 'ur', 'shoh', 'kerak', 'kursor');
    const o = n > 0 && p.tarix[n - 1];
    if (o) for (const s of o.match(/[a-h][1-8]/g)) this.#kat(raqam(s)).classList.add('oxirgi');
    const h = p.holatlar[n];
    if (p.tur === 'shaxmat' && p.q.shohda(h)) this.#kat(h.b.indexOf(h.t === 'w' ? 'K' : 'k')).classList.add('shoh');
    if (!this.#erkin()) return;
    const y = p.yurishlar();
    if (this.yol.length) {
      for (const i of this.yol) this.#kat(i).classList.add('tanlangan');
      for (const m of this.#mos()) {
        const i = m.y[this.yol.length];
        this.#kat(i).classList.add(h.b[i] ? 'ur' : 'mumkin');
      }
    } else if (p.tur === 'shashka' && y[0]?.u.length) for (const m of y) this.#kat(m.y[0]).classList.add('kerak');
    if (this.klaviatura) this.#kat(this.kursor).classList.add('kursor');
  }

  #mos() { return this.p.yurishlar().filter((m) => m.y.length > this.yol.length && this.yol.every((x, i) => m.y[i] === x)); }

  #jonlantir(matn) {
    if (!matn || sokin.matches || this.s.kichik) return;
    const y = matn.match(/[a-h][1-8]/g).map(raqam), el = this.dona[y.at(-1)];
    const kadr = y.map((i) => { const [a, c] = this.#joy(i); return { transform: `translate(${a}%, ${c}%)` }; });
    el?.animate(kadr, { duration: 170 * (y.length - 1), easing: 'ease-out' });
    if (this.p.tur === 'shaxmat' && 'Kk'.includes(this.p.holatlar[this.n].b[y[1]]) && Math.abs(y[1] - y[0]) === 2) {
      const [r1, r2] = y[1] > y[0] ? [y[1] + 1, y[1] - 1] : [y[1] - 2, y[1] + 1];
      const j = (i) => { const [a, c] = this.#joy(i); return { transform: `translate(${a}%, ${c}%)` }; };
      this.dona[r2]?.animate([j(r1), j(r2)], { duration: 170, easing: 'ease-out' });
    }
  }

  #ozniki(i) { return this.p.yurishlar().some((m) => m.y[0] === i); }

  #bos(i) {
    if (!this.#erkin()) return;
    if (this.yol.length) {
      if (this.#qadam(i)) return;
      if (this.yol.length > 1) { this.yol = []; this.#chiz(); if (!this.#ozniki(i)) return; }
      else if (i === this.yol[0]) { this.yol = []; this.#belgila(); return; }
    }
    this.yol = this.#ozniki(i) ? [i] : [];
    this.#belgila();
  }

  #qadam(i) {
    const mos = this.#mos(), l = this.yol.length;
    let v = mos.filter((m) => m.y[l] === i);
    if (!v.length) { // zanjirning oxirgi katagi bosilsa va yo'l bitta bo'lsa
      v = mos.filter((m) => m.y.at(-1) === i);
      if (v.length !== 1) return false;
      this.#tayyor(v[0]);
      return true;
    }
    this.yol.push(i);
    const t = v.filter((m) => m.y.length === this.yol.length);
    if (t.length > 1) this.#aylanish(t);
    else if (t.length) this.#tayyor(t[0]);
    else this.#chiz();
    return true;
  }
  #tayyor(m) { this.yol = []; this.oziYurdi = this.sudradi; this.s.yur?.(this.p.q.matn(m)); }

  #aylanish(v) {
    const d = document.createElement('div');
    d.className = 'tanlov'; d.setAttribute('role', 'dialog'); d.setAttribute('aria-label', 'Piyoda nimaga aylanadi');
    for (const m of v) {
      const b = document.createElement('button'), x = this.p.navbat === 'w' ? m.a.toUpperCase() : m.a;
      b.type = 'button'; b.setAttribute('aria-label', NOMI[m.a]);
      b.innerHTML = `<img alt="" src="${rasm('shaxmat', x, korinish.shaxmat)}">`;
      b.onclick = (e) => { e.stopPropagation(); d.remove(); this.#tayyor(m); };
      d.append(b);
    }
    d.onpointerdown = (e) => e.stopPropagation();
    d.onkeydown = (e) => { e.stopPropagation(); if (e.key === 'Escape') { d.remove(); this.yol = []; this.#chiz(); this.el.focus(); } };
    this.tanlov = d;
    this.el.append(d);
    d.firstChild.focus();
  }

  #boshqaruv() {
    const el = this.el;
    el.tabIndex = 0;
    el.setAttribute('role', 'application');
    el.setAttribute('aria-label', 'O\'yin taxtasi. Strelkalar bilan katakni tanlang, Enter bilan yuring');
    const katak = (e) => {
      const r = el.getBoundingClientRect();
      const x = Math.floor((e.clientX - r.left) / r.width * 8), y = Math.floor((e.clientY - r.top) / r.height * 8);
      if (x < 0 || y < 0 || x > 7 || y > 7) return -1;
      return this.aylangan ? 63 - (y * 8 + x) : y * 8 + x;
    };
    el.addEventListener('pointerdown', (e) => {
      if (e.button) return;
      if (this.tanlov?.isConnected) { this.tanlov.remove(); this.yol = []; this.#chiz(); return; }
      this.klaviatura = false; this.sudradi = false; el.classList.add('sichqon');
      const i = katak(e);
      if (i < 0) return;
      this.#bos(i);
      const bosh = this.yol[0], im = this.dona?.[bosh];
      if (this.yol.at(-1) !== i || !im) return;
      e.preventDefault(); el.focus({ preventScroll: true });
      const r = el.getBoundingClientRect(), q = r.width / 8, bx = e.clientX, by = e.clientY;
      let ketdi = false;
      const ota = (v) => {
        if (v.pointerId !== e.pointerId) return;
        if (!ketdi && Math.hypot(v.clientX - bx, v.clientY - by) < 5) return;
        ketdi = true; im.classList.add('kotarilgan');
        im.style.transform = `translate(${v.clientX - r.left - q / 2}px, ${v.clientY - r.top - q / 2}px)`;
      };
      const tashla = (v) => {
        if (v.pointerId !== e.pointerId) return;
        removeEventListener('pointermove', ota); removeEventListener('pointerup', tashla); removeEventListener('pointercancel', tashla);
        if (!ketdi) return;
        const t = v.type === 'pointerup' ? katak(v) : -1;
        this.sudradi = true;
        const zanjir = this.yol.length;
        if (t < 0 || t === this.yol.at(-1) || !this.#erkin() || !this.#qadam(t)) this.#chiz();
        else if (this.yol.length === zanjir + 1) this.#belgila();
        this.sudradi = false;
      };
      addEventListener('pointermove', ota); addEventListener('pointerup', tashla); addEventListener('pointercancel', tashla);
    });
    el.addEventListener('keydown', (e) => {
      el.classList.remove('sichqon');
      const d = { ArrowUp: -8, ArrowDown: 8, ArrowLeft: -1, ArrowRight: 1 }[e.key];
      if (d) {
        const j = this.aylangan ? 63 - this.kursor : this.kursor, f = (j & 7) + (Math.abs(d) === 1 ? d : 0);
        const y = j + d;
        if (f >= 0 && f < 8 && y >= 0 && y < 64) this.kursor = this.aylangan ? 63 - y : y;
        this.klaviatura = true;
        const x = this.p.holatlar[this.n].b[this.kursor];
        el.setAttribute('aria-label', nom(this.kursor) + (x ? ', ' + (this.p.tur === 'shaxmat' ? (x < 'a' ? 'oq ' : 'qora ') + NOMI[x.toLowerCase()] : (x.toLowerCase() === 'w' ? 'oq ' : 'qora ') + (x < 'a' ? 'damka' : 'dona')) : ', bo\'sh'));
        this.#belgila();
      } else if (e.key === 'Enter' || e.key === ' ') { this.klaviatura = true; this.#bos(this.kursor); }
      else if (e.key === 'Escape') { this.yol = []; this.#chiz(); }
      else return;
      e.preventDefault(); e.stopPropagation();
    });
  }
}

let ctx;
/** Qisqa yog'och tovushi */
export function ovoz(turi = 'yur') {
  if (!korinish.ovoz) return;
  try {
    ctx ??= new AudioContext();
    if (ctx.state === 'suspended') ctx.resume();
    const chal = (f, t, d, v) => {
      const o = ctx.createOscillator(), g = ctx.createGain();
      o.type = 'triangle'; o.frequency.setValueAtTime(f, t); o.frequency.exponentialRampToValueAtTime(f * 0.6, t + d);
      g.gain.setValueAtTime(v, t); g.gain.exponentialRampToValueAtTime(0.001, t + d);
      o.connect(g).connect(ctx.destination); o.start(t); o.stop(t + d);
    };
    const t = ctx.currentTime;
    if (turi === 'yur') chal(320, t, 0.07, 0.35);
    else if (turi === 'ur') { chal(240, t, 0.08, 0.4); chal(420, t + 0.04, 0.06, 0.25); }
    else [523, 659, 784].forEach((f, i) => chal(f, t + i * 0.12, 0.3, 0.22));
  } catch { /* ovozsiz brauzer */ }
}
