// Ikkala o'yin uchun umumiy partiya: yurishlar tarixi, takrorlanish va natija.
import * as shaxmat from './shaxmat.js';
import * as shashka from './shashka.js';
export const QOIDA = { shaxmat, shashka };

export class Partiya {
  constructor(tur, yurishlar = []) {
    this.q = QOIDA[tur];
    this.tur = tur;
    this.holat = this.q.boshlangich();
    this.tarix = [];   // qisqa matn: e2e4, c3e5g7
    this.yozuv = [];   // odam o'qiydigan yozuv
    this.holatlar = [this.holat];
    this.soni = new Map([[this.q.kalit(this.holat), 1]]);
    this.natija = null;
    this._y = null;
    for (const y of yurishlar) if (!this.yur(y)) throw new Error(`Noto'g'ri yurish: ${y}`);
  }
  get navbat() { return this.holat.t; }
  yurishlar() { return this.natija ? [] : (this._y ??= this.q.yurishlar(this.holat)); }
  top(matn) { return this.yurishlar().find((m) => this.q.matn(m) === matn); }
  /** Yurish qonuniy bo'lsa bajaradi va true qaytaradi */
  yur(matn) {
    const m = this.top(matn);
    if (!m) return false;
    this.yozuv.push(this.q.yozuv(this.holat, m));
    this.holat = this.q.qoy(this.holat, m);
    this._y = null;
    this.tarix.push(matn);
    this.holatlar.push(this.holat);
    const k = this.q.kalit(this.holat), n = (this.soni.get(k) || 0) + 1;
    this.soni.set(k, n);
    this.natija = this.q.yakun(this.holat, n);
    return true;
  }
}
