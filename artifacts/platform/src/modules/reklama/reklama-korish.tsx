// Hozir ko'rsatilmaydi: o'rnida Videolar kartasi turadi (modules/videolar). Adsgram qimor reklamasini o'chirganini tasdiqlasa, qaytariladi.
// O'quvchi: Adsgram videosini ko'rib tanga olish. Joyi doim ko'rinadi, video esa admin yoqqandan keyin va faqat Telegram ichida ochiladi.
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

export function ReklamaKarta({ className = "border bg-card", izohRangi = "text-muted-foreground" }: { className?: string; izohRangi?: string }) {
  const qc = useQueryClient();
  const { toast } = useToast();
  const { data } = useQuery<Holat>({ queryKey: ["reklama"], queryFn: () => api("/reklama"), staleTime: 30_000 });
  const [band, setBand] = useState(false);
  const blok = data?.yoqilgan ? data.blok : null;
  const izoh = !data ? "" : !blok ? "Tez kunda ochiladi" : !isInTelegram() ? "Telegram botimizdan kirsangiz ochiladi"
    : data.qoldi ? `Bugun yana ${data.qoldi} ta bor` : "Bugungisi tugadi, ertaga yana bor";

  const kor = async (blok: string) => {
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
  const boshla = async (blok: string) => {
    setBand(true);
    try { await kor(blok); } catch (e) { toast({ variant: "destructive", title: "Bo'lmadi", description: (e as Error).message }); }
    for (const k of ["reklama", "tanga-my", "tanga-shop", "tanga-layout", "tanga-leaderboard"]) void qc.invalidateQueries({ queryKey: [k] });
    setBand(false);
  };
  return (
    <section className={`flex min-h-[4.25rem] items-center gap-3 rounded-2xl p-3 ${className}`}>
      <img src={bolimRasmi("video")} alt="" width={48} height={48} className="h-11 w-11 shrink-0 object-contain" />
      <div className="min-w-0 flex-1">
        <h2 className="font-bold leading-snug">Video ko'ring, tanga ishlang</h2>
        <p className={`min-h-5 text-sm leading-snug ${izohRangi}`}>{izoh}</p>
      </div>
      {data && blok && isInTelegram() && (
        <Button className="h-11 shrink-0 bg-amber-400 px-4 font-bold text-slate-950 hover:bg-amber-300" aria-label={`Video ko'rish, ${data.tanga} tanga`} disabled={band || !data.qoldi} onClick={() => void boshla(blok)}>
          {band ? <Loader2 className="h-4 w-4 animate-spin" /> : <Play className="h-4 w-4 fill-current" />} +{data.tanga}
        </Button>
      )}
    </section>
  );
}
