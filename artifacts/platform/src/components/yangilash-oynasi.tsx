// Yangi versiya chiqqanda butun ekranni yopadigan oyna. "Yangilash" bosilmasa, sanoq tugagach o'zi yangilanadi.
import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { useLocation } from "wouter";
import { RefreshCw } from "lucide-react";
import { Button } from "@/components/ui/button";
import { kuzatishniBoshla, useYangiVersiya, yangila } from "@/lib/yangilanish";

const SANOQ = 15; // soniya

export function YangilashOynasi() {
  const yangi = useYangiVersiya();
  const [yol] = useLocation();
  const [foiz, setFoiz] = useState<number | null>(null);
  const [qoldi, setQoldi] = useState(SANOQ);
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

  const korinadi = yangi && !kiosk;
  const boshla = () => { setFoiz(0); void yangila(setFoiz); };
  const kutyapti = korinadi && foiz === null;
  useEffect(() => {
    if (!kutyapti) return;
    setQoldi(SANOQ);
    // Boshqa ilovaga o'tilganda sanoq to'xtab turadi
    const t = setInterval(() => { if (document.visibilityState === "visible") setQoldi((q) => q - 1); }, 1000);
    return () => clearInterval(t);
  }, [kutyapti]);
  useEffect(() => { if (kutyapti && qoldi <= 0) boshla(); }, [kutyapti, qoldi]);

  if (!korinadi) return null;
  return createPortal(
    <div role="alertdialog" aria-modal="true" aria-labelledby="yangilash-nom" aria-describedby="yangilash-matn"
      className="pointer-events-auto fixed inset-0 z-[9999] flex flex-col items-center justify-center overflow-y-auto bg-[linear-gradient(160deg,#081f55,#1549b8_65%,#1f7fd6)] p-6 text-center text-white motion-safe:animate-in motion-safe:fade-in motion-safe:duration-300">
      <img src={`${import.meta.env.BASE_URL}imagine/belgi.webp`} alt="" width={112} height={112} className="h-28 w-28 rounded-[1.75rem] bg-white object-cover shadow-[0_18px_40px_-12px_rgba(0,0,0,.6)]" />
      <h1 id="yangilash-nom" className="mt-8 text-3xl font-extrabold leading-tight tracking-tight">Yangi versiya chiqdi</h1>
      <p id="yangilash-matn" className="mt-3 max-w-sm text-lg leading-snug text-white/90">Platformadan foydalanish uchun yangilang. Bir necha soniya ketadi.</p>
      <Button ref={tugma} disabled={foiz !== null} onClick={boshla}
        className={`relative mt-9 h-16 w-full max-w-sm overflow-hidden rounded-2xl text-xl font-bold transition-colors disabled:opacity-100 [&_svg]:size-6 ${foiz === null ? "bg-white text-blue-900 hover:bg-blue-50" : "bg-[#0b3d24] text-white ring-2 ring-inset ring-white/25"}`}>
        {foiz === null ? <><RefreshCw /> Yangilash</> : (
          <>
            <span aria-hidden className="absolute inset-y-0 left-0 bg-[linear-gradient(#22a052,#12803c)]" style={{ width: `${foiz}%` }} />
            <span role="progressbar" aria-label="Yangilanyapti" aria-valuenow={foiz} aria-valuemin={0} aria-valuemax={100} className="relative tabular-nums">{foiz < 100 ? `Yangilanyapti ${foiz}%` : "Tayyor 100%"}</span>
          </>
        )}
      </Button>
      {foiz === null && <p className="mt-4 text-base tabular-nums text-white/85">{Math.max(1, qoldi)} soniyadan keyin o'zi yangilanadi</p>}
    </div>,
    document.body,
  );
}
