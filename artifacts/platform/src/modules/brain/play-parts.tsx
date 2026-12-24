// O'yinlar uchun umumiy bo'laklar: sekundomer va yuqori qator
import { useEffect, useRef, useState } from "react";
import { Timer } from "lucide-react";
import { mmss } from "./games";

/** Orqaga sanaydigan sekundomer. running=false bo'lsa to'xtab turadi; id o'zgarsa boshidan boshlanadi. */
export function useCountdown(seconds: number, id: number, running: boolean, onEnd: () => void): number {
  const [left, setLeft] = useState(seconds);
  const leftRef = useRef(seconds);
  const end = useRef(onEnd);
  end.current = onEnd;
  const lastId = useRef(id);
  if (lastId.current !== id) { lastId.current = id; leftRef.current = seconds; }

  useEffect(() => {
    if (!running) return;
    const until = Date.now() + leftRef.current * 1000;
    setLeft(leftRef.current);
    const t = setInterval(() => {
      const l = Math.max(0, (until - Date.now()) / 1000);
      leftRef.current = l;
      setLeft(l);
      if (l <= 0) { clearInterval(t); end.current(); }
    }, 200);
    return () => clearInterval(t);
  }, [id, running]);

  return lastId.current === id ? Math.min(left, seconds) : seconds;
}

export function TopLine({ left, total, info, score }: { left?: number; total?: number; info: string; score?: string }) {
  const low = left !== undefined && left <= 10;
  return (
    <div className="space-y-2">
      <div className="flex items-center justify-between gap-2 text-sm font-bold tabular-nums">
        <span>{info}</span>
        {score && <span className="text-muted-foreground">{score}</span>}
        {left !== undefined && (
          <span className={`inline-flex items-center gap-1 ${low ? "text-rose-500" : ""}`} aria-label="Qolgan vaqt"><Timer className="h-4 w-4" /> {mmss(left)}</span>
        )}
      </div>
      {left !== undefined && total && (
        <div className="h-1.5 overflow-hidden rounded-full bg-secondary">
          <div className={`h-full rounded-full transition-[width] duration-200 ${low ? "bg-rose-500" : "bg-primary"}`} style={{ width: `${(left / total) * 100}%` }} />
        </div>
      )}
    </div>
  );
}
