// Yangi yil sovg'asi: 31-dekabrgacha sanoq, keyin 3 qutidan birini ochish va yil yakuni
import { useEffect, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Loader2 } from "lucide-react";
import { useToast } from "@/hooks/use-toast";
import { useAuth } from "@/lib/use-auth";
import { api } from "@/lib/face";
import { uzToday } from "@/lib/uz-date";

interface Recap { grades: number; average: number | null; books: number; days: number; coins: number }
export interface Gift { year: number; open: boolean; opens_at: string; amount: number | null; recap: Recap | null }

const box = "rounded-3xl border border-white/10 bg-[#0d1834]/75 p-6 text-center backdrop-blur-md";

export function NewYearGift() {
  const { user } = useAuth();
  if (user?.role !== "student") {
    return (
      <div className={box}>
        <div className="text-5xl">🎁</div>
        <h3 className="mt-3 text-lg font-bold">Yangi yil sovg'asi</h3>
        <p className="mx-auto mt-1 max-w-sm text-sm text-slate-300">
          Sovg'a 31-dekabrda ochiladi. O'sha kuni har o'quvchi uchta qutidan bittasini ochadi: 30, 50 yoki 100 tanga va "qor" ramkasi.
        </p>
      </div>
    );
  }
  return <StudentGift recap />;
}

const SHOWN_KEY = "talim_gift_anim";
/** Qutilar kunda bir marta silkinadi: sahifaga qayta kirganda takrorlanmaydi */
function firstToday(): boolean {
  try {
    if (localStorage.getItem(SHOWN_KEY) === uzToday()) return false;
    localStorage.setItem(SHOWN_KEY, uzToday());
  } catch { /* brauzer xotirasi yopiq */ }
  return true;
}
const SHAKE = `@keyframes gift-shake{0%,100%{transform:rotate(0)}15%,45%{transform:rotate(-9deg) scale(1.06)}30%,60%{transform:rotate(9deg) scale(1.06)}}
.gift-shake{animation:gift-shake .9s ease-in-out 3}@media(prefers-reduced-motion:reduce){.gift-shake{animation:none}}`;

/** recap — yil yakuni ham ko'rsatilsinmi (Reyting sahifasida) */
export function StudentGift({ recap = false }: { recap?: boolean }) {
  const { toast } = useToast();
  const qc = useQueryClient();
  const { data: gift, error } = useQuery<Gift>({ queryKey: ["tanga-gift"], queryFn: () => api("/tanga/gift") });
  const ready = !!gift?.open && gift.amount === null;
  const [shake, setShake] = useState(false);
  useEffect(() => { if (ready) setShake(firstToday()); }, [ready]);
  const [picked, setPicked] = useState<number | null>(null);
  const open = useMutation({
    mutationFn: () => api<{ amount: number }>("/tanga/gift/open", { method: "POST" }),
    onSuccess: () => { for (const key of ["tanga-my", "tanga-layout", "tanga-shop", "tanga-leaderboard"]) void qc.invalidateQueries({ queryKey: [key] }); },
    onError: (e: Error) => { setPicked(null); toast({ variant: "destructive", title: e.message }); },
    onSettled: () => qc.invalidateQueries({ queryKey: ["tanga-gift"] }),
  });

  if (error) return <div className={box}>{error.message}</div>;
  if (!gift) return <div className={box}><Loader2 className="mx-auto h-7 w-7 animate-spin text-sky-300" /></div>;
  if (!gift.open && gift.amount === null) return <Countdown gift={gift} onDone={() => void qc.invalidateQueries({ queryKey: ["tanga-gift"] })} />;

  return (
    <div className="space-y-4">
      <div className={box}>
        {gift.amount === null ? (
          <>
            <h3 className="text-xl font-extrabold">Yangi {gift.year}-yil muborak!</h3>
            <p className="mt-1 text-sm text-slate-300">Bitta qutini tanlang. Ichida 30, 50 yoki 100 tanga bor.</p>
            <style>{SHAKE}</style>
            <div className="mx-auto mt-5 grid max-w-md grid-cols-3 gap-3">
              {["🎁", "🎄", "⛄"].map((icon, i) => (
                <button key={icon} aria-label={`${i + 1}-quti`} disabled={open.isPending} onClick={() => { setPicked(i); open.mutate(); }}
                  className={`flex aspect-square items-center justify-center rounded-2xl border border-sky-300/40 bg-sky-500/15 text-5xl transition-transform hover:scale-105 disabled:opacity-60 ${shake ? "gift-shake" : ""}`}>
                  {open.isPending && picked === i ? <Loader2 className="h-8 w-8 animate-spin" /> : icon}
                </button>
              ))}
            </div>
          </>
        ) : (
          <>
            <div className="text-5xl">🎉</div>
            <h3 className="mt-2 text-3xl font-black text-amber-300">+{gift.amount} 🪙</h3>
            <p className="mt-1 text-sm text-slate-200">Sovg'angiz balansingizga qo'shildi. Do'kondan ramka olmagan bo'lsangiz, "qor" ramkasi ham berildi.</p>
          </>
        )}
      </div>
      {recap && gift.recap && <YearRecap year={gift.year - 1} recap={gift.recap} />}
    </div>
  );
}

