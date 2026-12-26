// Olimpiadaning yuragi: o'yinlar, soatlar, turnirlar. Hamma qaror shu yerda (serverda) qabul qilinadi.
import crypto from 'node:crypto';
import { Partiya } from '../public/engine/partiya.js';
import * as J from './juftlash.js';

export const yangiId = () => crypto.randomBytes(6).toString('hex');
export class Xato extends Error { constructor(m, kod = 400) { super(m); this.kod = kod; } }
const talab = (shart, m, kod) => { if (!shart) throw new Xato(m, kod); };

export class Olimpiada {
  /** @param xabar (kanal, hodisa, malumot) => void */
  constructor(ombor, xabar, hozir = Date.now) {
    this.o = ombor; this.xabar = xabar; this.hozir = hozir;
    this.faol = new Map();   // o'yin id -> Partiya
    this.band = new Map();   // foydalanuvchi id -> faol o'yin id
    this.navbat = {};        // tezkor o'yin navbati
    for (const g of ombor.oyinlar.values()) if (!g.natija) {
      this.faol.set(g.id, new Partiya(g.tur, g.yurishlar));
      this.band.set(g.oq, g.id); this.band.set(g.qora, g.id);
      g.belgi = this.hozir(); // server o'chib turgan vaqt o'yinchilar hisobidan ketmaydi
    }
    // Server juftlik yozilib, o'yin saqlanmasdan o'chgan bo'lsa ham turnir davom etsin
    for (const t of ombor.turnirlar.values()) if (t.holat === 'ketmoqda') {
      const tur = t.turlar.at(-1);
      tur.juftlar.forEach((j, jn) => {
        if (j.n || !j.b) return;
        const g = ombor.oyinlar.get(j.oyinlar.at(-1));
        if (!g) { j.oyinlar = []; this.#oyinOch(t, j, jn); } else if (g.natija) this.#juftNatija(t, j, g);
      });
      this.#turTugadimi(t);
    }
  }

  // ---------- O'yin ----------
  oyinYarat({ tur, oq, qora, vaqt, turnir = null, tn = null, jn = null }) {
    const g = {
      id: yangiId(), tur, oq, qora, vaqt, turnir, tn, jn,
      yurishlar: [], soat: [vaqt.asos * 1000, vaqt.asos * 1000], sarf: [],
      belgi: this.hozir(), boshlandi: this.hozir(), natija: null, durang: null, chiqish: [0, 0],
    };
    this.faol.set(g.id, new Partiya(tur));
    this.band.set(oq, g.id); this.band.set(qora, g.id);
    this.o.saqla('oyinlar', g.id, g);
    for (const u of [oq, qora]) {
      this.#navbatdanOl(u);
      this.xabar('u:' + u, 'oyin', { id: g.id, turnir });
    }
    this.xabar('bosh', 'yangila');
    return g;
  }

  tomon(g, uid) { return g.oq === uid ? 0 : g.qora === uid ? 1 : -1; }

  /** Navbatdagi o'yinchining qolgan vaqti. Ikkala tomon birinchi yurishini qilguncha soat yurmaydi. */
  qolgan(g) {
    const s = g.soat.slice();
    if (!g.natija && g.yurishlar.length >= 2) {
      const i = g.yurishlar.length % 2;
      s[i] = Math.max(0, s[i] - (this.hozir() - g.belgi));
    }
    return s;
  }

  #faol(id, uid) {
    const g = this.o.oyinlar.get(id);
    talab(g, 'Bunday o\'yin topilmadi', 404);
    const t = this.tomon(g, uid);
    talab(t >= 0, 'Siz bu o\'yinda qatnashmaysiz', 403);
    talab(!g.natija, 'O\'yin tugagan');
    return [g, t];
  }

