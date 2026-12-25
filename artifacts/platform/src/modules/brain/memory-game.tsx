// Xotira kartalari: rasm juftlari yoki misol–javob juftlari
import { useEffect, useState } from "react";
import { playSound } from "@/modules/games/game-sounds";
import { MEMORY_LEVELS, memoryLimits, shuffle, type PlayProps } from "./games";
import { TopLine, useCountdown } from "./play-parts";
import { rasm } from "@/modules/games/rasm";

type Card = { pair: number; face: string; img?: string };

/** Rasmli juftlar: public/imagine/oyin/m-*.webp va ko'zi ojizlar uchun nomi */
const PICTURES: Record<string, string> = {
  keks: "keks", qoziqorin: "qo'ziqorin", sabzi: "sabzi", olma: "olma", qovoq: "qovoq", banan: "banan", mashina: "mashina", televizor: "televizor",
  taksi: "taksi", archa: "archa", choynak: "choynak", quloqchin: "quloqchin", osimlik: "xona o'simligi", mushuk: "mushukcha", apelsin: "apelsin", ayiqcha: "ayiqcha",
  ordak: "o'rdakcha", soat: "soat", kitob: "kitoblar", kaktus: "kaktus", guldon: "guldon", chiroq: "stol chirog'i",
};

function deal(pairs: number, math: boolean): Card[] {
  if (!math) return shuffle(shuffle(Object.entries(PICTURES)).slice(0, pairs).flatMap(([id, face], pair) => [{ pair, face, img: `m-${id}` }, { pair, face, img: `m-${id}` }]));
  const all: { a: number; b: number }[] = [];
  for (let a = 2; a <= 9; a++) for (let b = a; b <= 9; b++) all.push({ a, b });
  const used = new Set<number>(), cards: Card[] = [];
  for (const { a, b } of shuffle(all)) { // javoblar takrorlanmasin: har kartaning jufti bitta
    if (used.size === pairs || used.has(a * b)) continue;
    cards.push({ pair: used.size, face: `${a}×${b}` }, { pair: used.size, face: String(a * b) });
    used.add(a * b);
  }
  return shuffle(cards);
}

export function MemoryGame({ level, onDone }: PlayProps) {
  const { pairs, seconds, math } = MEMORY_LEVELS[level - 1]!;
  const [cards] = useState(() => deal(pairs, math));
  const [open, setOpen] = useState<number[]>([]);
  const [found, setFound] = useState<number[]>([]);
  const [moves, setMoves] = useState(0);
  const [over, setOver] = useState(false);

  const left = useCountdown(seconds, 0, !over, () => {
    setOver(true);
    onDone({ stars: 0, score: 0, facts: [["Topilgan juftlar", `${found.length} / ${pairs}`], ["Yurishlar", String(moves)]], note: "Vaqt tugadi." });
  });

  useEffect(() => { // juft bo'lmagan ikki karta biroz ko'rinib, yopiladi
    if (open.length < 2) return;
    const t = setTimeout(() => setOpen([]), 800);
    return () => clearTimeout(t);
  }, [open]);

  const flip = (i: number) => {
    if (over || open.includes(i) || found.includes(cards[i]!.pair)) return;
    if (open.length !== 1) { setOpen([i]); playSound("click"); return; }
    const m = moves + 1, pair = cards[i]!.pair;
    setMoves(m);
    if (cards[open[0]!]!.pair !== pair) { setOpen([open[0]!, i]); return; }
    const f = [...found, pair];
    setFound(f);
    setOpen([]);
    playSound("correct");
    if (f.length < pairs) return;
    setOver(true);
    const lim = memoryLimits(pairs);
    onDone({
      stars: m <= lim.three ? 3 : m <= lim.two ? 2 : 1, score: Math.max(pairs * 2, pairs * 10 - (m - pairs) * 2),
      facts: [["Yurishlar", String(m)], ["Juftlar", String(pairs)], ["Sarflangan vaqt", `${Math.round(seconds - left)} soniya`]],
    });
  };

  return (
    <div className="space-y-4">
      <TopLine left={left} total={seconds} info={`${found.length} / ${pairs} juft`} score={`${moves} yurish`} />
      <div className={`mx-auto grid max-w-md gap-2 ${pairs === 6 ? "grid-cols-3" : "grid-cols-4"}`}>
        {cards.map((c, i) => {
          const done = found.includes(c.pair), up = done || open.includes(i);
          return (
            <button key={i} onClick={() => flip(i)} data-pair={c.pair} aria-label={up ? c.face : "Yopiq karta"}
              className={`touch-manipulation transition [perspective:600px] active:scale-95 ${pairs > 8 ? "h-[4.75rem]" : "h-24"} ${done ? "opacity-70" : ""}`}>
              <span aria-hidden className={`relative block h-full transition-transform duration-300 [transform-style:preserve-3d] motion-reduce:transition-none ${up ? "[transform:rotateY(180deg)]" : ""}`}>
                <span className="absolute inset-0 [backface-visibility:hidden]" style={{ background: `url(${rasm("orqa")}) center / 100% 100%` }} />
                <span className={`absolute inset-0 flex items-center justify-center rounded-lg font-extrabold text-[#1c2140] [backface-visibility:hidden] [transform:rotateY(180deg)] ${math ? "text-xl tabular-nums" : "text-4xl"} ${done ? "ring-3 ring-emerald-500" : ""}`}
                  style={{ background: `url(${rasm("old")}) center / 100% 100%` }}>{c.img ? <img src={rasm(c.img)} alt="" className="h-full w-full rounded-lg object-cover ring-1 ring-inset ring-black/10" /> : c.face}</span>
              </span>
            </button>
          );
        })}
      </div>
    </div>
  );
}
