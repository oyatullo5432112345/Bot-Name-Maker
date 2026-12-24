// Yangi versiya chiqqanda butun ekranni yopadigan oyna. "Yangilash" bosilmaguncha platformadan foydalanib bo'lmaydi.
import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { useLocation } from "wouter";
import { Loader2, RefreshCw } from "lucide-react";
import { Button } from "@/components/ui/button";
import { kuzatishniBoshla, useYangiVersiya, yangila } from "@/lib/yangilanish";

export function YangilashOynasi() {
  const yangi = useYangiVersiya();
  const [yol] = useLocation();
  const [band, setBand] = useState(false);
  const tugma = useRef<HTMLButtonElement>(null);
  // Eshikdagi planshet oldida tugma bosadigan odam yo'q: kiosk o'zi yangilanadi, davomat to'xtab qolmaydi
  const kiosk = yol === "/faceid/kiosk";

  useEffect(kuzatishniBoshla, []);
  useEffect(() => {
    if (!yangi) return;
    if (kiosk) {
      // Yangi versiya hali to'liq joylashmagan bo'lsa sahifa ketma-ket qayta ochilavermasin
      const oxirgi = Number(sessionStorage.getItem("kiosk_yangilandi") ?? 0);
      const t = setTimeout(() => { sessionStorage.setItem("kiosk_yangilandi", String(Date.now())); void yangila(); }, Math.max(0, oxirgi + 5 * 60_000 - Date.now()));
      return () => clearTimeout(t);
    }
    const ildiz = document.getElementById("root");
    ildiz?.setAttribute("inert", "");
    tugma.current?.focus();
    return () => ildiz?.removeAttribute("inert");
  }, [yangi, kiosk]);

  if (!yangi || kiosk) return null;
  return createPortal(
    <div role="alertdialog" aria-modal="true" aria-labelledby="yangilash-nom" aria-describedby="yangilash-matn"
      className="pointer-events-auto fixed inset-0 z-[9999] flex flex-col items-center justify-center overflow-y-auto bg-[linear-gradient(160deg,#081f55,#1549b8_65%,#1f7fd6)] p-6 text-center text-white motion-safe:animate-in motion-safe:fade-in motion-safe:duration-300">
      <img src={`${import.meta.env.BASE_URL}imagine/belgi.webp`} alt="" width={112} height={112} className="h-28 w-28 rounded-[1.75rem] bg-white object-cover shadow-[0_18px_40px_-12px_rgba(0,0,0,.6)]" />
      <h1 id="yangilash-nom" className="mt-8 text-3xl font-extrabold leading-tight tracking-tight">Yangi versiya chiqdi</h1>
      <p id="yangilash-matn" className="mt-3 max-w-sm text-lg leading-snug text-white/90">Platformadan foydalanish uchun yangilang. Bir necha soniya ketadi.</p>
      <Button ref={tugma} disabled={band} onClick={() => { setBand(true); void yangila(); }}
        className="mt-9 h-16 w-full max-w-sm rounded-2xl bg-white text-xl font-bold text-blue-900 hover:bg-blue-50 disabled:opacity-90 [&_svg]:size-6">
        {band ? <><Loader2 className="animate-spin" /> Yangilanyapti…</> : <><RefreshCw /> Yangilash</>}
      </Button>
    </div>,
    document.body,
  );
}
