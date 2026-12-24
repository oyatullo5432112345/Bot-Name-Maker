// Mini sudoku: 4×4 va 6×6. Har jumboqning yechimi bitta (scripts/check-aql.mjs tekshiradi).
import { useState } from "react";
import { Eraser } from "lucide-react";
import { playSound } from "@/modules/games/game-sounds";
import data from "./data/sudoku.json";
import { mmss, starsByTime, type PlayProps } from "./games";
import { TopLine, useCountdown } from "./play-parts";
import { tosh } from "@/modules/games/rasm";

const BLOCK_H = 2;

export function SudokuGame({ level, onDone }: PlayProps) {
  const { olcham: n, daqiqa, jumboqlar } = data[level - 1]!;
  const [puzzle] = useState(() => jumboqlar[Math.floor(Math.random() * jumboqlar.length)]!);
  const [grid, setGrid] = useState(puzzle.boshlangich);
  const [sel, setSel] = useState(() => puzzle.boshlangich.indexOf(0));
  const [over, setOver] = useState(false);
  const total = daqiqa * 60, w = n / BLOCK_H;
  // bloklar orasida ingichka bo'sh yo'lak: "1fr 1fr 1px 1fr 1fr"
  const tracks = (size: number, one: string) => Array.from({ length: n / size }, () => `repeat(${size}, ${one})`).join(" 1px ");
  const row = (i: number) => Math.floor(i / n), col = (i: number) => i % n;
  const block = (i: number) => Math.floor(row(i) / BLOCK_H) * n + Math.floor(col(i) / w);
  const related = (a: number, b: number) => row(a) === row(b) || col(a) === col(b) || block(a) === block(b);
  const clash = (i: number) => grid[i] !== 0 && grid.some((v, k) => k !== i && v === grid[i] && related(i, k));

  const left = useCountdown(total, 0, !over, () => {
    setOver(true);
    onDone({ stars: 0, score: 0, facts: [["Bo'sh qolgan kataklar", String(grid.filter((v) => !v).length)]], note: "Vaqt tugadi." });
  });

  const put = (v: number) => {
    if (over || puzzle.boshlangich[sel]) return;
    const next = grid.map((x, i) => (i === sel ? v : x));
    setGrid(next);
    if (next.every((x, i) => x === puzzle.yechim[i])) {
      setOver(true);
      playSound("win");
      onDone({ stars: starsByTime(left, total), score: 50 + Math.round((left / total) * 50), facts: [["Sarflangan vaqt", mmss(total - left)], ["Qolgan vaqt", mmss(left)]] });
    } else playSound("click");
  };

  return (
    <div className="space-y-4">
      <TopLine left={left} total={total} info={`${grid.filter((v) => !v).length} ta bo'sh katak`} />
      <div className="mx-auto max-w-sm p-3" style={tosh("yogoch", 24)}>
      <div className="grid gap-1 rounded-xl bg-[#17123a] p-1.5 shadow-inner" style={{ gridTemplateColumns: tracks(w, "minmax(0, 1fr)"), gridTemplateRows: tracks(BLOCK_H, "auto") }}>
        {grid.map((v, i) => {
          const fixed = puzzle.boshlangich[i] !== 0;
          return (
            <button key={i} onClick={() => setSel(i)} style={{ ...(v ? tosh(fixed ? "oqtosh" : "kokt", 10) : {}), gridColumn: col(i) + Math.floor(col(i) / w) + 1, gridRow: row(i) + Math.floor(row(i) / BLOCK_H) + 1 }} aria-label={`${row(i) + 1}-qator, ${col(i) + 1}-ustun${v ? `: ${v}` : ", bo'sh"}`}
              className={`flex aspect-square touch-manipulation items-center justify-center rounded-lg text-2xl font-extrabold tabular-nums transition-colors
                ${v ? "" : sel >= 0 && related(i, sel) ? "bg-white/25" : "bg-white/10"} ${i === sel ? "ring-3 ring-amber-400" : ""}
                ${clash(i) ? (fixed ? "text-rose-600" : "bg-rose-600 text-rose-200 ring-3 ring-rose-500") : fixed ? "text-[#1c2140]" : "text-white"}`}>
              {v || ""}
            </button>
          );
        })}
      </div>
      </div>
      <div className="mx-auto grid max-w-sm gap-2" style={{ gridTemplateColumns: `repeat(${n === 6 ? 4 : 5}, 1fr)` }}>
        {Array.from({ length: n }, (_, k) => (
          <button key={k} onClick={() => put(k + 1)} style={tosh("kokt")} className="h-14 touch-manipulation text-2xl font-extrabold text-white transition active:translate-y-0.5 active:scale-95">{k + 1}</button>
        ))}
        <button onClick={() => put(0)} aria-label="Katakni tozalash" className={`flex min-h-12 touch-manipulation items-center justify-center gap-2 rounded-xl border bg-secondary text-sm font-bold transition active:scale-95 ${n === 6 ? "col-span-2" : ""}`}><Eraser className="h-5 w-5" />{n === 6 && " Tozalash"}</button>
      </div>
    </div>
  );
}