  yur(id, uid, yurish, nechanchi) {
    const [g, t] = this.#faol(id, uid);
    const p = this.faol.get(id);
    talab(g.yurishlar.length % 2 === t, 'Hozir raqibning navbati');
    talab(nechanchi === undefined || nechanchi === g.yurishlar.length, 'Taxta yangilangan, qayta urinib ko\'ring');
    if (this.#vaqtTekshir(g)) throw new Xato('Vaqtingiz tugadi');
    const qolgan = this.qolgan(g);
    talab(typeof yurish === 'string' && p.yur(yurish), 'Bunday yurish mumkin emas');
    const sarf = this.hozir() - g.belgi;
    g.soat = qolgan;
    if (g.yurishlar.length >= 2) g.soat[t] += g.vaqt.qosh * 1000;
    g.yurishlar.push(yurish);
    g.sarf.push(sarf);
    g.belgi = this.hozir();
    if (g.durang === 1 - t) g.durang = null; // yurish - taklifni rad etish
    if (p.natija) this.#tugat(g, p.natija.g, p.natija.sabab);
    else this.#korsat(g);
    return g;
  }

  taslim(id, uid) {
    const [g, t] = this.#faol(id, uid);
    this.#tugat(g, t ? 'w' : 'b', 'taslim');
  }

  durang(id, uid, rad) {
    const [g, t] = this.#faol(id, uid);
    if (rad) { if (g.durang === 1 - t) g.durang = null; }
    else if (g.durang === 1 - t) return this.#tugat(g, null, 'kelishuv');
    else {
      talab(g.yurishlar.length >= 20, 'Durangni 10-yurishdan keyin taklif qilish mumkin');
      talab(g.yurishlar.length - (g.durangVaqti?.[t] ?? -99) >= 10, 'Durangni har 5 yurishda bir marta taklif qilish mumkin');
      g.durang = t;
      (g.durangVaqti ??= [-99, -99])[t] = g.yurishlar.length;
    }
    this.#korsat(g);
  }

  /** O'yinchi sahifadan boshqa oynaga o'tdi: hakam uchun sanab boriladi */
  chiqdi(id, uid) {
    const [g, t] = this.#faol(id, uid);
    if (g.yurishlar.length >= 2) { g.chiqish[t]++; this.o.saqla('oyinlar', g.id); }
  }

  #vaqtTekshir(g) {
    const n = g.yurishlar.length, t = n % 2, g1 = t ? 'w' : 'b';
    if (n < 2) {
      if (this.hozir() - g.belgi < g.vaqt.kutish * 1000) return false;
      this.#tugat(g, g1, 'kelmadi');
      return true;
    }
    if (this.qolgan(g)[t] > 0) return false;
    const p = this.faol.get(g.id);
    if (p.q.yutaOladi(p.holat, g1)) this.#tugat(g, g1, 'vaqt');
    else this.#tugat(g, null, 'vaqt-durang');
    return true;
  }

