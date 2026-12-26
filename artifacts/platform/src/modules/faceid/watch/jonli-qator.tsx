// Maktab kartasidagi jonli kuzatuv: Face ID kioski shu yerda ochiladi, kuzatuv kameralari o'z sahifasida (kameralar-page.tsx)
import { useState } from "react";
import { Link } from "wouter";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { Cctv, ChevronRight, Eye } from "lucide-react";
import { Button } from "@/components/ui/button";
import { api } from "@/lib/face";
import { WatchView } from "./watch-view";

export interface JonliMaktab { id: number; nom: string; /** Kamera dasturi o'rnatilgan */ kamera_bor: boolean; kiosklar: { id: string; kamera: boolean; band: boolean; /** Kuzatuv kamerasida bor */ nom?: string; ptz?: boolean }[] }

export const useJonliMaktablar = (yoq: boolean) => useQuery<JonliMaktab[]>({
  queryKey: ["kuzatuv-maktablar"], queryFn: () => api<JonliMaktab[]>("/kuzatuv/maktablar"), refetchInterval: 10_000, enabled: yoq,
});

export function JonliQator({ school, kiosklar, nomi = "Jonli kuzatuv" }: { school: { id: number; nom: string }; /** Ro'yxatda maktab nomi yoziladi */ nomi?: string; /** undefined: hali yuklanmagan */ kiosklar: JonliMaktab["kiosklar"] | undefined }) {
  const qc = useQueryClient();
  const [ochiq, setOchiq] = useState<string | null>(null);
  const yop = () => {
    setOchiq(null);
    // Server uzilishni qayd etib bo'lsin
    setTimeout(() => { for (const k of ["kuzatuv-maktablar", "kuzatuv-jurnal"]) void qc.invalidateQueries({ queryKey: [k] }); }, 600);
  };
  if (ochiq) return <WatchView school={school} kiosk={ochiq} onClose={yop} />;
  const kiosk = kiosklar?.filter((k) => !k.nom), kameralar = (kiosklar ?? []).filter((k) => k.nom);
  const bor = !!kiosklar?.length;
  const holat = !kiosk ? "Tekshirilmoqda…" : kiosk.some((k) => k.kamera) ? "Kamera ochiq" : kiosk.length ? "Kiosk ulangan, kamera yopiq" : "Kiosk ulanmagan";
  return (
    <div className="space-y-2">
      <div className="flex min-h-11 flex-wrap items-center gap-x-3 gap-y-2">
        <span className={`h-2.5 w-2.5 shrink-0 rounded-full ${bor ? "bg-emerald-500" : "bg-muted-foreground/40"}`} />
        <p className="min-w-0 flex-1 text-sm">
          {nomi} <span className="block text-muted-foreground">{holat}</span>
        </p>
        {kiosk?.map((k, i) => (
          <Button key={k.id} className="h-11 shrink-0" disabled={k.band} onClick={() => setOchiq(k.id)}>
            <Eye className="h-4 w-4" /> {k.band ? "Ko'rilyapti" : kiosk.length > 1 ? `${i + 1}-qurilma` : "Ko'rish"}
          </Button>
        ))}
      </div>
      {kameralar.length > 0 && (
        <Link href={`/kuzatuv/${school.id}`} className="flex min-h-12 items-center gap-2.5 rounded-xl border bg-muted/40 px-3 text-sm font-semibold transition-colors hover:border-primary hover:bg-primary/10">
          <Cctv className="h-5 w-5 shrink-0 text-primary" /> <span className="flex-1">{`${kameralar.length} ta kuzatuv kamerasi`}</span> <ChevronRight className="h-5 w-5 shrink-0 text-muted-foreground" />
        </Link>
      )}
    </div>
  );
}
