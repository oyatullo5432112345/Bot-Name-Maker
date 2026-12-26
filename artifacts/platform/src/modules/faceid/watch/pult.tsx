// PTZ kamera pulti: doirani surib buriladi, yonidagi tugmalar yaqinlashtiradi. Qo'yib yuborilsa, kamera to'xtaydi.
import { useEffect, useRef, useState, type KeyboardEvent, type PointerEvent } from "react";
import { ChevronDown, ChevronLeft, ChevronRight, ChevronUp, Minus, Plus } from "lucide-react";

type Bur = (x: number, y: number, z: number) => void;
const TAKROR_MS = 350; // maktabdagi dastur 1,2 soniya xabar olmasa, kamerani o'zi to'xtatadi
const RADIUS = 44; // tugmaning markazdan eng uzoq siljishi
const JIM = 0.18; // markazdagi tasodifiy tegish kamerani qimirlatmaydi
const TEZLIK = 0.7;
const KLAVISH: Record<string, [number, number]> = { ArrowUp: [0, 1], ArrowDown: [0, -1], ArrowLeft: [-1, 0], ArrowRight: [1, 0] };
const CHET = "pointer-events-none absolute h-6 w-6 text-muted-foreground";

export function Pult({ ochiq, bur }: { ochiq: boolean; bur: Bur }) {
  const [joy, setJoy] = useState({ x: 0, y: 0 });
  const yubor = useRef(bur);
  yubor.current = bur;
  const holat = useRef<{ v: [number, number, number]; t: ReturnType<typeof setInterval> | undefined }>({ v: [0, 0, 0], t: undefined });

  const yur = (x: number, y: number, z: number) => {
    const h = holat.current;
    h.v = [x, y, z];
    if (h.t) return;
    yubor.current(x, y, z);
    h.t = setInterval(() => yubor.current(...h.v), TAKROR_MS);
  };
  const toxta = () => {
    const h = holat.current;
    setJoy({ x: 0, y: 0 });
    if (!h.t) return;
    clearInterval(h.t);
    h.t = undefined;
    yubor.current(0, 0, 0);
  };
  useEffect(() => {
    // Oyna almashsa ham kamera aylanib qolmasin
    const yashirildi = () => { if (document.hidden) toxta(); };
    document.addEventListener("visibilitychange", yashirildi);
    window.addEventListener("blur", toxta);
    return () => { document.removeEventListener("visibilitychange", yashirildi); window.removeEventListener("blur", toxta); toxta(); };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  useEffect(() => { if (!ochiq) toxta(); /* eslint-disable-next-line react-hooks/exhaustive-deps */ }, [ochiq]);

  const sur = (e: PointerEvent<HTMLDivElement>) => {
    const b = e.currentTarget.getBoundingClientRect();
    let x = e.clientX - b.left - b.width / 2, y = e.clientY - b.top - b.height / 2;
    const uzoq = Math.hypot(x, y), k = uzoq > RADIUS ? RADIUS / uzoq : 1;
    x *= k; y *= k;
    setJoy({ x, y });
    const [vx, vy] = [x / RADIUS, -y / RADIUS];
    if (Math.hypot(vx, vy) < JIM) yur(0, 0, 0); else yur(vx * TEZLIK, vy * TEZLIK, 0);
  };
  const klavish = (e: KeyboardEvent) => {
    const v = KLAVISH[e.key];
    if (!v || !ochiq) return;
    e.preventDefault();
    setJoy({ x: v[0] * RADIUS, y: -v[1] * RADIUS });
    yur(v[0] * TEZLIK, v[1] * TEZLIK, 0);
  };
  const zum = (z: number) => ({
    disabled: !ochiq,
    onPointerDown: (e: PointerEvent<HTMLButtonElement>) => { e.currentTarget.setPointerCapture(e.pointerId); yur(0, 0, z); },
    onPointerUp: toxta, onPointerCancel: toxta, onLostPointerCapture: toxta,
    onKeyDown: (e: KeyboardEvent) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); yur(0, 0, z); } },
    onKeyUp: toxta, onBlur: toxta, onContextMenu: (e: { preventDefault: () => void }) => e.preventDefault(),
    className: "grid h-14 w-14 touch-none select-none place-items-center text-foreground active:bg-primary/20 disabled:opacity-50",
  });

  return (
    <div className={`flex items-center justify-center gap-8 ${ochiq ? "" : "opacity-50"}`}>
      <div role="group" tabIndex={0} aria-label="Kamerani burish" aria-disabled={!ochiq} onKeyDown={klavish} onKeyUp={toxta} onBlur={toxta}
        onPointerDown={(e) => { if (!ochiq) return; e.currentTarget.setPointerCapture(e.pointerId); sur(e); }}
        onPointerMove={(e) => { if (e.currentTarget.hasPointerCapture(e.pointerId)) sur(e); }}
        onPointerUp={toxta} onPointerCancel={toxta} onLostPointerCapture={toxta} onContextMenu={(e) => e.preventDefault()}
        className="relative h-40 w-40 shrink-0 cursor-grab touch-none select-none rounded-full border bg-[radial-gradient(circle_at_50%_35%,hsl(var(--muted)),hsl(var(--background)))] shadow-[inset_0_2px_10px_rgb(0_0_0/.35)] outline-none focus-visible:ring-2 focus-visible:ring-primary active:cursor-grabbing">
        <ChevronUp className={`${CHET} left-1/2 top-1.5 -translate-x-1/2`} />
        <ChevronDown className={`${CHET} bottom-1.5 left-1/2 -translate-x-1/2`} />
        <ChevronLeft className={`${CHET} left-1.5 top-1/2 -translate-y-1/2`} />
        <ChevronRight className={`${CHET} right-1.5 top-1/2 -translate-y-1/2`} />
        <span aria-hidden style={{ transform: `translate(calc(-50% + ${joy.x}px), calc(-50% + ${joy.y}px))` }}
          className="pointer-events-none absolute left-1/2 top-1/2 h-16 w-16 rounded-full border border-white/25 bg-gradient-to-b from-primary to-primary/70 shadow-[0_6px_16px_rgb(0_0_0/.45),inset_0_1px_0_rgb(255_255_255/.35)]" />
      </div>
      <div className="flex shrink-0 flex-col divide-y overflow-hidden rounded-2xl border bg-muted/50">
        <button type="button" aria-label="Yaqinlashtirish" {...zum(TEZLIK)}><Plus className="h-6 w-6" /></button>
        <button type="button" aria-label="Uzoqlashtirish" {...zum(-TEZLIK)}><Minus className="h-6 w-6" /></button>
      </div>
    </div>
  );
}
