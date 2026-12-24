// O'quvchi bosh sahifasining yuqorisi: bugungi tanga, umumiy tanga va maktab reytingidagi o'rni.
// Hammasi /tanga/my va /tanga/leaderboard dan o'qiladi, bu yerda tanga hisoblanmaydi.
import { useQuery } from "@tanstack/react-query";
import { ChevronRight } from "lucide-react";
import { Link } from "wouter";
import { api } from "@/lib/face";
import { uzToday } from "@/lib/uz-date";

interface Leader { rank: number; login: string; name: string; total: number }
interface MyCoins { total: number; history: { source: string; amount: number; created_at: string }[] }

const uzDate = (iso: string) => new Date(iso).toLocaleDateString("en-CA", { timeZone: "Asia/Tashkent" });
const MEDALS = ["🥇", "🥈", "🥉"];

/** 1-o'rindagiga orqasidagisi, qolganlarga keyingi o'ringacha qancha qolgani */
function gapText(list: Leader[], me: Leader): string {
  if (me.rank === 1) {
    const second = list.find((e) => e.rank === 2);
    if (!second) return "Siz birinchisiz!";
    const lead = me.total - second.total;
    return lead > 0 ? `2-o'rin sizdan ${lead} tanga orqada` : "2-o'rindagi bilan tangangiz teng";
  }
  // Ro'yxatda 50 ta o'rin bor: undan pastdagi o'quvchiga ko'rinadigan eng yaqin o'rin olinadi
  const ahead = list.filter((e) => e.rank < me.rank).sort((a, b) => b.rank - a.rank)[0];
  return ahead ? `${ahead.rank}-o'ringa yana ${Math.max(0, ahead.total - me.total) + 1} tanga kerak` : "";
}

export function CoinCard({ login }: { login: string }) {
  const { data: mine } = useQuery<MyCoins>({ queryKey: ["tanga-my"], queryFn: () => api("/tanga/my") });
  const { data: list } = useQuery<Leader[]>({ queryKey: ["tanga-leaderboard"], queryFn: () => api("/tanga/leaderboard") });
  if (!mine || !list) return <div className="h-40 animate-pulse rounded-2xl bg-white/5" />;

  const today = uzToday();
  const daily = mine.history.find((h) => h.source === "daily_login" && uzDate(h.created_at) === today);
  const me = list.find((e) => e.login === login);
  const top = list.filter((e) => e.rank <= 3).sort((a, b) => a.rank - b.rank);

  return (
    <Link href="/reyting" className="block rounded-2xl border border-amber-300/30 bg-[#0b1530]/80 p-3 text-white">
      <div className="flex items-center justify-between gap-2 text-sm font-bold text-amber-300">
        <span>{daily ? `Bugun +${daily.amount} tanga` : "Tanga va reyting"}</span>
        <ChevronRight className="h-4 w-4 shrink-0 text-slate-400" />
      </div>

      <div className="mt-2 flex items-center gap-3">
        <div className="flex h-20 w-20 shrink-0 flex-col items-center justify-center rounded-full border-4 border-amber-400 bg-amber-500/10">
          <span className={`font-black leading-none tabular-nums ${mine.total > 9999 ? "text-base" : "text-xl"}`}>{mine.total}</span>
          <span className="mt-1 text-[11px] text-amber-200">tanga</span>
        </div>
        {me ? (
          <div className="min-w-0">
            <p className="text-lg font-extrabold leading-tight">{me.rank}-o'rin</p>
            <p className="mt-0.5 text-sm leading-snug text-slate-300">{gapText(list, me)}</p>
          </div>
        ) : (
          <p className="text-sm text-slate-300">Hali tanga yo'q</p>
        )}
      </div>

      {top.length > 0 && (
        <ol className="mt-3 space-y-1">
          {top.map((e) => (
            <li key={e.login} className={`flex items-center gap-2 rounded-lg px-2 py-1 text-sm ${e.login === login ? "bg-amber-400/20 font-bold ring-1 ring-amber-300/60" : "bg-white/5"}`}>
              <span className="shrink-0" aria-label={`${e.rank}-o'rin`}>{MEDALS[e.rank - 1]}</span>
              <span className="min-w-0 flex-1 truncate">{e.name}{e.login === login && " (siz)"}</span>
              <span className="shrink-0 tabular-nums text-amber-300">{e.total}</span>
            </li>
          ))}
        </ol>
      )}
    </Link>
  );
}
