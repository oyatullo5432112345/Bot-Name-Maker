// Do'kon: tanlangan bezak darhol profil va reytingda ko'rinadi
import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Loader2 } from "lucide-react";
import { Card, CardContent } from "@/components/ui/card";
import { useToast } from "@/hooks/use-toast";
import { api } from "@/lib/face";
import { cn } from "@/lib/utils";
import { OptionSample } from "./player-look";

interface ShopItem { id: string; name: string; cost: number; emoji: string; hint: string; options: string[]; current: string | null }

const untilText = (iso: string) => new Date(iso).toLocaleDateString("ru-RU", { timeZone: "Asia/Tashkent", day: "2-digit", month: "2-digit" });

export function CoinShop() {
  const { toast } = useToast();
  const qc = useQueryClient();
  const { data: items, error } = useQuery<ShopItem[]>({ queryKey: ["tanga-shop"], queryFn: () => api("/tanga/shop") });
  const buy = useMutation({
    mutationFn: (body: { item_id: string; option?: string }) =>
      api<{ message: string }>("/tanga/shop/buy", { method: "POST", body: JSON.stringify(body) }),
    onSuccess: (d) => {
      toast({ title: "✅ " + d.message });
      for (const key of ["tanga-shop", "tanga-my", "tanga-layout", "tanga-leaderboard"]) void qc.invalidateQueries({ queryKey: [key] });
    },
    onError: (e: Error) => toast({ title: "❌ " + e.message, variant: "destructive" }),
  });

  if (error) return <Card><CardContent className="py-12 text-center text-muted-foreground">{error.message}</CardContent></Card>;
  if (!items) return <div className="flex justify-center py-16"><Loader2 className="w-8 h-8 animate-spin text-primary" /></div>;
  return (
    <div className="space-y-3">
      <div className="rounded-xl border border-amber-200 bg-amber-50 p-4 text-xs text-amber-700 dark:border-amber-800 dark:bg-amber-900/20 dark:text-amber-400">
        💡 Olgan bezagingizni reytingda hamma ko'radi. Sarflangan tanga balansingizdan ayriladi.
      </div>
      {items.map((item) => <ShopCard key={item.id} item={item} busy={buy.isPending} onBuy={(option) => buy.mutate({ item_id: item.id, option })} />)}
    </div>
  );
}

function ShopCard({ item, busy, onBuy }: { item: ShopItem; busy: boolean; onBuy: (option?: string) => void }) {
  const [picked, setPicked] = useState<string>();
  const option = picked ?? item.options.find((o) => o === item.current) ?? item.options[0];
  const owned = item.options.length ? option === item.current : !!item.current;
  return (
    <Card>
      <CardContent className="space-y-3 px-4 py-3">
        <div className="flex items-center gap-3">
          <span className="text-3xl">{item.emoji}</span>
          <div className="min-w-0 flex-1">
            <p className="text-sm font-semibold">{item.name}</p>
            <p className="text-xs text-muted-foreground">{item.hint}</p>
            <p className="text-xs font-bold text-amber-600 dark:text-amber-400">{item.cost} 🪙</p>
          </div>
          {owned ? (
            <span className="shrink-0 text-xs font-semibold text-green-600 dark:text-green-400">
              {item.options.length ? "✅ Sizda" : `✅ ${untilText(item.current!)} gacha`}
            </span>
          ) : (
            <button onClick={() => onBuy(option)} disabled={busy} aria-label={`${item.name}: sotib ol`}
              className="shrink-0 rounded-lg bg-amber-500 px-3 py-2 text-xs font-semibold text-white transition-colors hover:bg-amber-600 disabled:opacity-50">
              {item.current ? "Almashtir" : "Sotib ol"}
            </button>
          )}
        </div>
        {item.options.length > 0 && (
          <div className="flex flex-wrap gap-2">
            {item.options.map((o) => (
              <button key={o} onClick={() => setPicked(o)} aria-pressed={o === option}
                className={cn("rounded-lg border px-3 py-2 text-xs font-medium", o === option ? "border-amber-500 bg-amber-500/15" : "border-border")}>
                <OptionSample item={item.id} option={o} />
              </button>
            ))}
          </div>
        )}
      </CardContent>
    </Card>
  );
}
