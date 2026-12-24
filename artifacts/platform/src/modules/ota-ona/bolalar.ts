// Shu telefonda ochilgan bolalar. Kalit manzildan olinib, telefon xotirasida saqlanadi.
import { useEffect, useState } from "react";

export interface SaqlanganBola { kalit: string; ism: string }
const JOY = "talim_ota_ona";

const oqi = (): SaqlanganBola[] => {
  try {
    const v: unknown = JSON.parse(localStorage.getItem(JOY) ?? "[]");
    return Array.isArray(v) ? v.filter((b): b is SaqlanganBola => typeof b?.kalit === "string" && typeof b?.ism === "string") : [];
  } catch { return []; }
};
const yoz = (b: SaqlanganBola[]) => { try { localStorage.setItem(JOY, JSON.stringify(b)); } catch { /* xotira yopiq: faqat shu safar ishlaydi */ } };

/** Havoladagi kalitni oladi va manzildan o'chiradi: brauzer tarixi va xato hisobotlarida qolmasin */
function manzildan(): string | null {
  const kalit = window.location.hash.slice(1);
  if (!/^[\w-]{44}$/.test(kalit)) return null;
  window.history.replaceState(window.history.state, "", window.location.pathname);
  return kalit;
}

export function useBolalar() {
  const och = (): { bolalar: SaqlanganBola[]; tanlangan: string | null } => {
    const bor = oqi(), yangi = manzildan();
    const bolalar = yangi && !bor.some((b) => b.kalit === yangi) ? [...bor, { kalit: yangi, ism: "" }] : bor;
    if (bolalar !== bor) yoz(bolalar);
    return { bolalar, tanlangan: yangi ?? bolalar[0]?.kalit ?? null };
  };
  const [holat, setHolat] = useState(och);
  // Sahifa ochiq turganda ikkinchi farzandning havolasi bosilsa
  useEffect(() => {
    const yangiHavola = () => { if (window.location.hash.length > 1) setHolat(och()); };
    window.addEventListener("hashchange", yangiHavola);
    return () => window.removeEventListener("hashchange", yangiHavola);
  }, []);
  const almashtir = (bolalar: SaqlanganBola[], tanlangan: string | null) => { yoz(bolalar); setHolat({ bolalar, tanlangan }); };
  return {
    ...holat,
    tanla: (kalit: string) => setHolat({ ...holat, tanlangan: kalit }),
    ismla: (kalit: string, ism: string) => almashtir(holat.bolalar.map((b) => (b.kalit === kalit ? { ...b, ism } : b)), holat.tanlangan),
    olibTashla: (kalit: string) => { const q = holat.bolalar.filter((b) => b.kalit !== kalit); almashtir(q, q[0]?.kalit ?? null); },
  };
}
