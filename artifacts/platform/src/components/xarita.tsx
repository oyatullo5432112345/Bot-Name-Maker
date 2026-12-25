// Kichik xarita (OpenStreetMap). Kutubxonasiz: siljitish, kattalashtirish, belgilar. tanla berilsa markazdagi nina joyni bildiradi.
import { useEffect, useRef, useState } from "react";
import { MapPin, Minus, Plus } from "lucide-react";

export interface Nuqta { lat: number; lng: number }
export interface Belgi extends Nuqta { id: string | number; matn: string; tus?: string; bos?: () => void }

const T = 256, ENG_KAM = 7, ENG_KOP = 19;
export const TOSHLOQ: Nuqta = { lat: 40.477, lng: 71.768 };
const olam = (z: number) => T * 2 ** z;
const pikselga = ({ lat, lng }: Nuqta, z: number) => {
  const s = Math.sin((lat * Math.PI) / 180);
  return { x: ((lng + 180) / 360) * olam(z), y: (0.5 - Math.log((1 + s) / (1 - s)) / (4 * Math.PI)) * olam(z) };
};
const nuqtaga = (x: number, y: number, z: number): Nuqta => ({
  lng: (x / olam(z)) * 360 - 180, lat: (Math.atan(Math.sinh(Math.PI * (1 - (2 * y) / olam(z)))) * 180) / Math.PI,
});
/** Hamma belgi sig'adigan markaz va masshtab */
function sigdir(l: Nuqta[], en: number, boy: number): { m: Nuqta; z: number } {
  if (!l.length) return { m: TOSHLOQ, z: 12 };
  const lat = l.map((p) => p.lat), lng = l.map((p) => p.lng);
  const m = { lat: (Math.min(...lat) + Math.max(...lat)) / 2, lng: (Math.min(...lng) + Math.max(...lng)) / 2 };
  let z = l.length > 1 ? 17 : 16;
  for (; z > ENG_KAM; z--) {
    const p = l.map((q) => pikselga(q, z)), x = p.map((q) => q.x), y = p.map((q) => q.y);
    if (Math.max(...x) - Math.min(...x) < en - 90 && Math.max(...y) - Math.min(...y) < boy - 110) break;
  }
  return { m, z };
}

