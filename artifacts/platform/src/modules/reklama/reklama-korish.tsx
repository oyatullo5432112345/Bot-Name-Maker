// O'quvchi: Adsgram videosini ko'rib tanga olish. Faqat Telegram ichida chiqadi.
import { useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { Loader2, Play } from "lucide-react";
import { bolimRasmi } from "@/components/bolim-sarlavha";
import { Button } from "@/components/ui/button";
import { useToast } from "@/hooks/use-toast";
import { api } from "@/lib/face";
import { getTelegramWebApp, isInTelegram } from "@/lib/telegram-webapp";
import { reklamaKorsat } from "./adsgram";

interface Holat { yoqilgan: boolean; tanga: number; qoldi: number; blok: string | null }
const post = <T,>(yol: string, body: object) => api<T>(`/reklama/${yol}`, { method: "POST", body: JSON.stringify(body) });

export function ReklamaKarta() {
  const qc = useQueryClient();
  const { toast } = useToast();
  const { data } = useQuery<Holat>({ queryKey: ["reklama"], queryFn: () => api("/reklama"), staleTime: 30_000, enabled: isInTelegram() });
  const [band, setBand] = useState(false);
  if (!data?.yoqilgan || !data.blok) return null;
  const blok = data.blok;

  const kor = async () => {
    const { kalit } = await post<{ kalit: string }>("boshla", { initData: (await getTelegramWebApp())?.initData ?? "" });
    const n = await reklamaKorsat(blok);
    if (n !== "korildi") { toast({ title: n === "yopildi" ? "Oxirigacha ko'rilmadi, tanga berilmadi" : "Hozir reklama topilmadi. Keyinroq urinib ko'ring." }); return; }
    for (let i = 0; i < 6; i++) { // Adsgram serverining tasdig'i bir-ikki soniya kechikishi mumkin
      const { tanga } = await post<{ tanga: number }>("tugat", { kalit });
      if (tanga) { toast({ title: `🪙 +${tanga} tanga!` }); return; }
      await new Promise((h) => setTimeout(h, 1500));
    }
    toast({ title: "Tanga biroz kechroq tushadi" });
  };
  const boshla = async () => {
    setBand(true);
    try { await kor(); } catch (e) { toast({ variant: "destructive", title: "Bo'lmadi", description: (e as Error).message }); }
    for (const k of ["reklama", "tanga-my", "tanga-shop", "tanga-layout", "tanga-leaderboard"]) void qc.invalidateQueries({ queryKey: [k] });
    setBand(false);
  };
  return (
    <section className="flex items-center gap-3 rounded-2xl border bg-card p-3">
      <img src={bolimRasmi("video")} alt="" width={48} height={48} className="h-12 w-12 shrink-0 object-contain" />
      <div className="min-w-0 flex-1">
        <h2 className="font-semibold leading-snug">Reklama ko'rib tanga oling</h2>
        <p className="text-sm text-muted-foreground">{data.qoldi ? `Bugun yana ${data.qoldi} ta video bor` : "Bugungisi tugadi, ertaga yana bor"}</p>
      </div>
      <Button className="h-11 shrink-0 bg-amber-500 px-4 font-bold text-slate-950 hover:bg-amber-400" aria-label={`Reklama ko'rish, ${data.tanga} tanga`} disabled={band || !data.qoldi} onClick={() => void boshla()}>
        {band ? <Loader2 className="h-4 w-4 animate-spin" /> : <Play className="h-4 w-4 fill-current" />} +{data.tanga}
      </Button>
    </section>
  );
}
