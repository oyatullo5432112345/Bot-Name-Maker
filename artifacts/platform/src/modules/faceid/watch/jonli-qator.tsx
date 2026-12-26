// Maktab kartasidagi jonli kuzatuv: Face ID kioski va kuzatuv kameralari shu yerning o'zida ochiladi
import { useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { Cctv, Eye, Move } from "lucide-react";
import { Button } from "@/components/ui/button";
import { api } from "@/lib/face";
import { WatchView } from "./watch-view";

export interface JonliMaktab { id: number; kiosklar: { id: string; kamera: boolean; band: boolean; /** Kuzatuv kamerasida bor */ nom?: string; ptz?: boolean }[] }
const KORINADI = 4; // ko'p kamerali maktab kartasi cho'zilib ketmasin

export const useJonliMaktablar = (yoq: boolean) => useQuery<JonliMaktab[]>({
  queryKey: ["kuzatuv-maktablar"], queryFn: () => api<JonliMaktab[]>("/kuzatuv/maktablar"), refetchInterval: 10_000, enabled: yoq,
});

export function JonliQator({ school, kiosklar, nomi = "Jonli kuzatuv", yoq = "Kiosk ulanmagan" }: { school: { id: number; nom: string }; /** Ro'yxatda maktab nomi yoziladi */ nomi?: string; /** Hech narsa ulanmaganda */ yoq?: string; /** undefined: hali yuklanmagan */ kiosklar: JonliMaktab["kiosklar"] | undefined }) {
  const qc = useQueryClient();
  const [ochiq, setOchiq] = useState<string | null>(null);
  const [hammasi, setHammasi] = useState(false);
  const yop = () => {
    setOchiq(null);
    // Server uzilishni qayd etib bo'lsin
    setTimeout(() => { for (const k of ["kuzatuv-maktablar", "kuzatuv-kameralar", "kuzatuv-jurnal"]) void qc.invalidateQueries({ queryKey: [k] }); }, 600);
  };
  if (ochiq) return <WatchView school={school} kiosk={ochiq} onClose={yop} />;
  const kiosk = kiosklar?.filter((k) => !k.nom), kameralar = (kiosklar ?? []).filter((k) => k.nom);
  const bor = !!kiosklar?.length;
  const holat = !kiosk ? "Tekshirilmoqda…" : kiosk.some((k) => k.kamera) ? "Kamera ochiq" : kiosk.length ? "Kiosk ulangan, kamera yopiq" : kameralar.length ? `${kameralar.length} ta kuzatuv kamerasi` : yoq;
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
        <div className="grid grid-cols-2 gap-2" role="group" aria-label="Kuzatuv kameralari">
          {kameralar.slice(0, hammasi ? undefined : KORINADI).map((k) => (
            <button key={k.id} type="button" disabled={k.band} onClick={() => setOchiq(k.id)}
              className="flex min-h-11 min-w-0 items-center gap-2 rounded-xl border bg-muted/40 last:odd:col-span-2 px-3 py-1.5 text-left text-sm font-medium transition-colors hover:border-primary hover:bg-primary/10 disabled:opacity-60">
              <Cctv className="h-4 w-4 shrink-0 text-primary" />
              <span className="line-clamp-2 min-w-0 flex-1 break-words leading-tight">{k.band ? "Ko'rilyapti" : k.nom}</span>
              {k.ptz && <Move aria-label="Buriladigan kamera" className="h-3.5 w-3.5 shrink-0 text-muted-foreground" />}
            </button>
          ))}
          {kameralar.length > KORINADI && (
            <button type="button" onClick={() => setHammasi(!hammasi)} className="col-span-2 min-h-11 text-sm font-semibold text-primary">
              {hammasi ? "Yig'ish" : `Yana ${kameralar.length - KORINADI} ta kamera`}
            </button>
          )}
        </div>
      )}
    </div>
  );
}