  #korsat(g) {
    this.o.saqla('oyinlar', g.id);
    this.xabar('g:' + g.id, 'holat');
  }

  #tugat(g, yutgan, sabab) {
    if (g.natija) return;
    g.soat = this.qolgan(g);
    g.natija = { g: yutgan, sabab };
    g.tugadi = this.hozir();
    g.durang = null;
    this.faol.delete(g.id);
    for (const u of [g.oq, g.qora]) if (this.band.get(u) === g.id) this.band.delete(u);
    if (g.turnir && g.yurishlar.length >= 2) this.#reyting(g);
    this.#korsat(g);
    this.xabar('bosh', 'yangila');
    if (g.turnir) {
      const t = this.o.turnirlar.get(g.turnir);
      const j = t?.turlar[g.tn]?.juftlar[g.jn];
      if (j) {
        if (sabab === 'kelmadi') this.#kelmadi(t, yutgan === 'w' ? g.qora : g.oq);
        this.#juftNatija(t, j, g);
        this.#turTugadimi(t);
        this.#turnirSaqla(t);
      }
    }
  }

  #reyting(g, ishora = 1) {
    const x = [this.o.odamlar.get(g.oq), this.o.odamlar.get(g.qora)];
    if (!x[0] || !x[1]) return;
    if (ishora > 0) {
      const r = x.map((u) => u.reyting[g.tur]);
      const s = g.natija.g === 'w' ? 1 : g.natija.g === 'b' ? 0 : 0.5;
      const kut = 1 / (1 + 10 ** ((r[1] - r[0]) / 400));
      const k = x.map((u) => (u.soni[g.tur] < 30 ? 40 : 20));
      g.dr = [Math.round(k[0] * (s - kut)), Math.round(k[1] * (kut - s))];
    }
    x.forEach((u, i) => {
      u.reyting[g.tur] += ishora * g.dr[i];
      u.soni[g.tur] += ishora;
      this.o.saqla('odamlar', u.id);
    });
    if (ishora < 0) delete g.dr;
  }

  // ---------- Tezkor o'yin ----------
  tezkor(uid, tur) {
    talab(!this.band.has(uid), 'Avval boshlangan o\'yiningizni tugating');
    talab(!this.#turnirda(uid), 'Siz hozir turnirdasiz: tezkor o\'yin turnirdan keyin');
    this.#navbatdanOl(uid);
    const raqib = this.navbat[tur];
    if (!raqib) { this.navbat[tur] = uid; return null; }
    delete this.navbat[tur];
    const [oq, qora] = Math.random() < 0.5 ? [uid, raqib] : [raqib, uid];
    return this.oyinYarat({ tur, oq, qora, vaqt: { asos: 300, qosh: 3, kutish: 45 } });
  }
  #navbatdanOl(uid) { for (const k in this.navbat) if (this.navbat[k] === uid) delete this.navbat[k]; }
  tezkorBekor(uid) { this.#navbatdanOl(uid); }

  #turnirda(uid, bundan) {
    for (const t of this.o.turnirlar.values())
      if (t.holat === 'ketmoqda' && t.id !== bundan && t.odamlar.some((q) => q.id === uid && q.faol && !q.yutqazdi)) return t;
    return null;
  }

  // ---------- Turnir ----------
  turnir(id) {
    const t = this.o.turnirlar.get(id);
    talab(t, 'Bunday turnir topilmadi', 404);
    return t;
  }
  #turnirSaqla(t) {
    this.o.saqla('turnirlar', t.id, t);
    this.xabar('t:' + t.id, 'yangila');
    this.xabar('bosh', 'yangila');
  }

  turnirYarat(x) {
    const son = (q, a, b, n) => { const s = Number(q); talab(Number.isFinite(s) && s >= a && s <= b, `${n}: ${a} dan ${b} gacha bo'lsin`); return Math.round(s); };
    const nomi = String(x.nomi ?? '').trim();
    talab(nomi.length >= 3 && nomi.length <= 80, 'Turnir nomi 3-80 belgi bo\'lsin');
    talab(['shaxmat', 'shashka'].includes(x.tur), 'O\'yin turini tanlang');
    talab(['shveytsariya', 'aylanma', 'nokaut'].includes(x.tizim), 'Turnir tizimini tanlang');
    const sinf = [son(x.sinfDan ?? 1, 1, 11, 'Sinf'), son(x.sinfGacha ?? 11, 1, 11, 'Sinf')];
    talab(sinf[0] <= sinf[1], 'Sinf oralig\'i noto\'g\'ri');
    const bosh = x.boshlanish ? Number(x.boshlanish) : null;
    talab(bosh === null || (Number.isFinite(bosh) && bosh > this.hozir() - 60000), 'Boshlanish vaqti o\'tib ketgan');
    const t = {
      id: yangiId(), nomi, tur: x.tur, tizim: x.tizim, sinf,
      turSoni: son(x.turSoni ?? 7, 1, 15, 'Turlar soni'),
      vaqt: { asos: son(x.daqiqa ?? 10, 1, 90, 'Daqiqa') * 60, qosh: son(x.qosh ?? 5, 0, 60, 'Qo\'shimcha soniya'), kutish: son(x.kutish ?? 90, 15, 900, 'Kutish') },
      tanaffus: son(x.tanaffus ?? 60, 5, 1800, 'Tanaffus'),
      boshlanish: bosh, holat: 'royxat', odamlar: [], turlar: [], keyingi: null, pauza: false,
      yaratildi: this.hozir(),
    };
    this.#turnirSaqla(t);
    return t;
  }

  qoshil(id, u) {
    const t = this.turnir(id);
    talab(t.holat === 'royxat', 'Ro\'yxatdan o\'tish yopilgan');
    talab(u.rol === 'oyinchi', 'Hakam turnirda o\'ynay olmaydi');
    talab(u.sinf >= t.sinf[0] && u.sinf <= t.sinf[1], `Bu turnir ${t.sinf[0]}-${t.sinf[1]}-sinflar uchun`);
    if (!t.odamlar.some((q) => q.id === u.id)) t.odamlar.push({ id: u.id, faol: true, kelmadi: 0 });
    this.#turnirSaqla(t);
  }

  /** O'yinchi o'zi chiqadi yoki hakam chetlatadi */
  chiq(id, uid) {
    const t = this.turnir(id), q = t.odamlar.find((x) => x.id === uid);
    talab(q, 'Bu o\'yinchi turnirda yo\'q');
    if (t.holat === 'royxat') t.odamlar = t.odamlar.filter((x) => x !== q);
    else if (t.holat === 'ketmoqda') {
      q.faol = false;
      const g = this.o.oyinlar.get(this.band.get(uid));
      if (g?.turnir === id) this.#tugat(g, g.oq === uid ? 'b' : 'w', 'taslim');
    } else throw new Xato('Turnir tugagan');
    this.#turnirSaqla(t);
  }

  #kelmadi(t, uid) {
    const q = t.odamlar.find((x) => x.id === uid);
    if (q && ++q.kelmadi >= 2) q.faol = false; // ikki marta kelmagan o'yinchi turnirdan chiqariladi
  }

  /** Boshqa turnirda hali o'ynayotgan qatnashchilar soni */
  bandlar(t) { return t.odamlar.filter((q) => this.#turnirda(q.id, t.id)).length; }

  boshla(id) {
    const t = this.turnir(id);
    talab(t.holat === 'royxat', 'Turnir allaqachon boshlangan');
    t.odamlar = t.odamlar.filter((q) => this.o.odamlar.has(q.id));
    const n = t.odamlar.length;
    talab(n >= 2, 'Kamida 2 o\'yinchi kerak');
    talab(t.tizim !== 'aylanma' || n <= 24, 'Aylanma tizimda ko\'pi bilan 24 o\'yinchi: shveytsariya tizimini tanlang');
    const band = this.bandlar(t);
    talab(!band, `${band} o'yinchi boshqa turnirda hali o'ynayapti. U tugagach boshlang`);
    // Tezkor o'yinlar natijasiz to'xtatiladi
    for (const q of t.odamlar) {
      this.#navbatdanOl(q.id);
      const g = this.o.oyinlar.get(this.band.get(q.id));
      if (g) this.#tugat(g, null, 'bekor');
    }
    const r = (q) => this.o.odamlar.get(q.id).reyting[t.tur];
    t.odamlar.sort((a, b) => r(b) - r(a));
    for (const q of t.odamlar) q.reyting = r(q);
    const toliq = n % 2 ? n : n - 1;
    if (t.tizim === 'aylanma') { t.reja = J.aylanma(t.odamlar.map((q) => q.id)); t.turSoni = toliq; }
    else if (t.tizim === 'nokaut') t.turSoni = Math.ceil(Math.log2(n));
    else t.turSoni = Math.min(t.turSoni, toliq);
    t.holat = 'ketmoqda'; t.boshlandi = this.hozir();
    this.keyingiTur(id);
  }

  keyingiTur(id) {
    const t = this.turnir(id);
    talab(t.holat === 'ketmoqda', 'Turnir hozir ketmayapti');
    talab(!t.turlar.length || t.turlar.at(-1).juftlar.every((j) => j.n), 'Joriy tur hali tugamagan');
    t.keyingi = null;
    const faol = t.odamlar.filter((q) => q.faol);
    if (t.turlar.length >= t.turSoni || faol.length < 2) return this.#yakunla(t);
    let j;
    if (t.tizim === 'aylanma') j = t.reja[t.turlar.length];
    else if (t.tizim === 'nokaut') j = t.turlar.length ? J.nokautKeyingi(t.turlar) : J.nokautBoshi(t.odamlar.map((q) => q.id));
    else j = J.shveytsariya(t.turlar, t.odamlar.map((q) => q.id), faol);
    if (!j) return this.#yakunla(t);
    if (t.tizim === 'nokaut') { // yutqazganlar bo'shaydi va boshqa turnirda o'ynay oladi
      const qolgan = new Set(j.flatMap((x) => [x.a, x.b]));
      for (const q of t.odamlar) q.yutqazdi = !qolgan.has(q.id);
    }
    t.turlar.push({ juftlar: j, boshlandi: this.hozir() });
    const bor = new Set(faol.map((q) => q.id));
    j.forEach((x, jn) => {
      if (x.n || !x.b) return;
      const a = bor.has(x.a), b = bor.has(x.b);
      if (a && b) this.#oyinOch(t, x, jn);
      else x.n = [a ? 1 : 0, b ? 1 : 0]; // chiqib ketgan raqib: texnik natija
    });
    this.#turTugadimi(t);
    this.#turnirSaqla(t);
  }

  #oyinOch(t, j, jn, vaqt = t.vaqt) {
    const g = this.oyinYarat({ tur: t.tur, oq: j.a, qora: j.b, vaqt, turnir: t.id, tn: t.turlar.length - 1, jn });
    j.oyinlar.push(g.id);
  }

  #juftNatija(t, j, g) {
    const y = g.natija.g;
    if (t.tizim === 'nokaut' && !y) {
      const chiqqan = [j.a, j.b].filter((id) => !t.odamlar.find((q) => q.id === id)?.faol);
      if (chiqqan.length === 1) { j.n = chiqqan[0] === j.a ? [0, 1] : [1, 0]; return; }
      if (j.oyinlar.length < 3) { // durang: ranglar almashib, yarim vaqt bilan qayta o'yin
        [j.a, j.b] = [j.b, j.a];
        this.#oyinOch(t, j, g.jn, { ...t.vaqt, asos: Math.max(60, Math.round(t.vaqt.asos / 2)) });
        return;
      }
      j.n = [0, 1]; // uchinchi durangda qora o'ynagan o'tadi
      return;
    }
    j.n = y === 'w' ? [1, 0] : y === 'b' ? [0, 1] : [0.5, 0.5];
  }

  #turTugadimi(t) {
    if (t.holat !== 'ketmoqda' || t.keyingi) return;
    if (!t.turlar.at(-1)?.juftlar.every((j) => j.n)) return;
    if (t.turlar.length >= t.turSoni || t.odamlar.filter((q) => q.faol).length < 2) this.#yakunla(t);
    else t.keyingi = this.hozir() + t.tanaffus * 1000;
  }

  #yakunla(t) {
    t.holat = 'tugadi'; t.tugadi = this.hozir(); t.keyingi = null;
    this.#turnirSaqla(t);
  }

  yakunla(id) {
    const t = this.turnir(id);
    talab(t.holat === 'ketmoqda', 'Turnir ketmayapti');
    // Avval turnirni yopamiz, so'ng o'yinlarni: aks holda keyingi tur ochilib ketadi
    const tur = t.turlar.at(-1);
    this.#yakunla(t);
    for (const j of tur.juftlar) if (!j.n) {
      const g = this.o.oyinlar.get(j.oyinlar.at(-1));
      j.n = [0, 0];
      if (g && !g.natija) { g.turnir = null; this.#tugat(g, null, 'bekor'); g.turnir = t.id; this.o.saqla('oyinlar', g.id); }
    }
    this.#turnirSaqla(t);
  }

  pauza(id) {
    const t = this.turnir(id);
    talab(t.holat === 'ketmoqda', 'Turnir ketmayapti');
    t.pauza = !t.pauza;
    if (!t.pauza && t.keyingi) t.keyingi = Math.max(t.keyingi, this.hozir() + 10000);
    this.#turnirSaqla(t);
  }

  turnirOchir(id) {
    const t = this.turnir(id);
    talab(t.holat !== 'ketmoqda', 'Ketayotgan turnirni avval yakunlang');
    this.o.ochir('turnirlar', id);
    this.xabar('bosh', 'yangila');
  }

  /** Hakam qarori: natija 'w' | 'b' | null (durang) */
  hakam(oyinId, natija) {
    const g = this.o.oyinlar.get(oyinId);
    talab(g, 'Bunday o\'yin topilmadi', 404);
    talab(['w', 'b', null].includes(natija), 'Natija noto\'g\'ri');
    if (!g.natija) return this.#tugat(g, natija, 'hakam');
    const t = this.o.turnirlar.get(g.turnir), j = t?.turlar[g.tn]?.juftlar[g.jn];
    talab(j, 'Bu o\'yin natijasini o\'zgartirib bo\'lmaydi');
    talab(g.tn === t.turlar.length - 1 && j.oyinlar.at(-1) === g.id, 'Keyingi o\'yin boshlangan: natijani endi o\'zgartirib bo\'lmaydi');
    talab(natija || t.tizim !== 'nokaut', 'Nokautda g\'olib aniq bo\'lishi kerak');
    if (g.dr) this.#reyting(g, -1);
    g.natija = { g: natija, sabab: 'hakam' };
    if (g.yurishlar.length >= 2) this.#reyting(g);
    this.#juftNatija(t, j, g);
    this.#korsat(g);
    this.#turnirSaqla(t);
  }

  jadval(t) {
    return J.jadval(t.tizim, t.turlar, t.odamlar.map((q) => ({ id: q.id, reyting: q.reyting ?? this.o.odamlar.get(q.id)?.reyting[t.tur] ?? 0 })));
  }

  /** Sekundiga bir necha marta chaqiriladi: bayroq tushishi, tanaffus tugashi, turnir boshlanishi */
  tik() {
    const h = this.hozir();
    for (const id of [...this.faol.keys()]) { const g = this.o.oyinlar.get(id); if (!g.natija) this.#vaqtTekshir(g); }
    for (const t of this.o.turnirlar.values()) {
      try {
        if (t.holat === 'ketmoqda' && t.keyingi && !t.pauza && h >= t.keyingi) this.keyingiTur(t.id);
        else if (t.holat === 'royxat' && t.boshlanish && h >= t.boshlanish && t.odamlar.length >= 2 && !this.bandlar(t)) this.boshla(t.id);
      } catch (e) {
        if (!(e instanceof Xato)) throw e;
        if (t.holat === 'royxat') { t.boshlanish = null; this.#turnirSaqla(t); } // hakam qo'lda boshlaydi
      }
    }
  }
}
