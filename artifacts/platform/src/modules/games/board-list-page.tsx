import { useState } from "react";
import { Link } from "wouter";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { ChevronLeft, Grid3x3, Play, Plus, Search, Trophy, Users } from "lucide-react";
import { BolimSarlavha } from "@/components/bolim-sarlavha";
import { AmalMenyu, Royxat, Yorliq } from "@/components/royxat";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { useAuth } from "@/lib/use-auth";
import { api } from "@/lib/face";
import { uzKun } from "@/lib/uz-date";
import { useToast } from "@/hooks/use-toast";

interface BoardGameRow {
  id: string; title: string; subject: string | null; class_name: string | null;
  team_count: number; cell_count: number; session_status: string;
  created_by_login: string | null; play_count: number; last_played_at: string | null;
}

export default function BoardGameListPage() {
  const { user } = useAuth();
  const qc = useQueryClient();
  const { toast } = useToast();
  const [search, setSearch] = useState("");
  const [mineOnly, setMineOnly] = useState(false);

  const { data: games = [], isLoading, error } = useQuery<BoardGameRow[]>({
    queryKey: ["board-games", search, mineOnly],
    queryFn: async () => {
      const params = new URLSearchParams();
      if (search) params.set("search", search);
      if (mineOnly) params.set("mine", "true");
      return api<BoardGameRow[]>(`/board-games?${params.toString()}`);
    },
  });

  const ochir = async (id: string) => {
    try { await api(`/board-games/${id}`, { method: "DELETE" }); }
    catch (e) { toast({ variant: "destructive", title: "O'chirib bo'lmadi", description: (e as Error).message }); return; }
    void qc.invalidateQueries({ queryKey: ["board-games"] });
  };

  return (
    <div className="mx-auto max-w-4xl space-y-4 pb-10">
      <Link href="/intellektual" className="orqaga-havola -ml-1 inline-flex min-h-11 items-center gap-1 pr-3 text-sm font-medium text-primary"><ChevronLeft className="h-5 w-5" /> Intellektual o'yinlar</Link>
      <BolimSarlavha rasm="oyinlar" nom="Zukko jamoalar" izoh="Jamoalar savolli kataklarni navbat bilan ochadi" />

      <Button asChild className="h-12 w-full text-base sm:w-auto"><Link href="/games/board/new"><Plus className="h-5 w-5" /> Yangi o'yin</Link></Button>
      <div className="flex gap-2">
        <div className="relative min-w-0 flex-1">
          <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
          <Input aria-label="Qidirish" placeholder="Nomi yoki fani" value={search} onChange={(e) => setSearch(e.target.value)} className="h-11 pl-9" />
        </div>
        <Button variant={mineOnly ? "default" : "outline"} aria-pressed={mineOnly} onClick={() => setMineOnly(!mineOnly)} className="h-11 shrink-0">Meniki</Button>
      </div>

      <Royxat rasm="oyinlar" yuklanmoqda={isLoading}
        bosh={error ? error.message : games.length === 0 && (search ? "Bunday o'yin topilmadi" : mineOnly ? "Siz hali o'yin yaratmagansiz" : "Hali o'yin yaratilmagan")}>
        {games.map((g) => (
          <li key={g.id} className="flex min-w-0 flex-col gap-3 rounded-2xl border bg-card p-4 shadow-sm">
            <div className="flex items-start gap-2">
              <div className="min-w-0 flex-1">
                <h2 className="break-words text-lg font-bold leading-tight">{g.title}</h2>
                <p className="mt-0.5 text-sm text-muted-foreground">{[g.subject, g.class_name].filter(Boolean).join(", ") || "Fan tanlanmagan"}</p>
              </div>
              <AmalMenyu kim={g.title} amallar={[]} ochirish={g.created_by_login === user?.login ? { matn: "O'yin va uning savollari butunlay o'chadi.", bajar: () => void ochir(g.id) } : undefined} />
            </div>
            <div className="flex flex-wrap gap-1.5">
              <Yorliq><Users className="mr-1 h-3.5 w-3.5" />{g.team_count} jamoa</Yorliq>
              <Yorliq><Grid3x3 className="mr-1 h-3.5 w-3.5" />{g.cell_count} katak</Yorliq>
              {g.session_status === "finished" && <Yorliq><Trophy className="mr-1 h-3.5 w-3.5" />Yakunlangan</Yorliq>}
            </div>
            <p className="text-sm text-muted-foreground">{g.last_played_at ? `${g.play_count ?? 0} marta o'ynalgan, oxirgisi ${uzKun(g.last_played_at)}` : "Hali o'ynalmagan"}</p>
            <Button asChild className="mt-auto h-11 w-full"><Link href={`/games/board/${g.id}`}><Play className="h-4 w-4 fill-current" /> {g.session_status === "finished" ? "Ochish" : "O'ynash"}</Link></Button>
          </li>
        ))}
      </Royxat>
    </div>
  );
}
