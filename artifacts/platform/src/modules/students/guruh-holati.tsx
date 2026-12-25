// Sinf kartasida: Telegram guruhi bormi va unga o'quvchilar ID ro'yxati yuborilganmi
import { useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { CheckCircle2, KeyRound, Loader2, MessageCircle, MessageCircleOff } from "lucide-react";
import { Sorov } from "@/components/forma";
import { Button } from "@/components/ui/button";
import { useToast } from "@/hooks/use-toast";
import { api } from "@/lib/face";
import { uzKun } from "@/lib/uz-date";
import { useAuth } from "@/lib/use-auth";

export interface Guruh { id: string; class_id: string; nom: string; yuborildi: string | null }
const KALIT = ["sinf-guruhlari"];

/** Rahbariyatga guruhlar ro'yxati; boshqalarga va yuklanguncha undefined */
export function useGuruhlar(): Guruh[] | undefined {
  const { user } = useAuth();
  const rahbar = ["admin", "director", "zam_direktor", "zavuch"].includes(user?.role ?? "");
  return useQuery<Guruh[], Error>({ queryKey: KALIT, queryFn: () => api<Guruh[]>("/classes/guruhlar"), enabled: rahbar }).data;
}

export function GuruhHolati({ sinf, soni, guruhlar }: { sinf: string; soni: number; guruhlar: Guruh[] }) {
  const { toast } = useToast();
  const qc = useQueryClient();
  const [sorov, setSorov] = useState<Guruh | null>(null);
  const [band, setBand] = useState("");

  async function yubor(g: Guruh) {
    setBand(g.id);
    try {
      const r = await api<{ soni: number }>(`/classes/guruhlar/${g.id}/idlar`, { method: "POST" });
      toast({ title: "Yuborildi", description: `${r.soni} ta o'quvchining ID'si «${g.nom}» guruhiga bordi.` });
    } catch (e) {
      toast({ variant: "destructive", title: "Yuborilmadi", description: (e as Error).message });
    } finally {
      await qc.invalidateQueries({ queryKey: KALIT });
      setBand("");
    }
  }

  if (!guruhlar.length) return <p className="mt-1 flex items-center gap-1.5 text-sm text-muted-foreground"><MessageCircleOff className="h-4 w-4 shrink-0" /> Telegram guruhi yo'q</p>;
  return (
    <>
      {guruhlar.map((g) => (
        <div key={g.id} className="mt-1.5 text-sm">
          <p className="flex items-start gap-1.5"><MessageCircle className="mt-0.5 h-4 w-4 shrink-0 text-sky-600 dark:text-sky-400" /><span className="min-w-0 break-words">Guruhi bor: <b className="font-semibold">{g.nom || "nomsiz"}</b></span></p>
          {g.yuborildi
            ? <p className="mt-0.5 flex items-center gap-1.5 text-emerald-700 dark:text-emerald-300"><CheckCircle2 className="h-4 w-4 shrink-0" /> <span>ID'lar yuborildi, <span className="whitespace-nowrap">{uzKun(g.yuborildi)}</span></span></p>
            : <Button variant="outline" className="mt-2 h-11" disabled={!!band || !soni} onClick={() => setSorov(g)}>{band === g.id ? <Loader2 className="h-4 w-4 animate-spin" /> : <KeyRound className="h-4 w-4" />} ID'larni yuborish</Button>}
        </div>
      ))}
      <Sorov savol={sorov && `${sinf}: ID'lar guruhga yuborilsinmi?`} matn={`«${sorov?.nom}» guruhiga ${soni} ta o'quvchining kirish ID'si boradi. Guruhdagi hamma uni ko'radi, shuning uchun guruh shu sinfniki ekanini tekshiring. Bir marta yuboriladi.`} tugma="Yuborish"
        yop={() => setSorov(null)} bajar={() => { if (sorov) void yubor(sorov); }} />
    </>
  );
}
