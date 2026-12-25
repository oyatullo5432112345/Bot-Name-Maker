// O'qish jarayoni: qaysi sahifa necha soniya ochiq turgani hisoblanadi va serverga yuboriladi.
//   Internet bo'lmasa telefonda saqlanib turadi va keyingi safar yuboriladi.
import { useCallback, useEffect, useRef, useState } from "react";
import { api } from "@/lib/face";
import type { Belgi } from "../library-shared";

const OQILDI = 4; // sahifa shuncha soniya ochiq tursa, o'qilgan hisoblanadi
const YUBORISH = 20;
const TEGMAGAN = 180; // shuncha soniya hech narsa bosilmasa, vaqt hisoblanmaydi

interface Kutayotgan { sahifa: number; sahifalar: number; oqilgan: number[]; soniya: number; xatchoplar?: number[]; belgilar?: Belgi[] }
const kalit = (id: string) => `talim_oqish_${id}`;
export function telefondagi(id: string): Kutayotgan | null {
  try { return JSON.parse(localStorage.getItem(kalit(id)) ?? "null") as Kutayotgan | null; } catch { return null; }
}
const saqla = (id: string, k: Kutayotgan | null) => {
  try { if (k) localStorage.setItem(kalit(id), JSON.stringify(k)); else localStorage.removeItem(kalit(id)); } catch { /* xotira yopiq */ }
};

export function useOqish(id: string, sahifalar: number, ochiq: number[], bosh: { xatchoplar: number[]; belgilar: Belgi[]; soniya: number }, avvalTugatgan: boolean) {
  const [tugatdi, setTugatdi] = useState(avvalTugatgan);
  const [xatchoplar, setXatchop] = useState(bosh.xatchoplar);
  const [belgilar, setBelgilar] = useState(bosh.belgilar);
  const soniya = useRef(bosh.soniya);
  const holat = useRef<Kutayotgan>({ sahifa: 1, sahifalar, oqilgan: [], soniya: 0 });
  const vaqt = useRef(new Map<number, number>());
  const bosildi = useRef(Date.now());
  const ochiqlar = useRef(ochiq);
  const bandmi = useRef(false);
  ochiqlar.current = ochiq;

  const yubor = useCallback(async (ketyapti = false) => {
    if (!sahifalar || (bandmi.current && !ketyapti)) return;
    const k = holat.current;
    saqla(id, k);
    bandmi.current = true;
    const jo = { ...k, oqilgan: k.oqilgan.slice(0, 60) };
    try {
      const r = await api<{ tugatdi: boolean }>(`/elib/oqish/${id}`, { method: "PUT", body: JSON.stringify(jo), keepalive: ketyapti });
      const h = holat.current;
      h.oqilgan = h.oqilgan.filter((s) => !jo.oqilgan.includes(s));
      h.soniya = Math.max(0, h.soniya - jo.soniya);
      if (h.xatchoplar === jo.xatchoplar) delete h.xatchoplar;
      if (h.belgilar === jo.belgilar) delete h.belgilar;
      saqla(id, h.oqilgan.length || h.xatchoplar || h.belgilar ? h : null);
      setTugatdi(r.tugatdi);
    } catch { /* keyingi safar yuboriladi */ } finally { bandmi.current = false; }
  }, [id, sahifalar]);

  // Avval yuborilmay qolgani qo'shib olinadi
  useEffect(() => {
    const t = telefondagi(id);
    if (t) { holat.current.oqilgan = t.oqilgan ?? []; if (t.xatchoplar) { holat.current.xatchoplar = t.xatchoplar; setXatchop(t.xatchoplar); } if (t.belgilar) { holat.current.belgilar = t.belgilar; setBelgilar(t.belgilar); } }
  }, [id]);
  useEffect(() => { holat.current.sahifalar = sahifalar; holat.current.sahifa = ochiq[0] ?? 1; }, [sahifalar, ochiq[0]]); // eslint-disable-line

  useEffect(() => {
    if (!sahifalar) return;
    let s = 0;
    const tegdi = () => { bosildi.current = Date.now(); };
    const soat = setInterval(() => {
      if (document.hidden || Date.now() - bosildi.current > TEGMAGAN * 1000) return;
      holat.current.soniya++; soniya.current++;
      let yangi = false;
      for (const n of ochiqlar.current) {
        const v = (vaqt.current.get(n) ?? 0) + 1;
        vaqt.current.set(n, v);
        if (v === OQILDI) { holat.current.oqilgan.push(n); yangi = true; }
      }
      // Oxirgi sahifa o'qilgani darhol yuboriladi: test ochilishi kerak
      if (++s % YUBORISH === 0 || (yangi && ochiqlar.current.includes(sahifalar))) void yubor();
    }, 1000);
    const yashirindi = () => { if (document.hidden) void yubor(true); };
    addEventListener("pointerdown", tegdi); addEventListener("keydown", tegdi); addEventListener("scroll", tegdi, true);
    document.addEventListener("visibilitychange", yashirindi);
    return () => {
      clearInterval(soat);
      removeEventListener("pointerdown", tegdi); removeEventListener("keydown", tegdi); removeEventListener("scroll", tegdi, true);
      document.removeEventListener("visibilitychange", yashirindi);
      void yubor(true);
    };
  }, [sahifalar, yubor]);

  const xatchop = (n: number) => {
    const yangi = xatchoplar.includes(n) ? xatchoplar.filter((x) => x !== n) : [...xatchoplar, n].sort((a, b) => a - b);
    setXatchop(yangi);
    holat.current.xatchoplar = yangi;
    void yubor();
  };
  const belgila = (yangi: Belgi[]) => { setBelgilar(yangi); holat.current.belgilar = yangi; void yubor(); };
  return { tugatdi, xatchoplar, xatchop, belgilar, belgila, soniya, yubor };
}
