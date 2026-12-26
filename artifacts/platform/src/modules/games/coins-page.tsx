import { uzKun } from "@/lib/uz-date";
import { BolimSarlavha } from "@/components/bolim-sarlavha";
import { useQuery } from "@tanstack/react-query";
import { Link, useLocation, useSearch } from "wouter";
import { useAuth } from "@/lib/use-auth";
import { Card, CardContent } from "@/components/ui/card";
import { ChevronRight, Coins, Loader2, Trophy, ShoppingBag, Crown } from "lucide-react";
import { api } from "@/lib/face";
import { CoinShop } from "./coin-shop";
import { ReklamaKarta } from "@/modules/reklama/reklama-korish";
import { ProBelgi } from "./player-look";
import { UnvonlarList } from "./coin-ranks";
import { ProYol, type ProReja } from "./pro-yol";
import { Harakatlar, Hisobim, TangaYollari } from "./tangalarim";

export interface Unvon {
  id: string; title: string; emoji: string; min_tanga: number;
  color: string; description: string; special?: string;
}
export interface Harakat { reason: string; amount: number; source: string; created_at: string }
export interface MyTanga {
  grade_tanga: number; bonus_tanga: number; spent: number; total: number;
  unvon: Unvon; next_unvon: Unvon | null;
  /** Olimpiadada qatnashgan: "Zafarli" unvoni shunga bog'liq */
  olimpiada?: boolean;
  history: Harakat[];
  pro_rejalar?: ProReja[];
}
type Tab = "mening" | "reyting" | "dokon" | "unvonlar";

export default function TangaPage() {
  const { user } = useAuth();
  const isStudent = user?.role === "student";
  const [, otish] = useLocation();
  const bolim = new URLSearchParams(useSearch()).get("bolim");
  const tab: Tab = !isStudent ? "unvonlar" : (["dokon", "unvonlar"] as const).find((b) => b === bolim) ?? "mening";

  const { data: myData, isLoading: myLoading } = useQuery<MyTanga>({
    queryKey: ["tanga-my"],
    queryFn: () => api("/tanga/my"),
    enabled: isStudent,
    staleTime: 60_000,
  });

  const tabs: Array<{ id: Tab; label: string; icon: React.ReactNode }> = [
    ...(isStudent ? [{ id: "mening" as Tab, label: "Mening", icon: <Coins className="w-3.5 h-3.5" /> }] : []),
    { id: "reyting", label: "Reyting", icon: <Trophy className="w-3.5 h-3.5" /> },
    ...(isStudent ? [{ id: "dokon" as Tab, label: "Do'kon", icon: <ShoppingBag className="w-3.5 h-3.5" /> }] : []),
    { id: "unvonlar", label: "Unvonlar", icon: <Crown className="w-3.5 h-3.5" /> },
  ];

  return (
    <div className="max-w-5xl mx-auto space-y-4">
      {/* Header */}
      {isStudent ? <Hisobim my={myData} /> : <BolimSarlavha rasm="tanga" nom="Tanga tizimi" izoh="Baholar, faollik va yutuqlar uchun tanga to'pla!" />}

      {/* Tabs */}
      <div className="flex gap-1 p-1 bg-muted rounded-xl">
        {tabs.map(t => (
          <button
            key={t.id}
            onClick={() => (t.id === "reyting" ? otish("/reyting") : otish(t.id === "mening" ? "/tanga" : `/tanga?bolim=${t.id}`, { replace: true }))}
            className={`flex-1 flex flex-col min-[420px]:flex-row items-center justify-center min-h-11 gap-1 min-[420px]:gap-1.5 py-2 px-1 rounded-lg text-sm font-medium transition-all ${
              tab === t.id ? "bg-background shadow text-foreground" : "text-muted-foreground hover:text-foreground"
            }`}
          >
            {t.icon} {t.label}
          </button>
        ))}
      </div>

      {/* ===================== MENING ===================== */}
      {tab === "mening" && isStudent && (
        myLoading ? (
          <div className="flex justify-center py-16"><Loader2 className="w-8 h-8 animate-spin text-primary" /></div>
        ) : myData ? (
          <div className="grid grid-cols-1 items-start gap-4 lg:grid-cols-2">
            <Link href="/tanga?bolim=dokon" className="block rounded-2xl border border-amber-400/50 bg-[linear-gradient(135deg,#3a2a08,#17130c_70%)] p-4 text-white transition active:scale-[.99] lg:col-start-1">
              <span className="flex items-center gap-2 text-lg font-extrabold leading-snug"><ProBelgi className="text-sm" /><span className="min-w-0 flex-1">Tangani Pro ga almashtiring</span><ChevronRight className="h-5 w-5 shrink-0 text-amber-200" /></span>
              {myData.pro_rejalar?.[0] && <span className="mt-3 block"><ProYol jami={myData.total} reja={myData.pro_rejalar[0]} /></span>}
              <span className="mt-3 grid grid-cols-2 gap-2">
                {myData.pro_rejalar?.map((r) => <span key={r.kun} className="rounded-xl bg-white/10 px-3 py-2"><b className="block leading-tight">{r.kun} kun</b><span className="text-sm text-amber-200">{r.tanga} tanga</span></span>)}
              </span>
            </Link>

            <ReklamaKarta />

            <TangaYollari bugunKirdi={myData.history.some((h) => h.source === "daily_login" && uzKun(h.created_at) === uzKun(new Date().toISOString()))} />

            <Harakatlar my={myData} />
          </div>
        ) : (
          <Card><CardContent className="py-12 text-center text-muted-foreground">Ma'lumot yuklab bo'lmadi</CardContent></Card>
        )
      )}

      {/* ===================== DO'KON ===================== */}
      {tab === "dokon" && isStudent && (
        <CoinShop />
      )}

      {/* ===================== UNVONLAR ===================== */}
      {tab === "unvonlar" && (
        <UnvonlarList tanga={isStudent ? myData?.total ?? 0 : null} joriyId={myData?.unvon.id} keyingiId={myData?.next_unvon?.id} olimpiada={!!myData?.olimpiada} />
      )}
    </div>
  );
}
