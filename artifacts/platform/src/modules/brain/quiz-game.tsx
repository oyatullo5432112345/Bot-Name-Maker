// Variantli savollar o'yini: "Sonlar siri" va "Zukko savollar"
import { useState } from "react";
import { Check, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { playSound } from "@/modules/games/game-sounds";
import sonlar from "./data/sonlar.json";
import zukko from "./data/zukko.json";
import { POINTS, QUIZ_COUNT, QUIZ_SECONDS, SPEED_POINTS, shuffle, starsByCorrect, type PlayProps } from "./games";
import { TopLine, useCountdown } from "./play-parts";

type Question = { seq?: number[]; text: string; options: string[]; correct: number; why: string };

const numbers = (level: number): Question[] => shuffle(sonlar[level - 1]!).slice(0, QUIZ_COUNT)
  .map((q) => ({ seq: q.qator, text: "Keyingi son qaysi?", options: q.variantlar.map(String), correct: q.togri, why: q.izoh }));

// Tekshirilmagan savollar o'yinda ko'rsatilmaydi
const riddles = (level: number): Question[] => shuffle(zukko.filter((q) => q.daraja === level && q.holat === "tekshirilgan")).slice(0, QUIZ_COUNT)
  .map((q) => ({ text: q.savol, options: q.variantlar, correct: q.togri, why: q.izoh }));

function Quiz({ make, onDone }: { make: () => Question[]; onDone: PlayProps["onDone"] }) {
  const [list] = useState(make);
  const [i, setI] = useState(0);
  const [picked, setPicked] = useState<number | null>(null); // -1: vaqt tugadi
  const [ok, setOk] = useState(0);
  const [score, setScore] = useState(0);
  const q = list[i]!;
  const left = useCountdown(QUIZ_SECONDS, i, picked === null, () => answer(-1));

  function answer(n: number) {
    if (picked !== null) return;
    setPicked(n);
    if (n === q.correct) {
      playSound("correct");
      setOk(ok + 1);
      setScore(score + POINTS + Math.ceil((left / QUIZ_SECONDS) * SPEED_POINTS));
    } else playSound("wrong");
  }
  function next() {
    if (i + 1 < list.length) { setI(i + 1); setPicked(null); return; }
    onDone({ stars: starsByCorrect(ok, list.length), score, facts: [["To'g'ri javoblar", `${ok} / ${list.length}`]] });
  }

  return (
    <div className="space-y-5">
      <TopLine left={left} total={QUIZ_SECONDS} info={`${i + 1} / ${list.length}`} score={`${score} ball`} />
      <div className="rounded-2xl border bg-card p-4">
        {q.seq && (
          <div className="mb-3 flex flex-wrap gap-1.5">
            {[...q.seq, "?"].map((n, k) => (
              <span key={k} className={`flex h-10 min-w-10 items-center justify-center rounded-lg px-1.5 text-lg font-extrabold tabular-nums ${n === "?" ? "bg-primary text-primary-foreground" : "bg-secondary"}`}>{n}</span>
            ))}
          </div>
        )}
        <p className="text-lg font-bold leading-snug">{q.text}</p>
      </div>
      <div className={`grid gap-2.5 ${q.options.every((o) => o.length <= 12) ? "grid-cols-2" : ""}`}>
        {q.options.map((o, n) => {
          const right = picked !== null && n === q.correct, wrong = picked === n && !right;
          return (
            <button key={n} onClick={() => answer(n)} disabled={picked !== null}
              className={`flex min-h-14 items-center justify-center gap-2 rounded-2xl border-2 px-3 py-2 font-bold transition active:scale-95 ${right ? "border-emerald-500 bg-emerald-500/15" : wrong ? "border-rose-500 bg-rose-500/15" : "bg-card hover:border-primary/50"}`}>
              {right && <Check className="h-5 w-5 shrink-0 text-emerald-500" />}{wrong && <X className="h-5 w-5 shrink-0 text-rose-500" />} {o}
            </button>
          );
        })}
      </div>
      {picked !== null && (
        <div className="space-y-3">
          <p className="text-sm text-muted-foreground">
            <b className="text-foreground">{picked === q.correct ? "To'g'ri." : picked === -1 ? "Vaqt tugadi." : "Xato."}</b> {q.why}.
          </p>
          <Button onClick={next} className="h-12 w-full rounded-xl font-bold">{i + 1 < list.length ? "Keyingi savol" : "Natijani ko'rish"}</Button>
        </div>
      )}
    </div>
  );
}

export const NumbersGame = ({ level, onDone }: PlayProps) => <Quiz make={() => numbers(level)} onDone={onDone} />;
export const RiddlesGame = ({ level, onDone }: PlayProps) => <Quiz make={() => riddles(level)} onDone={onDone} />;
