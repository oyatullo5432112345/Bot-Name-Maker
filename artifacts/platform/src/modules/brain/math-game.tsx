// Tez hisob: misolni ham, javobini ham kod hisoblaydi
import { useEffect, useRef, useState } from "react";
import { Check, Delete } from "lucide-react";
import { playSound } from "@/modules/games/game-sounds";
import { MATH_LEVELS, MATH_SECONDS, POINTS, type PlayProps } from "./games";
import { TopLine, useCountdown } from "./play-parts";
import { tosh } from "@/modules/games/rasm";

const r = (a: number, b: number) => a + Math.floor(Math.random() * (b - a + 1));
type Task = { text: string; answer: number };

const plus = (max: number): Task => { const s = r(5, max), a = r(1, s - 1); return { text: `${a} + ${s - a}`, answer: s }; };
const minus = (max: number): Task => { const a = r(4, max), b = r(1, a - 1); return { text: `${a} − ${b}`, answer: a - b }; };
const times = (a: number, b: number): Task => ({ text: `${a} × ${b}`, answer: a * b });
const divide = (): Task => { const a = r(2, 9), b = r(2, 9); return { text: `${a * b} : ${a}`, answer: b }; };
const twoStep = (): Task => {
  const a = r(2, 9), b = r(2, 9), c = r(2, 20);
  return a * b > c && r(0, 1) ? { text: `${a} × ${b} − ${c}`, answer: a * b - c } : { text: `${c} + ${a} × ${b}`, answer: c + a * b };
};
const brackets = (): Task => {
  const a = r(2, 9), b = r(1, 9), c = r(2, 9);
  return r(0, 1) ? { text: `(${a} + ${b}) × ${c}`, answer: (a + b) * c } : { text: `(${a + b} − ${b}) × ${c}`, answer: a * c };
};
const MAKE: (() => Task)[] = [
  () => plus(20), () => minus(20), () => (r(0, 1) ? plus(100) : minus(100)),
  () => times(r(2, 5), r(2, 9)), () => times(r(3, 9), r(3, 9)), divide,
  () => times(r(11, 29), r(2, 9)), twoStep, brackets,
  () => [twoStep, brackets, divide, () => times(r(11, 29), r(3, 9)), () => minus(200)][r(0, 4)]!(),
];

function nextTask(level: number, prev?: Task): Task {
  let t = MAKE[level - 1]!();
  while (t.text === prev?.text) t = MAKE[level - 1]!();
  return t;
}

export function MathGame({ level, onDone }: PlayProps) {
  const [task, setTask] = useState(() => nextTask(level));
  const [text, setText] = useState("");
  const [ok, setOk] = useState(0);
  const [bad, setBad] = useState(0);
  const [last, setLast] = useState<{ good: boolean; text: string } | null>(null);
  const need = MATH_LEVELS[level - 1]!.stars;

  const left = useCountdown(MATH_SECONDS, 0, true, () => onDone({
    stars: need.filter((n) => ok >= n).length, score: ok * POINTS,
    facts: [["To'g'ri javoblar", String(ok)], ["Xato javoblar", String(bad)]],
    note: ok < need[0] ? `1 yulduz uchun ${need[0]} ta to'g'ri javob kerak.` : undefined,
  }));

  const press = (k: string) => {
    if (left <= 0) return;
    if (k === "del") { setText((t) => t.slice(0, -1)); return; }
    if (k !== "ok") { setText((t) => (t.length < 4 ? t + k : t)); return; }
    if (!text) return;
    const good = Number(text) === task.answer;
    playSound(good ? "correct" : "wrong");
    if (good) setOk(ok + 1); else setBad(bad + 1);
    setLast({ good, text: `${task.text} = ${task.answer}` });
    setTask(nextTask(level, task));
    setText("");
  };
  const pressRef = useRef(press);
  pressRef.current = press;
  useEffect(() => { // kompyuterda klaviatura ham ishlaydi
    const on = (e: KeyboardEvent) => {
      const k = /^\d$/.test(e.key) ? e.key : e.key === "Backspace" ? "del" : e.key === "Enter" ? "ok" : null;
      if (k) { e.preventDefault(); pressRef.current(k); }
    };
    window.addEventListener("keydown", on);
    return () => window.removeEventListener("keydown", on);
  }, []);

  return (
    <div className="space-y-4">
      <TopLine left={left} total={MATH_SECONDS} info={`${ok} ta to'g'ri`} score={`${ok * POINTS} ball`} />
      <div className="rounded-2xl border-4 border-[#1d3f9e] bg-gradient-to-b from-[#0b2f2c] to-[#041513] p-5 text-center text-[#8dffdc] shadow-inner">
        <p className="text-3xl font-extrabold tabular-nums" data-task={task.text}>{task.text} = <span className="inline-block min-w-14 border-b-2 border-[#8dffdc]/60 text-white">{text || "\u00A0"}</span></p>
        <p className={`mt-3 h-5 text-sm font-semibold ${last?.good ? "text-emerald-300" : "text-rose-300"}`}>{last && (last.good ? `✓ ${last.text}` : `✗ To'g'risi: ${last.text}`)}</p>
      </div>
      <div className="grid grid-cols-3 gap-2">
        {["1", "2", "3", "4", "5", "6", "7", "8", "9", "del", "0", "ok"].map((k) => (
          <button key={k} onClick={() => press(k)} aria-label={k === "del" ? "O'chirish" : k === "ok" ? "Tasdiqlash" : k}
            style={tosh(k === "ok" ? "kokt" : "oqtosh")}
            className={`flex h-15 touch-manipulation items-center justify-center text-2xl font-extrabold transition active:translate-y-0.5 active:scale-95 ${k === "ok" ? "text-white" : "text-[#1c2140]"}`}>
            {k === "del" ? <Delete className="h-6 w-6" /> : k === "ok" ? <Check className="h-6 w-6" /> : k}
          </button>
        ))}
      </div>
    </div>
  );
}
