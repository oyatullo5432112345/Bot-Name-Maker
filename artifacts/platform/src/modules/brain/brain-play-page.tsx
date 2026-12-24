// Aql o'yini sahifasi: qoida va darajalar → o'yin → natija → keyingi daraja
import { useState, type ComponentType } from "react";
import { Link, Redirect, useParams } from "wouter";
import { ArrowLeft, ArrowRight, Lock, RotateCcw, Star, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useAuth } from "@/lib/use-auth";
import { playSound } from "@/modules/games/game-sounds";
import { GAMES, LEVELS, type GameId, type GameInfo, type PlayProps, type Result } from "./games";
import { loadProgress, saveResult, summary } from "./progress";
import { MathGame } from "./math-game";
import { MemoryGame } from "./memory-game";
import { NumbersGame, RiddlesGame } from "./quiz-game";
import { SudokuGame } from "./sudoku-game";
import { WaterGame } from "./water-game";
import { WordsGame } from "./words-game";

const PLAY: Record<GameId, ComponentType<PlayProps>> = {
  hisob: MathGame, sonlar: NumbersGame, sudoku: SudokuGame, xotira: MemoryGame, sozlar: WordsGame, suv: WaterGame, zukko: RiddlesGame,
};

function Stars({ n, big }: { n: number; big?: boolean }) {
  return (
    <span className="inline-flex justify-center gap-0.5" aria-label={`${n} yulduz`}>
      {[1, 2, 3].map((k) => <Star key={k} className={`${big ? "h-12 w-12" : "h-3.5 w-3.5"} ${k <= n ? "fill-amber-400 text-amber-400" : "text-muted-foreground/40"}`} />)}
    </span>
  );
}

function ResultView({ game, level, result, record, best, onAgain, onNext, onLevels }: {
  game: GameInfo; level: number; result: Result; record: boolean; best: number; onAgain: () => void; onNext: () => void; onLevels: () => void;
}) {
  const passed = result.stars >= 1;
  return (
    <div className="space-y-5 rounded-3xl border bg-card p-5 text-center">
      <p className="text-sm font-semibold text-muted-foreground">{game.title}, {level}-daraja</p>
      <Stars n={result.stars} big />
      <div>
        <h2 className="text-2xl font-extrabold">{passed ? (result.stars === 3 ? "A'lo natija" : "Daraja o'tildi") : "Bu safar o'tilmadi"}</h2>
        {result.note && <p className="mt-1 text-sm text-muted-foreground">{result.note}</p>}
      </div>
      <dl className="divide-y rounded-2xl bg-secondary/60 px-4 text-sm">
        {[["Ball", String(result.score)] as const, ...result.facts, ["Eng yaxshi natija", record ? `${best} ball, yangi rekord` : best ? `${best} ball` : "hali yo'q"] as const].map(([k, v]) => (
          <div key={k} className="flex justify-between gap-3 py-2.5"><dt className="shrink-0 text-left text-muted-foreground">{k}</dt><dd className="text-right font-bold tabular-nums">{v}</dd></div>
        ))}
      </dl>
      <div className="space-y-2.5">
        {passed && level < LEVELS && <Button onClick={onNext} className="h-12 w-full rounded-xl font-bold">Keyingi daraja <ArrowRight className="h-5 w-5" /></Button>}
        <Button onClick={onAgain} variant={passed ? "secondary" : "default"} className="h-12 w-full rounded-xl font-bold"><RotateCcw className="h-5 w-5" /> Qayta o'ynash</Button>
        <Button onClick={onLevels} variant="ghost" className="h-11 w-full rounded-xl font-bold">Darajalar</Button>
      </div>
    </div>
  );
}

export default function BrainPlayPage() {
  const { game: id } = useParams<{ game: string }>();
  const game = GAMES.find((g) => g.id === id);
  return game ? <BrainGame key={game.id} game={game} /> : <Redirect to="/intellektual" />;
}

