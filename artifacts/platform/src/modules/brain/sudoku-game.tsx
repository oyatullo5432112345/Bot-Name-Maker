// Mini sudoku: 4×4 va 6×6. Har jumboqning yechimi bitta (scripts/check-aql.mjs tekshiradi).
import { useState } from "react";
import { Eraser } from "lucide-react";
import { playSound } from "@/modules/games/game-sounds";
import data from "./data/sudoku.json";
import { mmss, starsByTime, type PlayProps } from "./games";
import { TopLine, useCountdown } from "./play-parts";

const BLOCK_H = 2;

export function SudokuGame({ level, onDone }: PlayProps) {
  const { olcham: n, daqiqa, jumboqlar } = data[level - 1]!;
  const [puzzle] = useState(() => jumboqlar[Math.floor(Math.random() * jumboqlar.length)]!);
  const [grid, setGrid] = useState(puzzle.boshlangich);
  const [sel, setSel] = useState(() => puzzle.boshlangich.indexOf(0));
  const [over, setOver] = useState(false);
  const total = daqiqa * 60, w = n / BLOCK_H;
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
      <div className="mx-auto grid max-w-sm overflow-hidden rounded-2xl border-2 border-foreground/40 bg-card" style={{ gridTemplateColumns: `repeat(${n}, 1fr)` }}>
        {grid.map((v, i) => {
          const fixed = puzzle.boshlangich[i] !== 0;
          return (
            <button key={i} onClick={() => setSel(i)} aria-label={`${row(i) + 1}-qator, ${col(i) + 1}-ustun${v ? `: ${v}` : ", bo'sh"}`}
              className={`flex aspect-square touch-manipulation items-center justify-center border-border text-xl font-extrabold tabular-nums
                ${col(i) < n - 1 ? ((col(i) + 1) % w ? "border-r" : "border-r-2 !border-r-foreground/40") : ""} ${row(i) < n - 1 ? ((row(i) + 1) % BLOCK_H ? "border-b" : "border-b-2 !border-b-foreground/40") : ""}
                ${i === sel ? "bg-primary/30" : sel >= 0 && related(i, sel) ? "bg-primary/10" : ""} ${clash(i) ? "text-rose-500" : fixed ? "" : "text-primary"}`}>
              {v || ""}
            </button>
          );
        })}
      </div>
      <div className="mx-auto grid max-w-sm gap-2" style={{ gridTemplateColumns: `repeat(${n === 6 ? 4 : 5}, 1fr)` }}>
        {Array.from({ length: n }, (_, k) => (
          <button key={k} onClick={() => put(k + 1)} className="h-13 min-h-12 touch-manipulation rounded-xl border bg-card text-xl font-extrabold transition active:scale-95">{k + 1}</button>
        ))}
        <button onClick={() => put(0)} aria-label="Katakni tozalash" className={`flex min-h-12 touch-manipulation items-center justify-center gap-2 rounded-xl border bg-secondary text-sm font-bold transition active:scale-95 ${n === 6 ? "col-span-2" : ""}`}><Eraser className="h-5 w-5" />{n === 6 && " Tozalash"}</button>
      </div>
    </div>
  );
}
