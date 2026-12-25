// Maktab kartasidagi jonli kuzatuv: kiosk ulangan bo'lsa shu yerning o'zida ochiladi
import { useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { Eye } from "lucide-react";
import { Button } from "@/components/ui/button";
import { api } from "@/lib/face";
import { WatchView } from "./watch-view";

export interface JonliMaktab { id: number; kiosklar: { id: string; kamera: boolean; band: boolean }[] }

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
  const bor = !!kiosklar?.length;
  return (
    <div className="flex min-h-11 flex-wrap items-center gap-x-3 gap-y-2">
      <span className={`h-2.5 w-2.5 shrink-0 rounded-full ${bor ? "bg-emerald-500" : "bg-muted-foreground/40"}`} />
      <p className="min-w-0 flex-1 text-sm">
        {nomi} <span className="block text-muted-foreground">{!kiosklar ? "Tekshirilmoqda…" : bor ? (kiosklar.some((k) => k.kamera) ? "Kamera ochiq" : "Kiosk ulangan, kamera yopiq") : "Kiosk ulanmagan"}</span>
      </p>
      {kiosklar?.map((k, i) => (
        <Button key={k.id} className="h-11 shrink-0" disabled={k.band} onClick={() => setOchiq(k.id)}>
          <Eye className="h-4 w-4" /> {k.band ? "Ko'rilyapti" : kiosklar.length > 1 ? `${i + 1}-qurilma` : "Ko'rish"}
        </Button>
      ))}
    </div>
  );
}
