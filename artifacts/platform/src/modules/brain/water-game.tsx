// Suv o'lchash: idishni bosib tanlanadi, boshqasi bosilsa suv quyiladi. Eng kam harakat soni faylda, tekshiruvi check-aql.mjs da.
import { useState } from "react";
import { Undo2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { playSound } from "@/modules/games/game-sounds";
import data from "./data/suv.json";
import { WATER_TWO_STAR_EXTRA, type PlayProps } from "./games";
import { TopLine } from "./play-parts";

const img = (name: string) => `url(${import.meta.env.BASE_URL}imagine/${name}.webp)`;
// Blender'da chizilgan rasm (scripts/blender/suv-idish.py): 328 px kenglik ekranda 72 px. Pastdagi sonlar shu rasmdan o'lchangan.
const K = 72 / 328;
const RIM = 40 * K, FLOOR = 73 * K, BASE = 37 * K, RY = 36.6 * K;
const FULL = 0.88; // to'la idishda ham suv labidan sal past turadi
const TALLEST = 165; // eng katta idishdagi to'la suvning balandligi

/** Shisha idish: suv balandligi litrga mutanosib, hamma idish eni bir xil. Rasmning faqat o'rtasi cho'ziladi. */
function Jar({ cap, value, max }: { cap: number; value: number; max: number }) {
  const unit = TALLEST / max, height = (cap * unit) / FULL + RIM + FLOOR;
  return (
    <span className="relative block w-[72px]" style={{ height }} aria-hidden>
      <span className="absolute transition-[height,opacity] duration-500 ease-out"
        style={{ left: 12 * K, right: 12 * K, bottom: BASE, height: value * unit + RY * 2, opacity: value ? 1 : 0, borderStyle: "solid", borderWidth: 0,
          borderImage: `${img("suv-suv")} 84 0 44 0 fill / ${84 * K}px 0 ${44 * K}px 0 stretch` }} />
      <span className="absolute inset-0" style={{ borderStyle: "solid", borderWidth: 0, borderImage: `${img("suv-idish")} 100 0 115 0 fill / ${100 * K}px 0 ${115 * K}px 0 stretch` }} />
      {Array.from({ length: cap }, (_, k) => (
        <span key={k} className="absolute left-1/2 h-px w-3 -translate-x-1/2 bg-white/80 shadow-[0_1px_1px_rgba(0,0,0,.5)]" style={{ bottom: FLOOR - RY + (k + 1) * unit }} />
      ))}
    </span>
  );
}

export function WaterGame({ level, onDone }: PlayProps) {
  const p = data[level - 1]!;
  const [history, setHistory] = useState<number[][]>([p.boshlangich ?? p.idish.map(() => 0)]);
  const [moves, setMoves] = useState(0);
  const [sel, setSel] = useState<number | null>(null);
  const [over, setOver] = useState(false);
  const now = history.at(-1)!, max = Math.max(...p.idish);

  const go = (next: number[]) => {
    if (over || String(next) === String(now)) return;
    const m = moves + 1;
    setMoves(m); setHistory([...history, next]); setSel(null);
    if (!next.includes(p.maqsad)) { playSound("click"); return; }
    setOver(true);
    playSound("win");
    const extra = m - p.engKam;
    // Oxirgi harakat ko'rinsin, keyin natija chiqadi
    setTimeout(() => onDone({
      stars: extra <= 0 ? 3 : extra <= WATER_TWO_STAR_EXTRA ? 2 : 1, score: Math.max(10, 100 - extra * 10),
      facts: [["Harakatlar", String(m)], ["Eng kami", String(p.engKam)]],
    }), 900);
  };
  const tap = (i: number) => {
    if (sel === null || sel === i) { setSel(sel === i ? null : i); return; }
    const m = Math.min(now[sel]!, p.idish[i]! - now[i]!);
    if (m === 0) { setSel(i); return; }
    go(now.map((v, k) => (k === sel ? v - m : k === i ? v + m : v)));
  };

  return (
    <div className="space-y-4">
      <TopLine info={`Kerak: ${p.maqsad} litr`} score={`${moves} harakat`} />
      <div className="flex items-end justify-center gap-3 rounded-2xl border bg-gradient-to-b from-[#1b2550] to-[#0d1330] px-3 pb-4 pt-5 text-white">
        {p.idish.map((cap, i) => (
          <button key={i} onClick={() => tap(i)} aria-label={`${cap} litrli idish, ichida ${now[i]} litr`} aria-pressed={sel === i}
            className={`flex w-24 touch-manipulation flex-col items-center gap-2 rounded-2xl p-1.5 transition ${sel === i ? "bg-primary/15 ring-2 ring-primary" : ""}`}>
            <span className="text-lg font-extrabold tabular-nums">{now[i]} litr</span>
            <Jar cap={cap} value={now[i]!} max={max} />
            <span className="text-xs font-semibold text-white/70">{cap} litrli</span>
          </button>
        ))}
      </div>
      <p className="min-h-10 text-center text-sm text-muted-foreground">{sel === null ? "Idishni tanlang" : `${p.idish[sel]} litrli idish tanlandi. ${p.jomrak ? "To'ldiring, bo'shating yoki quyish" : "Quyish"} uchun boshqa idishni bosing`}</p>
      {p.jomrak && (
        <div className="grid grid-cols-2 gap-2.5">
          <Button disabled={over || sel === null || now[sel] === p.idish[sel]} onClick={() => go(now.map((v, k) => (k === sel ? p.idish[k]! : v)))} className="h-12 rounded-xl font-bold">To'ldirish</Button>
          <Button variant="secondary" disabled={over || sel === null || !now[sel]} onClick={() => go(now.map((v, k) => (k === sel ? 0 : v)))} className="h-12 rounded-xl font-bold">Bo'shatish</Button>
        </div>
      )}
      <Button variant="outline" disabled={over || history.length < 2} onClick={() => { setHistory(history.slice(0, -1)); setMoves(moves - 1); setSel(null); }} className="h-12 w-full rounded-xl font-bold"><Undo2 className="h-5 w-5" /> Bir harakat orqaga</Button>
    </div>
  );
}
