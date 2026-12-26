// Kiosk plansheti maktabda turganini tekshiradi. Faqat maktab joyi belgilangan bo'lsa ruxsat so'raladi. Tanish va davomatga ta'sir qilmaydi.
import { useEffect, useState } from "react";
import { MapPinOff } from "lucide-react";
import { uzunlikMatni } from "@/components/xarita";
import { api } from "@/lib/face";

const HAR_MS = 30 * 60_000, KALIT = "talim_qurilma";
let xotira = "";
export function qurilmaId(): string {
  try {
    const bor = localStorage.getItem(KALIT);
    if (bor) return bor;
  } catch { /* xotira yopiq */ }
  xotira ||= crypto.randomUUID?.() ?? `${Date.now()}-${Math.random().toString(36).slice(2)}`;
  try { localStorage.setItem(KALIT, xotira); } catch { /* sahifa ochiq turguncha ishlaydi */ }
  return xotira;
}
export const turi = () => (/iPad|Macintosh/.test(navigator.userAgent) ? "iPad" : /Android/.test(navigator.userAgent) ? "Android" : /Windows/.test(navigator.userAgent) ? "Windows" : "");

export function KioskJoyi() {
  const [uzoq, setUzoq] = useState<number | null>(null);
  useEffect(() => {
    let tugadi = false;
    const yubor = (b: object) => api<{ kerak: boolean; holat?: string; masofa?: number }>("/faceid/planshet-joyi", { method: "POST", body: JSON.stringify({ id: qurilmaId(), nom: turi(), ...b }) });
    const natija = (r: { holat?: string; masofa?: number }) => { if (!tugadi) setUzoq(r.holat === "uzoq" ? r.masofa ?? null : null); };
    const tekshir = async () => {
      try {
        if (!(await yubor({})).kerak || tugadi) return;
        if (!navigator.geolocation) { await yubor({ yoq: true }); return; }
        navigator.geolocation.getCurrentPosition(
          (p) => void yubor({ lat: p.coords.latitude, lng: p.coords.longitude, aniqlik: p.coords.accuracy }).then(natija).catch(() => {}),
          () => void yubor({ yoq: true }).then(natija).catch(() => {}), { enableHighAccuracy: true, timeout: 30_000, maximumAge: 5 * 60_000 });
      } catch { /* internet yo'q: keyingi safar */ }
    };
    void tekshir();
    const t = setInterval(() => void tekshir(), HAR_MS);
    return () => { tugadi = true; clearInterval(t); };
  }, []);
  if (uzoq === null) return null;
  return <p role="status" className="mx-auto flex w-max max-w-full items-center gap-2 rounded-full bg-amber-300 px-4 py-2 text-sm font-semibold text-amber-950"><MapPinOff className="h-4 w-4 shrink-0" /> Planshet maktabdan {uzunlikMatni(uzoq)} uzoqda</p>;
}
