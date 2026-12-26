// Qish sahnasi: qor (lib/qor.ts) va sovg'a sirli xabari. Bosh sahifada Qorbobo ham uchadi.
// Faqat qish rejimi yoqilganda ko'rinadi (useSeason).

import { lazy, Suspense, useEffect, useRef, useState } from "react";
import { useLocation } from "wouter";
import { useAuth } from "@/lib/use-auth";
import { useSeason } from "@/lib/season";
import { qorBoshla } from "@/lib/qor";
import { BezakHimoyasi } from "@/components/sahifa-xatosi";

const Qorbobo = lazy(() => import("@/components/qorbobo").then((m) => ({ default: m.Qorbobo })));

const GIFT_TEXT = "Sizning sovg'angiz bor! Yangi yil bilan — platforma jamoasi nomidan eng yaxshi tilaklar. 🎁";
const GIFT_KEY = "talim_gift_year_";

/** Yog'ayotgan qor va bosilgan tugmadan sachraydigan effektlar. Harakatni kamaytirish yoqilgan bo'lsa ishlamaydi */
function Qor() {
  const yogish = useRef<HTMLCanvasElement>(null), bosish = useRef<HTMLCanvasElement>(null);
  useEffect(() => (matchMedia("(prefers-reduced-motion: reduce)").matches ? undefined : qorBoshla(yogish.current!, bosish.current!)), []);
  return (
    <>
      <canvas ref={yogish} aria-hidden className="pointer-events-none fixed inset-0 z-[25] h-full w-full print:hidden" />
      <canvas ref={bosish} aria-hidden className="pointer-events-none fixed inset-0 z-[95] h-full w-full print:hidden" />
    </>
  );
}

export function WinterScene() {
  const { winter } = useSeason();
  const { user } = useAuth();
  const [path] = useLocation();
  if (!winter || path === "/faceid/kiosk" || path.startsWith("/tekshir")) return null; // kamera ustida xalaqit beradi
  return (
    <>
      <Qor />
      {path === "/dashboard" && user?.role !== "tuman_rahbari" && <BezakHimoyasi><Suspense fallback={null}><Qorbobo /></Suspense></BezakHimoyasi>}
      <GiftSurprise />
    </>
  );
}

const giftYear = (d = new Date()) => d.getFullYear() + (d.getMonth() === 11 ? 1 : 0);

export function openGift(force = false) {
  const now = new Date();
  const key = GIFT_KEY + giftYear(now);
  const isNewYear = (now.getMonth() === 11 && now.getDate() === 31) || (now.getMonth() === 0 && now.getDate() === 1);
  if (!force && (!isNewYear || localStorage.getItem(key))) return false;
  window.dispatchEvent(new CustomEvent("talim:gift"));
  return true;
}

export function GiftSurprise() {
  const [open, setOpen] = useState(false);
  const [reveal, setReveal] = useState(false);
  const { user } = useAuth();
  useEffect(() => {
    const onGift = () => setOpen(true);
    window.addEventListener("talim:gift", onGift);
    if (user && !["student", "tuman_rahbari"].includes(user.role)) openGift(false); // o'quvchining sovg'asi bosh sahifada ochiladi
    return () => window.removeEventListener("talim:gift", onGift);
  }, [user?.role]);
  if (!open || !user) return null;
  const close = () => {
    localStorage.setItem(GIFT_KEY + giftYear(), "1");
    setOpen(false);
    setReveal(false);
  };
  return (
    <div className="fixed inset-0 z-[90] flex items-center justify-center bg-black/60 p-4" onClick={close}>
      <div className="w-full max-w-sm rounded-3xl border border-amber-300/40 bg-gradient-to-b from-[#1e3a8a] to-[#0b1224] p-6 text-center text-white shadow-2xl" onClick={(e) => e.stopPropagation()}>
        {!reveal ? (
          <>
            <img src={`${import.meta.env.BASE_URL}imagine/qish/sovga0.webp`} alt="" className="qor-silkin mx-auto mb-2 h-28 w-28" />
            <div className="text-xl font-extrabold">Sizning sovg'angiz bor!</div>
            <p className="text-sm text-blue-100/80 mt-2">Yangi yil muborak bo'lsin.</p>
            <button onClick={() => setReveal(true)} className="mt-5 w-full rounded-xl bg-gradient-to-r from-amber-300 to-rose-400 py-3 font-bold text-[#1f1300]">Ochish</button>
          </>
        ) : (
          <>
            <div className="text-4xl mb-2">✨</div>
            <p className="text-base leading-relaxed">{GIFT_TEXT}</p>
            <button onClick={close} className="mt-5 w-full rounded-xl border border-white/20 py-2.5 font-semibold">Yopish</button>
          </>
        )}
      </div>
    </div>
  );
}
