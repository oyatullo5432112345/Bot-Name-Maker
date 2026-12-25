// Ochiq kitob: bitta yoki ikkita sahifa, haqiqiy qog'ozdek varaqlanadi
import { useEffect, useRef, useState, type ReactNode } from "react";
import type { Kitob } from "./pdf";

export type Rang = "oq" | "sepia" | "tun";
export const QOGOZ: Record<Rang, string> = { oq: "#ffffff", sepia: "#f3e7cf", tun: "#1b1b1f" };
const FILTR: Record<Rang, string | undefined> = { oq: undefined, sepia: "sepia(0.45) brightness(0.97)", tun: "invert(0.89) hue-rotate(180deg)" };
const DAVOM = 520;

interface Olcham { eni: number; boyi: number }

function Bet({ kitob, n, olcham, rang, ustida }: { kitob: Kitob; n: number; olcham: Olcham; rang: Rang; ustida?: ReactNode }) {
  const ref = useRef<HTMLCanvasElement>(null);
  const [xato, setXato] = useState(false);
  const piksel = Math.round(olcham.eni * Math.min(window.devicePixelRatio || 1, 2.5));
  const bor = n >= 1 && n <= kitob.sahifalar;
  useEffect(() => {
    if (!bor) return;
    let faol = true;
    setXato(false);
    kitob.chiz(n, piksel).then((c) => {
      const men = ref.current;
      if (!faol || !men) return;
      men.width = c.width; men.height = c.height;
      men.getContext("2d")!.drawImage(c, 0, 0);
    }, () => faol && setXato(true));
    return () => { faol = false; };
  }, [kitob, n, piksel, bor]);
  return (
    <div data-bet={bor ? n : undefined} className="relative h-full w-full overflow-hidden" style={{ background: QOGOZ[rang] }}>
      {bor && <canvas ref={ref} role="img" aria-label={`${n}-sahifa`} className="h-full w-full" style={{ filter: FILTR[rang] }} />}
      {bor && ustida}
      {xato && <p className="absolute inset-0 flex items-center justify-center p-6 text-center text-sm text-neutral-500">Sahifa ochilmadi</p>}
    </div>
  );
}

/** Kitob o'rtasidagi soya */
const Buklama = ({ chap }: { chap: boolean }) => (
  <span aria-hidden className="pointer-events-none absolute inset-y-0 w-10" style={chap
    ? { right: 0, background: "linear-gradient(to left, rgba(0,0,0,.22), transparent)" }
    : { left: 0, background: "linear-gradient(to right, rgba(0,0,0,.18), transparent)" }} />
);

/** `n` ochiq turgan birinchi sahifa. Juft ko'rinishda n doim toq emas: chapda n, o'ngda n+1 (muqova yolg'iz turadi) */
export function OchiqKitob({ kitob, n, juft, olcham, rang, ustida }: { kitob: Kitob; n: number; juft: boolean; olcham: Olcham; rang: Rang; ustida: (n: number) => ReactNode }) {
  const [eski, setEski] = useState(n);
  const [aylanish, setAylanish] = useState(false);
  const oldingi = useRef(n);

  // Qo'shni sahifalar oldindan chiziladi
  useEffect(() => {
    const piksel = Math.round(olcham.eni * Math.min(window.devicePixelRatio || 1, 2.5));
    const t = setTimeout(() => {
      for (const k of juft ? [n + 2, n + 3, n - 1, n - 2] : [n + 1, n - 1, n + 2]) if (k >= 1 && k <= kitob.sahifalar) kitob.chiz(k, piksel).catch(() => {});
    }, 150);
    return () => clearTimeout(t);
  }, [kitob, n, juft, olcham.eni]);

  useEffect(() => {
    if (oldingi.current === n) return;
    const qadam = Math.abs(oldingi.current - n);
    setEski(oldingi.current);
    oldingi.current = n;
    if (qadam > 2 || matchMedia("(prefers-reduced-motion: reduce)").matches) { setEski(n); return; }
    setAylanish(true);
    const t = setTimeout(() => { setAylanish(false); setEski(n); }, DAVOM);
    return () => { clearTimeout(t); setAylanish(false); };
  }, [n]);

  const oldinga = n > eski;
  const bet = (k: number) => <Bet key={k} kitob={kitob} n={k} olcham={olcham} rang={rang} ustida={ustida(k)} />;
  const orqa = "absolute inset-0 [backface-visibility:hidden]";
  const varaq = (old: number, ort: number | null, kelib: string) => (
    <div className="absolute inset-y-0 right-0 z-10 [transform-style:preserve-3d]" style={{ width: olcham.eni, transformOrigin: "left center", animation: `${kelib} ${DAVOM}ms cubic-bezier(.45,.05,.35,1) both` }}>
      <div className={orqa}>{bet(old)}</div>
      <div className={orqa} style={{ transform: "rotateY(180deg)", background: QOGOZ[rang] }}>{ort !== null && bet(ort)}</div>
      <span aria-hidden className="absolute inset-0 bg-gradient-to-r from-black/25 to-transparent" style={{ animation: `varaq-soya ${DAVOM}ms ease both` }} />
    </div>
  );

  return (
    <div className="relative [perspective:2200px]" style={{ width: olcham.eni * (juft ? 2 : 1), height: olcham.boyi }}>
      <style>{"@keyframes varaq-old{from{transform:rotateY(0)}to{transform:rotateY(-180deg)}}@keyframes varaq-ort{from{transform:rotateY(-180deg)}to{transform:rotateY(0)}}@keyframes varaq-soya{0%,100%{opacity:0}50%{opacity:1}}"}</style>
      {juft ? (
        <div className="flex h-full shadow-2xl">
          <div className="relative h-full" style={{ width: olcham.eni }}>{bet(aylanish && oldinga ? eski : n)}<Buklama chap /></div>
          <div className="relative h-full" style={{ width: olcham.eni }}>{bet(aylanish && !oldinga ? eski + 1 : n + 1)}<Buklama chap={false} /></div>
        </div>
      ) : (
        <div className="relative h-full shadow-2xl">{bet(aylanish && !oldinga ? eski : n)}</div>
      )}
      {aylanish && (oldinga ? varaq(juft ? eski + 1 : eski, juft ? n : null, "varaq-old") : varaq(juft ? n + 1 : n, juft ? eski : null, "varaq-ort"))}
    </div>
  );
}
