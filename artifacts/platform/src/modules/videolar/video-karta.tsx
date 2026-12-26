// O'quvchi: bosh sahifa va Tangalarimdagi "Videolar" kartasi
import { useQuery } from "@tanstack/react-query";
import { ChevronRight } from "lucide-react";
import { Link } from "wouter";
import { bolimRasmi } from "@/components/bolim-sarlavha";
import { api } from "@/lib/face";

export interface Video { id: number; sarlavha: string; instagram: string | null; youtube: string | null; fayl: string | null; savol: string | null; variantlar: string[]; olindi: boolean }
export const useVideolar = () => useQuery<{ tanga: number; videolar: Video[] }, Error>({ queryKey: ["videolar"], queryFn: () => api("/videolar"), staleTime: 30_000 });

export function VideoKarta({ className = "border bg-card", izohRangi = "text-muted-foreground" }: { className?: string; izohRangi?: string }) {
  const { data } = useVideolar();
  const savolli = data?.videolar.filter((v) => v.savol && !v.olindi).length ?? 0;
  const izoh = !data ? "" : savolli ? `${savolli} ta video savoli bor` : data.videolar.length ? "Hamma savollarga javob berdingiz" : "Tez kunda ochiladi";
  return (
    <Link href="/videolar" className={`flex min-h-[4.25rem] items-center gap-3 rounded-2xl p-3 transition active:scale-[.99] ${className}`}>
      <img src={bolimRasmi("video")} alt="" width={48} height={48} className="h-11 w-11 shrink-0 object-contain" />
      <span className="min-w-0 flex-1">
        <b className="block font-bold leading-snug">Videolar</b>
        <span className={`block min-h-5 text-sm leading-snug ${izohRangi}`}>{izoh}</span>
      </span>
      {data && savolli > 0 && <span className="shrink-0 rounded-xl bg-amber-400 px-3 py-2 font-bold text-slate-950">+{data.tanga}</span>}
      <ChevronRight className="h-5 w-5 shrink-0 opacity-70" />
    </Link>
  );
}