function Countdown({ gift, onDone }: { gift: Gift; onDone: () => void }) {
  const [left, setLeft] = useState(() => Date.parse(gift.opens_at) - Date.now());
  useEffect(() => {
    const timer = setInterval(() => setLeft(Date.parse(gift.opens_at) - Date.now()), 1000);
    return () => clearInterval(timer);
  }, [gift.opens_at]);
  const done = left <= 0;
  useEffect(() => { if (done) onDone(); }, [done]); // eslint-disable-line react-hooks/exhaustive-deps
  const s = Math.max(0, Math.floor(left / 1000));
  const parts: [number, string][] = [[Math.floor(s / 86400), "kun"], [Math.floor(s / 3600) % 24, "soat"], [Math.floor(s / 60) % 60, "daqiqa"], [s % 60, "soniya"]];
  return (
    <div className={box}>
      <div className="flex justify-center gap-4 text-5xl opacity-80"><span>🎁</span><span>🎄</span><span>⛄</span></div>
      <h3 className="mt-4 text-lg font-bold">Sovg'a 31-dekabrda ochiladi</h3>
      <div className="mx-auto mt-4 grid max-w-xs grid-cols-4 gap-2">
        {parts.map(([n, label]) => (
          <div key={label} className="rounded-xl border border-sky-300/25 bg-sky-500/10 py-2">
            <div className="text-xl font-black tabular-nums">{n}</div>
            <div className="text-[11px] text-slate-300">{label}</div>
          </div>
        ))}
      </div>
      <p className="mx-auto mt-4 max-w-xs text-sm text-slate-300">Uchta qutidan bittasini tanlaysiz: 30, 50 yoki 100 tanga va "qor" ramkasi.</p>
    </div>
  );
}

function YearRecap({ year, recap }: { year: number; recap: Recap }) {
  const rows: [string, string | number][] = [
    ["📝 Olgan baholaringiz", recap.grades],
    ["📊 O'rtacha baho", recap.average ?? "–"],
    ["✅ Darsga kelgan kunlar", recap.days],
    ["📚 O'qigan kitoblar", recap.books],
    ["🎯 Bonus tangalar", recap.coins],
  ];
  return (
    <div className={box}>
      <h3 className="text-lg font-bold">{year}-yildagi natijalaringiz</h3>
      <dl className="mt-3 space-y-2 text-sm">
        {rows.map(([label, value]) => (
          <div key={label} className="flex justify-between"><dt className="text-slate-300">{label}</dt><dd className="font-bold tabular-nums">{value}</dd></div>
        ))}
      </dl>
    </div>
  );
}
