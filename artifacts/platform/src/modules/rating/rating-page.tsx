// Reyting — butun tuman uchun yagona tanga reytingi (/tanga/leaderboard) va Yangi yil sovg'asi.
// Hisoblagich: foydalanuvchining joriy tangasi (/tanga/my).
import { useEffect, useState } from "react";
import { Link } from "wouter";
import { ArrowLeft, Trophy, Gift, Crown, Medal, Loader2 } from "lucide-react";
import { api } from "@/lib/face";
import { useAuth } from "@/lib/use-auth";
import { backgroundStyle, frameStyle, type Look } from "@/modules/games/player-look";
import { NewYearGift } from "./new-year-gift";
import { QorboboSovgalari } from "./qorbobo-sovgalari";

interface Unvon { title: string; emoji: string; color: string }
interface LeaderEntry { rank: number; men: boolean; name: string; class_name: string; maktab: string; total: number; unvon: Unvon; look: Look }
interface MyTanga { total: number; unvon: Unvon }

export default function ReytingPage() {
  const { user } = useAuth();
  const isStudent = user?.role === "student";
  const [error, setError] = useState("");
  const [activeTab, setActiveTab] = useState<"reyting" | "sovgalar">(
    () => new URLSearchParams(window.location.search).get("tab") === "sovgalar" ? "sovgalar" : "reyting",
  );
  const [list, setList] = useState<LeaderEntry[]>([]);
  const [myTotal, setMyTotal] = useState(0);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let cancelled = false;
    void (async () => {
      try {
        const [board, my] = await Promise.all([
          api<LeaderEntry[]>("/tanga/leaderboard"),
          isStudent ? api<MyTanga>("/tanga/my") : null, // tanga balansi faqat o'quvchida bor
        ]);
        if (cancelled) return;
        setList(Array.isArray(board) ? board : []);
        setMyTotal(my?.total ?? 0);
      } catch (e) {
        if (!cancelled) { setList([]); setError((e as Error).message); }
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();
    return () => { cancelled = true; };
  }, [isStudent]);

  const me = list.find((e) => e.men);

  return (
    <div className="relative z-10 mx-auto max-w-2xl space-y-5 pb-12 text-white">
      <div className="flex items-center justify-between">
        <Link href="/intellektual" className="inline-flex min-h-11 items-center gap-1.5 text-sm font-medium text-slate-300 hover:text-white">
          <ArrowLeft className="h-4 w-4" /> O'yinlarga qaytish
        </Link>
      </div>

      <div className="grid grid-cols-2 gap-2.5 rounded-2xl border border-white/10 bg-[#0d1834]/90 p-1.5 backdrop-blur-md">
        <button type="button" onClick={() => setActiveTab("reyting")}
          className={`flex items-center justify-center gap-2 rounded-xl py-3 text-sm font-extrabold transition-all ${activeTab === "reyting" ? "bg-gradient-to-r from-amber-400 to-yellow-500 text-slate-950 shadow-lg" : "text-slate-300 hover:bg-white/5 hover:text-white"}`}>
          <Trophy className="h-4 w-4" /><span>Reyting</span>
        </button>
        <button type="button" onClick={() => setActiveTab("sovgalar")}
          className={`flex items-center justify-center gap-2 rounded-xl py-3 text-sm font-extrabold transition-all ${activeTab === "sovgalar" ? "bg-gradient-to-r from-sky-400 to-indigo-500 text-white shadow-lg" : "text-slate-300 hover:bg-white/5 hover:text-white"}`}>
          <Gift className="h-4 w-4" /><span>Sovg'alar</span>
        </button>
      </div>

      {activeTab === "reyting" && (
        <div className="space-y-4">
          <div>
            <h1 className="text-2xl font-extrabold tracking-tight">Tuman reytingi</h1>
            <p className="text-sm text-slate-300">Hamma maktab o'quvchilari bitta ro'yxatda, eng yaxshi 50 ta</p>
          </div>
          {isStudent && <div className="flex items-center justify-between rounded-2xl border border-amber-300/40 bg-gradient-to-r from-amber-500/20 via-[#152347] to-[#0f1b38] p-4 shadow-md">
            <div>
              <div className="text-xs font-semibold uppercase tracking-wider text-amber-200/80">Tuman bo'yicha o'rningiz</div>
              <div className="mt-0.5 text-lg font-extrabold text-white">
                {loading ? "Yuklanmoqda…" : me ? <>Siz <span className="text-amber-300">{me.rank}-o'rindasiz</span></> : "Reytingda hali yo'q"}
              </div>
            </div>
            <div className="rounded-xl border border-amber-300/40 bg-black/30 px-3.5 py-2 text-right">
              <div className="text-xs text-slate-300">Tangangiz</div>
              <div className="text-base font-black text-amber-300 tabular-nums">🪙 {myTotal}</div>
            </div>
          </div>}

          {loading ? (
            <div className="flex justify-center py-12"><Loader2 className="h-7 w-7 animate-spin text-amber-400" /></div>
          ) : list.length === 0 ? (
            <div className="rounded-2xl border border-white/10 bg-[#0d1834]/80 p-8 text-center text-sm text-slate-400">
              {error || "Hozircha reyting bo'sh"}
            </div>
          ) : (
            <div className="space-y-2">
              {list.map((item) => {
                const isMe = item.men;
                const pos = item.rank;
                return (
                  <div key={item.rank} style={backgroundStyle(item.look.bg)}
                    className={`flex items-center justify-between rounded-2xl border px-4 py-3 backdrop-blur-md ${
                      isMe ? "border-amber-300/60 bg-amber-500/15"
                        : pos === 1 ? "border-amber-300/40 bg-amber-500/10"
                        : pos === 2 ? "border-slate-300/40 bg-slate-400/10"
                        : pos === 3 ? "border-orange-400/40 bg-orange-500/10"
                        : "border-white/10 bg-[#0d1834]/80"}`}>
                    <div className="flex min-w-0 items-center gap-3">
                      <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-white/10 text-sm font-black" style={frameStyle(item.look.frame)}>
                        {pos === 1 ? <Crown className="h-5 w-5 text-amber-300" />
                          : pos <= 3 ? <Medal className={`h-5 w-5 ${pos === 2 ? "text-slate-200" : "text-orange-300"}`} />
                          : <span className="text-slate-300">#{pos}</span>}
                      </div>
                      <div className="min-w-0">
                        <div className="truncate text-sm font-bold text-white">
                          {item.unvon?.emoji} {item.name} {item.look.emoji}{isMe && <span className="ml-1 text-xs text-amber-300">(Sen)</span>}
                        </div>
                        <div className="text-xs text-slate-400">
                          {item.maktab}{item.class_name ? `, ${item.class_name}` : ""}{item.look.boost_until && " · 📈 Ro'yxat boshida"}
                        </div>
                      </div>
                    </div>
                    <div className="shrink-0 text-right">
                      <div className="text-sm font-extrabold text-amber-300 tabular-nums">{item.total}</div>
                      <div className="text-xs text-slate-400">🪙 tanga</div>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}

      {activeTab === "sovgalar" && (
        <div className="space-y-4"><QorboboSovgalari /><NewYearGift /></div>
      )}
    </div>
  );
}
