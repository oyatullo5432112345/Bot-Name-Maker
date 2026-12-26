// Qish bezaklari: tepa burchaklardan osilgan archa shoxlari, orasida chiroqli sim va shisha sharlar; sahifa ostida archazor.
// Rasmlar Blender'da chizilgan: scripts/blender/burchak.py, girlanda.py
import { useEffect, useMemo, useRef, useState } from "react";
import { useLocation } from "wouter";
import { useSeason } from "@/lib/season";

const RASM = import.meta.env.BASE_URL + "imagine/qish/";
const TEPA = 5, OSIQ = 17; // sim ilingan joy va egilishi, px

const tebrat = (el: Element, kuch: number, ms: number) =>
  el.animate([0, 1, -0.8, 0.55, -0.35, 0.18, -0.08, 0].map((k) => ({ transform: `rotate(${k * kuch}deg)` })), { duration: ms, easing: "ease-in-out" });

/** ustida: telefonda alohida qator olmaydi, bosh sahifa surati ustida osilib turadi */
export function Guirlanda({ className = "", ustida = false }: { className?: string; ustida?: boolean }) {
  const { winter } = useSeason();
  const [yol] = useLocation();
  const joy = useRef<HTMLDivElement>(null);
  const [eni, setEni] = useState(0);
  useEffect(() => {
    const el = joy.current;
    if (!el) return;
    const k = new ResizeObserver(() => setEni(el.clientWidth));
    k.observe(el);
    return () => k.disconnect();
  }, [winter]);
  useEffect(() => { // bo'lim almashganda sharlar jiringlagandek chayqaladi
    if (!matchMedia("(prefers-reduced-motion: reduce)").matches) joy.current?.querySelectorAll("[data-oyinchoq]").forEach((e, i) => tebrat(e, 9 + (i % 3) * 3, 1500 + (i % 4) * 160));
  }, [yol]);
  const { sim, chiroqlar, sharlar } = useMemo(() => {
    const n = Math.max(2, Math.round(eni / 210)), q = eni / n, y = (x: number) => { const t = (x % q) / q; return TEPA + 4 * OSIQ * t * (1 - t); };
    const soni = Math.floor(eni / 24), shoxda = Math.min(eni * 0.46, innerWidth < 640 ? 180 : 230); // chap shox eni
    return {
      sim: `M0 ${TEPA}` + Array.from({ length: n }, (_, i) => `Q${(i + 0.5) * q} ${TEPA + 2 * OSIQ} ${(i + 1) * q} ${TEPA}`).join(""),
      chiroqlar: Array.from({ length: soni }, (_, i) => { const x = (i + 0.5) * (eni / soni); return { x, y: y(x), a: ((i % 3) - 1) * 9 }; }),
      sharlar: [
        { x: shoxda * 0.2, y: shoxda * 0.13, k: 28, r: 0 }, { x: shoxda * 0.55, y: shoxda * 0.08, k: 24, r: 1 },
        ...Array.from({ length: n }, (_, i) => ({ x: (i + 0.5) * q + (i % 2 ? 9 : -5), k: 22 + (i % 2) * 4, r: (i + 2) % 4 })).filter((s) => s.x > shoxda * 0.9 && s.x < eni - shoxda * 0.6).map((s) => ({ ...s, y: y(s.x) - 1 })),
        { x: eni - shoxda * 0.24, y: shoxda * 0.1, k: 26, r: 3 },
      ],
    };
  }, [eni]);
  if (!winter) return null;
  return (
    <div ref={joy} aria-hidden className={`girlanda pointer-events-none relative z-10 shrink-0 overflow-hidden print:hidden ${ustida ? "girlanda-ustida" : ""} ${className}`}>
      {eni > 0 && (
        <svg width={eni} height={56} className="absolute left-0 top-0">
          <defs>
            <radialGradient id="chiroq-nur"><stop offset="0" stopColor="#ffc766" stopOpacity=".75" /><stop offset=".45" stopColor="#ffae3b" stopOpacity=".22" /><stop offset="1" stopColor="#ffae3b" stopOpacity="0" /></radialGradient>
            <radialGradient id="chiroq-shisha" cy=".62"><stop offset="0" stopColor="#fffbe9" /><stop offset=".55" stopColor="#ffd98a" /><stop offset="1" stopColor="#e2932a" /></radialGradient>
          </defs>
          <path d={sim} fill="none" stroke="#23402f" strokeWidth="1.3" />
          {chiroqlar.map((c, i) => (
            <g key={i} transform={`translate(${c.x} ${c.y}) rotate(${c.a})`}>
              <circle cy="7" r="12" fill="url(#chiroq-nur)" className="chiroq-nur" style={{ animationDelay: `${-(i % 4) * 0.9}s` }} />
              <rect x="-1.5" y="-.5" width="3" height="4" rx=".8" fill="#1c3527" />
              <path d="M-1.6 3.2C-3.2 5.4-3 9.4 0 11.2C3 9.4 3.2 5.4 1.6 3.2Z" fill="url(#chiroq-shisha)" />
            </g>
          ))}
        </svg>
      )}
      <img src={`${RASM}shox-chap.webp`} alt="" className="absolute left-0 top-0 w-[46%] max-w-[180px] sm:max-w-[230px]" />
      <img src={`${RASM}shox-ong.webp`} alt="" className="absolute right-0 top-0 w-[42%] max-w-[165px] sm:max-w-[210px] -scale-x-100" />
      {eni > 0 && sharlar.map((s, i) => (
        <span key={i} data-oyinchoq onClick={(e) => tebrat(e.currentTarget, 34, 1900)} className="oyinchoq pointer-events-auto absolute cursor-pointer" style={{ left: s.x - s.k / 2, top: s.y, width: s.k }}>
          <img src={`${RASM}oy${s.r}.webp`} alt="" draggable={false} className="block w-full" style={{ animationDuration: `${3.2 + (i % 4) * 0.45}s`, animationDelay: `${-(i % 5) * 0.8}s` }} />
        </span>
      ))}
    </div>
  );
}

// Bosh sahifada yo'q, o'yin, test va suhbat paytida ham chalg'itmaydi
const YOQ = /^\/(dashboard$|intellektual\/|oyin|monitoring\/(?!admin|analytics)|games\/|sayohat\/(?!admin)|chat|qollanmalar)/;

export function Archazor({ path }: { path: string }) {
  const { winter } = useSeason();
  if (!winter || YOQ.test(path)) return null;
  return (
    <img aria-hidden src={RASM + "manzara.webp"} alt="" width={1100} height={520} loading="lazy"
      className="pointer-events-none mx-auto mt-10 h-auto w-full max-w-3xl print:hidden [mask-image:linear-gradient(#000_80%,transparent)]" />
  );
}