export function Xarita({ belgilar = [], markaz, tanla, doira, balandlik = 300, nom }: {
  belgilar?: Belgi[]; markaz?: Nuqta | null; tanla?: (p: Nuqta) => void; doira?: { joy: Nuqta; metr: number }; balandlik?: number; nom: string;
}) {
  const quti = useRef<HTMLDivElement>(null);
  const [en, setEn] = useState(0);
  const [korinish, setKorinish] = useState<{ m: Nuqta; z: number } | null>(null);
  const barmoqlar = useRef(new Map<number, { x: number; y: number }>());
  const oraliq = useRef(0);
  const kalit = markaz ? `${markaz.lat},${markaz.lng}` : belgilar.map((b) => `${b.lat},${b.lng}`).join(";");

  useEffect(() => {
    const el = quti.current!;
    const r = new ResizeObserver(() => setEn(el.clientWidth));
    r.observe(el);
    return () => r.disconnect();
  }, []);
  // Ichkaridan siljitilganda markaz o'zgarmaydi, tashqaridan yangi joy kelsa xarita o'sha yerga boradi
  useEffect(() => {
    if (!en) return;
    setKorinish((k) => (markaz ? { m: markaz, z: k && k.z > 14 ? k.z : tanla ? 17 : 16 } : sigdir(belgilar, en, balandlik)));
  }, [kalit, en > 0]); // eslint-disable-line react-hooks/exhaustive-deps

  const boshla = (v: { m: Nuqta; z: number }) => { setKorinish(v); tanla?.(v.m); };
  const sur = (dx: number, dy: number) => {
    if (!korinish) return;
    const c = pikselga(korinish.m, korinish.z);
    boshla({ ...korinish, m: nuqtaga(c.x - dx, c.y - dy, korinish.z) });
  };
  const masshtab = (d: number) => { if (korinish) boshla({ ...korinish, z: Math.min(ENG_KOP, Math.max(ENG_KAM, korinish.z + d)) }); };
  const uzoqlik = () => { const [a, b] = [...barmoqlar.current.values()]; return a && b ? Math.hypot(a.x - b.x, a.y - b.y) : 0; };

  const plitkalar: { k: string; src: string; x: number; y: number }[] = [];
  const joy = (p: Nuqta) => { const c = pikselga(korinish!.m, korinish!.z), q = pikselga(p, korinish!.z); return { left: q.x - c.x + en / 2, top: q.y - c.y + balandlik / 2 }; };
  if (korinish && en) {
    const { z } = korinish, c = pikselga(korinish.m, z), x0 = c.x - en / 2, y0 = c.y - balandlik / 2;
    for (let i = Math.floor(x0 / T); i * T < x0 + en; i++) for (let j = Math.floor(y0 / T); j * T < y0 + balandlik; j++) {
      plitkalar.push({ k: `${z}/${i}/${j}`, src: `https://tile.openstreetmap.org/${z}/${i}/${j}.png`, x: Math.round(i * T - x0), y: Math.round(j * T - y0) });
    }
  }
  const radius = doira && korinish ? doira.metr / ((156_543.03 * Math.cos((doira.joy.lat * Math.PI) / 180)) / 2 ** korinish.z) : 0;

  return (
    <div ref={quti} role="group" aria-label={nom} className="relative select-none overflow-hidden rounded-2xl border bg-muted" style={{ height: balandlik }}>
      <div className="absolute inset-0 cursor-grab touch-none active:cursor-grabbing"
        onPointerDown={(e) => { e.currentTarget.setPointerCapture(e.pointerId); barmoqlar.current.set(e.pointerId, { x: e.clientX, y: e.clientY }); oraliq.current = uzoqlik(); }}
        onPointerMove={(e) => {
          const o = barmoqlar.current.get(e.pointerId);
          if (!o) return;
          barmoqlar.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
          if (barmoqlar.current.size === 1) { sur(e.clientX - o.x, e.clientY - o.y); return; }
          const d = uzoqlik(), n = d / (oraliq.current || d);
          if (n > 1.5 || n < 0.67) { masshtab(n > 1 ? 1 : -1); oraliq.current = d; }
        }}
        onPointerUp={(e) => barmoqlar.current.delete(e.pointerId)} onPointerCancel={(e) => barmoqlar.current.delete(e.pointerId)}>
        <div className="dark:brightness-[.8]">
          {plitkalar.map((p) => <img key={p.k} src={p.src} alt="" draggable={false} width={T} height={T} className="pointer-events-none absolute max-w-none" style={{ left: p.x, top: p.y }} />)}
        </div>
        {doira && korinish && <span aria-hidden className="pointer-events-none absolute rounded-full border-2 border-blue-600 bg-blue-500/15" style={{ ...joy(doira.joy), width: radius * 2, height: radius * 2, transform: "translate(-50%,-50%)" }} />}
      </div>
      {korinish && belgilar.map((b) => {
        const uslub = "absolute z-10 -translate-x-1/2 -translate-y-full flex flex-col items-center text-white drop-shadow";
        const ichi = <><span className={`whitespace-nowrap rounded-lg px-2 py-1 text-xs font-bold leading-none ${b.tus ?? "bg-blue-700"}`}>{b.matn}</span><span className={`-mt-1 h-2.5 w-2.5 rotate-45 ${b.tus ?? "bg-blue-700"}`} /></>;
        return b.bos ? <button key={b.id} type="button" onClick={b.bos} style={joy(b)} className={`${uslub} min-h-9 justify-end cursor-pointer`}>{ichi}</button> : <span key={b.id} style={joy(b)} className={`${uslub} pointer-events-none`}>{ichi}</span>;
      })}
      {tanla && <MapPin aria-hidden className="pointer-events-none absolute left-1/2 top-1/2 h-11 w-11 -translate-x-1/2 -translate-y-[92%] fill-rose-600 text-white drop-shadow-lg" />}
      <div className="absolute right-2 top-2 z-20 flex flex-col overflow-hidden rounded-xl border bg-card text-foreground shadow">
        <button type="button" aria-label="Kattalashtirish" onClick={() => masshtab(1)} className="grid h-11 w-11 place-items-center hover:bg-muted"><Plus className="h-5 w-5" /></button>
        <button type="button" aria-label="Kichraytirish" onClick={() => masshtab(-1)} className="grid h-11 w-11 place-items-center border-t hover:bg-muted"><Minus className="h-5 w-5" /></button>
      </div>
      <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener noreferrer" className="absolute bottom-0 right-0 z-20 rounded-tl-lg bg-white/85 px-1.5 py-0.5 text-[11px] text-slate-800">© OpenStreetMap</a>
    </div>
  );
}

const TUGMA = "inline-flex min-h-11 flex-1 items-center justify-center gap-2 rounded-xl border bg-card px-3 text-sm font-semibold hover:bg-muted";
/** Joyni telefondagi xarita ilovasida ochadi. Nuqta bo'lmasa, nomi va manzili bilan qidiradi */
export function XaritadaOchish({ joy, matn = "" }: { joy: Nuqta | null; matn?: string }) {
  const q = encodeURIComponent(joy ? `${joy.lat},${joy.lng}` : matn);
  return (
    <div className="flex gap-2">
      <a className={TUGMA} target="_blank" rel="noopener noreferrer" href={`https://www.google.com/maps/search/?api=1&query=${q}`}><MapPin className="h-4 w-4 text-rose-600" /> Google Maps</a>
      <a className={TUGMA} target="_blank" rel="noopener noreferrer" href={joy ? `https://yandex.uz/maps/?pt=${joy.lng},${joy.lat}&z=17&l=map` : `https://yandex.uz/maps/?text=${q}`}><MapPin className="h-4 w-4 text-amber-500" /> Yandex</a>
    </div>
  );
}
export const uzunlikMatni = (m: number) => (m >= 1000 ? `${(m / 1000).toFixed(1)} km` : `${m} m`);
