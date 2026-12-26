// Qish bezaklari: tepada chiroqli archa guirlandasi va osilgan o'yinchoqlar, sahifa ostida archazor.
// Rasmlar Blender'da chizilgan: scripts/blender/girlanda.py
import { useEffect, useRef, useState, type CSSProperties } from "react";
import { useLocation } from "wouter";
import { useSeason } from "@/lib/season";

const RASM = import.meta.env.BASE_URL + "imagine/qish/";
// Bir bo'lakdagi o'yinchoqlar: o'rni (bo'lak enining ulushi), ipi (bo'yining ulushi), kattaligi
const ILGAK = [[0.13, 0.02, 0.62], [0.3, 0.06, 0.52], [0.5, 0, 0.64], [0.69, 0.07, 0.54], [0.87, 0.01, 0.6]] as const;

const tebrat = (el: Element, kuch: number, ms: number) =>
  el.animate([0, 1, -0.8, 0.55, -0.35, 0.18, -0.08, 0].map((k) => ({ transform: `rotate(${k * kuch}deg)` })), { duration: ms, easing: "ease-in-out" });

/** Chiroqlar sekin yonib-o'chadi: ikki rasm ustma-ust. ustida: telefonda alohida qator olmaydi, bosh sahifa surati ustida osilib turadi */
export function Guirlanda({ className = "", ustida = false }: { className?: string; ustida?: boolean }) {
  const { winter } = useSeason();
  const [yol] = useLocation();
  const joy = useRef<HTMLDivElement>(null);
  const [soni, setSoni] = useState(1);
  useEffect(() => { // ekranni to'ldiradigan toq sondagi bo'lak: o'rtasi doim markazda turadi
    const el = joy.current;
    if (!el) return;
    const k = new ResizeObserver(() => setSoni(Math.max(1, 2 * Math.ceil((el.clientWidth / (el.clientHeight * 4) - 1) / 2) + 1)));
    k.observe(el);
    return () => k.disconnect();
  }, [winter]);
  useEffect(() => { // bo'lim almashganda o'yinchoqlar jiringlagandek chayqaladi
    if (!matchMedia("(prefers-reduced-motion: reduce)").matches) joy.current?.querySelectorAll("[data-oyinchoq]").forEach((e, i) => tebrat(e, 9 + (i % 3) * 3, 1500 + (i % 4) * 160));
  }, [yol]);
  if (!winter) return null;
  const fon = (n: number): CSSProperties => ({ backgroundImage: `url(${RASM}gir${n}.webp)`, backgroundSize: "auto 100%", backgroundPosition: "center" });
  return (
    <div ref={joy} aria-hidden className={`girlanda pointer-events-none relative z-10 shrink-0 overflow-hidden print:hidden ${ustida ? "girlanda-ustida" : ""} ${className}`}>
      <div className="absolute inset-x-0 top-0 h-[var(--g)] bg-repeat-x" style={fon(0)} />
      <div className="winter-bulb absolute inset-x-0 top-0 h-[var(--g)] bg-repeat-x" style={fon(1)} />
      <div className={`absolute left-1/2 top-0 h-[var(--g)] -translate-x-1/2 ${ustida ? "max-md:-top-2" : ""}`} style={{ width: `calc(var(--g) * ${soni * 5})` }}>
        {Array.from({ length: soni * ILGAK.length }, (_, i) => {
          const [x, ip, k] = ILGAK[i % ILGAK.length]!, bolak = Math.floor(i / ILGAK.length);
          return (
            <span key={i} data-oyinchoq onClick={(e) => tebrat(e.currentTarget, 34, 1900)}
              className="oyinchoq pointer-events-auto absolute cursor-pointer"
              style={{ left: `${((bolak + x) / soni) * 100}%`, top: `${(0.44 - 0.13 * Math.cos(x * 2 * Math.PI) + ip) * 100}%`, width: `calc(var(--g) * ${k})`, marginLeft: `calc(var(--g) * ${-k / 2})` }}>
              <img src={`${RASM}oy${(i + bolak) % 6}.webp`} alt="" draggable={false} className="block w-full" style={{ animationDuration: `${3.2 + (i % 4) * 0.45}s`, animationDelay: `${-(i % 5) * 0.8}s` }} />
            </span>
          );
        })}
      </div>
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
