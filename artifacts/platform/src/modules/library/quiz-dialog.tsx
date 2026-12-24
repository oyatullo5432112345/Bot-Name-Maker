// Kitob bo'yicha test: yarmidan ko'pi to'g'ri bo'lsa, keyingi kitob ochiladi
import { useState } from "react";
import { useToast } from "@/hooks/use-toast";
import { api } from "@/lib/face";
import { ASOSIY, Bosh, Pending, Shell, useLoad, type Book } from "./library-shared";
import { useBandlik } from "@/lib/yangilanish";

interface QuizQ { i: number; q: string; options: string[] }

export function QuizDialog({ book, onClose, onDone }: { book: Book; onClose: () => void; onDone: () => void }) {
  const { toast } = useToast();
  const { data, error } = useLoad<{ questions: QuizQ[] }>(`/elib/quiz/${book.id}`);
  const qs = data?.questions;
  const [ans, setAns] = useState<Record<number, number>>({});
  const [busy, setBusy] = useState(false);
  const [result, setResult] = useState<{ score: number; total: number; passed: boolean; reward: number } | null>(null);

  const submit = async () => {
    if (!qs) return;
    const answers = qs.map((q) => ans[q.i] ?? -1);
    setBusy(true);
    try { const r = await api<{ score: number; total: number; passed: boolean; reward: number }>("/elib/quiz", { method: "POST", body: JSON.stringify({ book_id: book.id, answers }) }); setResult(r); if (r.reward > 0) toast({ title: `+${r.reward} 🪙`, description: "Kitobxonlik mukofoti!" }); }
    catch (e) { toast({ variant: "destructive", title: "Bo'lmadi", description: (e as Error).message }); }
    finally { setBusy(false); }
  };

  const soni = Object.keys(ans).length;
  useBandlik(soni > 0 && !result);
  return (
    <Shell title={`Test: ${book.title}`} onClose={result ? onDone : onClose} wide>
      {!qs ? <Pending error={error} /> : result ? (
        <div className="space-y-3 text-center">
          <p className="text-5xl">{result.passed ? "🎉" : "📖"}</p>
          <p className="text-3xl font-extrabold tabular-nums">{result.score} / {result.total}</p>
          <p className={result.passed ? "font-semibold text-emerald-700 dark:text-emerald-300" : "text-muted-foreground"}>
            {result.passed ? "Tabriklaymiz, testdan o'tdingiz! Keyingi kitob ochildi." : `Kamida ${book.pass_score} ta to'g'ri javob kerak. Kitobni qayta o'qib, yana urinib ko'ring.`}
          </p>
          <button onClick={onDone} className={`${ASOSIY} w-full`}>Yopish</button>
        </div>
      ) : qs.length === 0 ? <Bosh>Bu kitobda test yo'q.</Bosh> : (
        <div className="space-y-5">
          {qs.map((q, n) => (
            <fieldset key={q.i} className="min-w-0 space-y-2">
              <legend className="mb-2 break-words font-semibold leading-snug">{n + 1}. {q.q}</legend>
              {q.options.map((o, oi) => {
                const on = ans[q.i] === oi;
                return (
                  <button key={oi} onClick={() => setAns({ ...ans, [q.i]: oi })} aria-pressed={on}
                    className={`flex min-h-11 w-full items-center gap-3 rounded-xl border px-3 py-2 text-left text-sm ${on ? "border-primary bg-primary/10 font-semibold" : "bg-background hover:bg-muted"}`}>
                    <span className={`flex h-6 w-6 shrink-0 items-center justify-center rounded-full border text-xs font-bold ${on ? "border-primary bg-primary text-primary-foreground" : "text-muted-foreground"}`}>{"ABCDEFGH"[oi]}</span>
                    <span className="min-w-0 break-words">{o}</span>
                  </button>
                );
              })}
            </fieldset>
          ))}
          <button onClick={() => void submit()} disabled={busy || soni < qs.length} className={`${ASOSIY} w-full`}>
            {busy ? "Tekshirilmoqda" : `Testni topshirish (${soni}/${qs.length})`}
          </button>
        </div>
      )}
    </Shell>
  );
}
