// So'z ustasi: aralash harflardan so'z tuzish. So'zlar manbasi: data/sozlar.json
import { useState } from "react";
import { Delete } from "lucide-react";
import { Button } from "@/components/ui/button";
import { playSound } from "@/modules/games/game-sounds";
import data from "./data/sozlar.json";
import { POINTS, SPEED_POINTS, WORD_COUNT, WORD_SECONDS, shuffle, starsByCorrect, type PlayProps } from "./games";
import { TopLine, useCountdown } from "./play-parts";
import { tosh } from "@/modules/games/rasm";

type Word = { soz: string; belgi: string; yana?: string[] };
const letters = (w: string) => w.match(/sh|ch|[og]'|./g) ?? [];

function deal(level: number) {
  return shuffle<Word>(data.darajalar[level - 1]!).slice(0, WORD_COUNT).map((w) => {
    const right = [w.soz, ...(w.yana ?? [])];
    let tiles = shuffle(letters(w.soz));
    while (right.includes(tiles.join(""))) tiles = shuffle(tiles);
    return { ...w, right, tiles };
  });
}

export function WordsGame({ level, onDone }: PlayProps) {
  const [list] = useState(() => deal(level));
  const [i, setI] = useState(0);
  const [used, setUsed] = useState<number[]>([]);
  const [state, setState] = useState<"play" | "right" | "missed">("play");
  const [ok, setOk] = useState(0);
  const [score, setScore] = useState(0);
  const [wrong, setWrong] = useState(false);
  const w = list[i]!;
  const left = useCountdown(WORD_SECONDS, i, state === "play", () => { setState("missed"); playSound("wrong"); });

  const add = (t: number) => {
    if (state !== "play" || used.includes(t)) return;
    const base = wrong ? [] : used, next = [...base, t];
    setWrong(false);
    setUsed(next);
    if (next.length < w.tiles.length) { playSound("click"); return; }
    if (w.right.includes(next.map((k) => w.tiles[k]).join(""))) {
      playSound("correct");
      setState("right");
      setOk(ok + 1);
      setScore(score + POINTS + Math.ceil((left / WORD_SECONDS) * SPEED_POINTS));
    } else { playSound("wrong"); setWrong(true); }
  };
  const back = () => { if (state !== "play") return; setUsed(wrong ? [] : used.slice(0, -1)); setWrong(false); };
  const next = () => {
    if (i + 1 < list.length) { setI(i + 1); setUsed([]); setWrong(false); setState("play"); return; }
    onDone({ stars: starsByCorrect(ok, list.length), score, facts: [["Topilgan so'zlar", `${ok} / ${list.length}`]] });
  };

  const shown = state === "missed" ? letters(w.soz) : used.map((k) => w.tiles[k]!);
  const size = w.tiles.length > 8 ? "h-10 min-w-8 text-lg" : "h-12 min-w-10 text-xl";
  return (
    <div className="space-y-5">
      <TopLine left={left} total={WORD_SECONDS} info={`${i + 1} / ${list.length}`} score={`${score} ball`} />
      <div className="rounded-2xl border bg-card p-4 text-center">
        <div className="text-6xl leading-tight" data-word={w.soz}>{w.belgi}</div>
        <div className="mt-3 flex min-h-12 flex-wrap justify-center gap-2" aria-live="polite">
          {w.tiles.map((_, k) => (
            <span key={k} style={{ ...(shown[k] ? tosh("yogoch", 10) : {}), animationDelay: `${k * 70}ms` }}
              className={`flex items-center justify-center rounded-xl px-1 font-extrabold text-[#4a2208] ${size} ${shown[k] ? "" : "border bg-secondary shadow-inner"} ${state === "right" ? "soz-sakra ring-3 ring-emerald-500" : wrong ? "soz-domino ring-3 ring-rose-500" : state === "missed" ? "ring-3 ring-rose-500" : ""}`}>{shown[k] ?? ""}</span>
          ))}
        </div>
        <p className="mt-2 h-5 text-sm font-semibold text-muted-foreground">
          {state === "right" ? "To'g'ri" : state === "missed" ? "To'g'ri javob shu" : wrong ? "Bunday emas, qayta tuzib ko'ring" : ""}
        </p>
      </div>
      {state === "play" ? (
        <>
          <div className="flex flex-wrap justify-center gap-2">
            {w.tiles.map((l, k) => (
              <button key={k} onClick={() => (wrong ? (setWrong(false), setUsed([k])) : add(k))} disabled={!wrong && used.includes(k)} style={tosh("yogoch")}
                className="flex h-14 min-w-14 touch-manipulation items-center justify-center px-2 text-2xl font-extrabold text-[#4a2208] transition active:translate-y-0.5 active:scale-95 disabled:opacity-25">{l}</button>
            ))}
          </div>
          <div className="grid grid-cols-2 gap-2.5">
            <Button variant="secondary" onClick={back} disabled={!used.length} className="h-12 rounded-xl font-bold"><Delete className="h-5 w-5" /> O'chirish</Button>
            <Button variant="outline" onClick={() => setState("missed")} className="h-12 rounded-xl font-bold">Bilmadim</Button>
          </div>
        </>
      ) : <Button onClick={next} className="h-12 w-full rounded-xl font-bold">{i + 1 < list.length ? "Keyingi so'z" : "Natijani ko'rish"}</Button>}
    </div>
  );
}
