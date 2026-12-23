// Kitob bo'yicha test: yarmidan ko'pi to'g'ri bo'lsa, keyingi kitob ochiladi
import { useState } from "react";
import { useToast } from "@/hooks/use-toast";
import { api } from "@/lib/face";
import { CREAM, GOLD, Pending, Shell, TEAL, btn, useLoad, type Book } from "./library-shared";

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

  return (
    <Shell title={`Test — ${book.title}`} onClose={result ? onDone : onClose} wide>
      {!qs ? <Pending error={error} />
        : result ? (
          <div style={{ textAlign: "center", padding: "10px 0" }}>
            <div style={{ fontSize: 44 }}>{result.passed ? "🎉" : "📖"}</div>
            <div style={{ fontSize: 22, fontWeight: 800, marginTop: 6 }}>{result.score} / {result.total}</div>
            <p style={{ color: result.passed ? TEAL : "rgba(243,238,226,0.7)", fontWeight: 600, marginTop: 4 }}>
              {result.passed ? "Tabriklaymiz — testdan o'tdingiz! Keyingi kitob ochildi." : `Kamida ${book.pass_score} ta to'g'ri javob kerak. Kitobni qayta o'qib, yana urinib ko'ring.`}
            </p>
            <button onClick={onDone} style={{ ...btn(`linear-gradient(135deg, ${TEAL}, ${GOLD})`), marginTop: 14, width: "100%" }}>Yopish</button>
          </div>
        ) : qs.length === 0 ? <p style={{ textAlign: "center", color: "rgba(243,238,226,0.6)" }}>Bu kitobda test yo'q.</p>
        : (
          <div style={{ display: "flex", flexDirection: "column", gap: 14 }}>
            {qs.map((q, n) => (
              <div key={q.i}>
                <div style={{ fontSize: 14, fontWeight: 600, marginBottom: 6 }}>{n + 1}. {q.q}</div>
                <div style={{ display: "flex", flexDirection: "column", gap: 6 }}>
                  {q.options.map((o, oi) => {
                    const on = ans[q.i] === oi;
                    return <button key={oi} onClick={() => setAns({ ...ans, [q.i]: oi })} style={{ textAlign: "left", borderRadius: 10, padding: "8px 12px", fontSize: 13, cursor: "pointer", color: CREAM, background: on ? `${GOLD}22` : "rgba(0,0,0,0.25)", border: on ? `2px solid ${GOLD}` : "1px solid rgba(255,255,255,0.1)" }}>{o}</button>;
                  })}
                </div>
              </div>
            ))}
            <button onClick={() => void submit()} disabled={busy || Object.keys(ans).length < qs.length} style={{ ...btn(`linear-gradient(135deg, ${GOLD}, #D97706)`), width: "100%", opacity: Object.keys(ans).length < qs.length ? 0.5 : 1 }}>
              {busy ? "…" : `Testni topshirish (${Object.keys(ans).length}/${qs.length})`}
            </button>
          </div>
        )}
    </Shell>
  );
}