function BrainGame({ game }: { game: GameInfo }) {
  const { user } = useAuth();
  const login = user?.login ?? "";
  const [saved, setSaved] = useState(() => loadProgress(login));
  const info = summary(saved, game.id);
  const [level, setLevel] = useState(info.opened);
  const [round, setRound] = useState(0); // 0 — o'yin boshlanmagan
  const [end, setEnd] = useState<{ result: Result; record: boolean } | null>(null);
  const Play = PLAY[game.id], Icon = game.icon;

  const start = (n: number) => { setLevel(n); setEnd(null); setRound((r) => r + 1); window.scrollTo(0, 0); };
  const toLevels = () => { setRound(0); setEnd(null); setLevel(summary(loadProgress(login), game.id).opened); };
  const finish = (result: Result) => {
    const record = saveResult(login, game.id, level, result);
    setSaved(loadProgress(login));
    setEnd({ result, record });
    if (result.stars) playSound("win");
    window.scrollTo(0, 0);
  };

  if (round > 0) {
    return (
      <div className="mx-auto max-w-md space-y-4 pb-8">
        {end ? (
          <ResultView game={game} level={level} result={end.result} record={end.record} best={info.levels[level]?.score ?? 0}
            onAgain={() => start(level)} onNext={() => start(level + 1)} onLevels={toLevels} />
        ) : (
          <>
            <div className="flex items-center justify-between gap-2">
              <h1 className="text-lg font-extrabold leading-tight">{game.title}, <span className="whitespace-nowrap">{level}-daraja</span></h1>
              <Button variant="ghost" onClick={toLevels} className="h-11 shrink-0 rounded-xl px-2 font-bold"><X className="h-5 w-5" /> Chiqish</Button>
            </div>
            <Play key={round} level={level} onDone={finish} />
          </>
        )}
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-md space-y-5 pb-8">
      <Link href="/intellektual" className="inline-flex min-h-11 items-center gap-1.5 text-sm font-semibold text-muted-foreground hover:text-foreground"><ArrowLeft className="h-4 w-4" /> Intellektual o'yinlar</Link>
      <header className="flex items-center gap-3">
        <span className="flex h-14 w-14 shrink-0 items-center justify-center overflow-hidden rounded-2xl bg-[#12183a]">
          {game.image ? <img src={`${import.meta.env.BASE_URL}imagine/${game.image}.webp`} alt="" className="h-full w-full object-cover" /> : <Icon className="h-7 w-7" style={{ color: game.color }} />}
        </span>
        <div className="min-w-0">
          <h1 className="text-2xl font-extrabold tracking-tight">{game.title}</h1>
          <p className="text-sm text-muted-foreground">{info.passed} / {LEVELS} daraja, {info.stars} yulduz</p>
        </div>
      </header>
      <section>
        <h2 className="mb-2 font-bold">Daraja</h2>
        <div className="grid grid-cols-5 gap-2">
          {Array.from({ length: LEVELS }, (_, k) => k + 1).map((n) => {
            const open = n <= info.opened;
            return (
              <button key={n} disabled={!open} onClick={() => setLevel(n)} aria-pressed={n === level} aria-label={open ? `${n}-daraja` : `${n}-daraja yopiq`}
                className={`flex h-16 flex-col items-center justify-center gap-1 rounded-2xl border-2 font-extrabold transition active:scale-95 ${n === level ? "border-primary bg-primary/15" : open ? "bg-card" : "bg-secondary/40 text-muted-foreground"}`}>
                {n}{open ? <Stars n={info.levels[n]?.stars ?? 0} /> : <Lock className="h-3.5 w-3.5" />}
              </button>
            );
          })}
        </div>
        <p className="mt-3 text-sm"><b>{level}-daraja:</b> {game.level(level)}.{info.levels[level] && ` Eng yaxshi natija: ${info.levels[level]!.score} ball.`}</p>
        <Button onClick={() => start(level)} className="mt-3 h-13 min-h-12 w-full rounded-xl text-base font-bold">Boshlash</Button>
      </section>
      <section className="rounded-2xl border bg-card p-4">
        <h2 className="mb-2 font-bold">Qoidalar</h2>
        <ul className="list-disc space-y-1.5 pl-4 text-sm text-muted-foreground">
          {game.rules.map((r) => <li key={r}>{r}</li>)}
          <li>Kamida 1 yulduz olsangiz, keyingi daraja ochiladi. Bu o'yinda tanga berilmaydi va sarflanmaydi.</li>
          <li>Eng yaxshi natija shu qurilmada saqlanadi, uni faqat o'zingiz ko'rasiz.</li>
        </ul>
      </section>
    </div>
  );
}
