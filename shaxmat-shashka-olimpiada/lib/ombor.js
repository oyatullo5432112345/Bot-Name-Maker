// Oddiy va ishonchli saqlash: har yozuv alohida JSON fayl, faqat o'zgargani yoziladi.
import fs from 'node:fs';
import path from 'node:path';

export class Ombor {
  constructor(papka, turlar) {
    this.papka = papka;
    this.iflos = new Set();
    for (const t of turlar) {
      const d = path.join(papka, t);
      fs.mkdirSync(d, { recursive: true });
      this[t] = new Map();
      for (const f of fs.readdirSync(d)) {
        if (!f.endsWith('.json')) continue;
        try { this[t].set(f.slice(0, -5), JSON.parse(fs.readFileSync(path.join(d, f), 'utf8'))); }
        catch (e) { console.error(`Buzilgan fayl o'tkazib yuborildi: ${t}/${f}: ${e.message}`); }
      }
    }
    this.soat = setInterval(() => this.yoz(), 500);
  }
  saqla(tur, id, qiymat) {
    if (qiymat) this[tur].set(id, qiymat);
    this.iflos.add(`${tur}/${id}`);
  }
  ochir(tur, id) { this[tur].delete(id); this.iflos.add(`${tur}/${id}`); }
  yoz() {
    for (const k of this.iflos) {
      const [tur, id] = k.split('/'), f = path.join(this.papka, tur, id + '.json');
      try {
        const q = this[tur].get(id);
        if (q === undefined) fs.rmSync(f, { force: true });
        else { // avval vaqtinchalik faylga: o'chib qolsa ham eski nusxa butun qoladi
          fs.writeFileSync(f + '.tmp', JSON.stringify(q));
          fs.renameSync(f + '.tmp', f);
        }
        this.iflos.delete(k);
      } catch (e) { console.error(`Saqlab bo'lmadi ${k}: ${e.message}`); }
    }
  }
  yop() { clearInterval(this.soat); this.yoz(); }
}
