// Brauzerda cookie va sayt ma'lumotlari taqiqlangan bo'lsa, localStorage'ga murojaatning o'zi xato beradi va sahifa ochilmaydi.
// Shunda o'rniga vaqtinchalik xotira qo'yiladi: sahifa ishlaydi, faqat oyna yopilganda unutiladi. main.tsx da birinchi bo'lib yuklanadi.
class Vaqtincha implements Storage {
  private m = new Map<string, string>();
  get length() { return this.m.size; }
  key(i: number) { return [...this.m.keys()][i] ?? null; }
  getItem(k: string) { return this.m.get(String(k)) ?? null; }
  setItem(k: string, v: string) { this.m.set(String(k), String(v)); }
  removeItem(k: string) { this.m.delete(String(k)); }
  clear() { this.m.clear(); }
}
for (const nom of ["localStorage", "sessionStorage"] as const) {
  try { if (window[nom]) continue; } catch { /* taqiqlangan */ }
  try { Object.defineProperty(window, nom, { value: new Vaqtincha(), configurable: true }); } catch { /* brauzer ruxsat bermadi */ }
}
export {};
