// Sinf rahbari va rahbariyat: ota-onalardan kelgan arizalar. Bosh sahifada faqat kutayotganlari soni chiqadi.
import { useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { Check, ChevronRight, X } from "lucide-react";
import { Link } from "wouter";
import { Button } from "@/components/ui/button";
import { useToast } from "@/hooks/use-toast";
import { api } from "@/lib/face";
import { matnSora } from "@/lib/tasdiq";
import { HOLAT, kunlar, type Ariza } from "./shared";

type Qator = Ariza & { ism: string; sinf: string; qaror_kim: string };
const KEY = ["arizalar"];
const useArizalar = () => useQuery<{ arizalar: Qator[] }, Error>({ queryKey: KEY, queryFn: () => api("/arizalar"), refetchInterval: 2 * 60_000, retry: false });

export function ArizalarKartasi() {
  const { data } = useArizalar();
  const soni = data?.arizalar.filter((a) => a.holat === "kutilmoqda").length ?? 0;
  if (!soni) return null;
  return <Link href="/faceid/sorov" className="flex min-h-14 items-center justify-between gap-3 rounded-2xl border border-amber-500/50 bg-amber-500/15 px-4 py-3 font-semibold"><span>Ota-onalardan {soni} ta ariza javob kutyapti</span><ChevronRight className="h-5 w-5 shrink-0" /></Link>;
}

export function Arizalar() {
  const qc = useQueryClient();
  const { toast } = useToast();
  const { data, error } = useArizalar();
  const [band, setBand] = useState("");
  const [hammasi, setHammasi] = useState(false);
  async function qaror(a: Qator, tasdiq: boolean) {
    const javob = tasdiq ? "" : await matnSora({ savol: `${a.ism}: ariza rad etilsinmi?`, matn: "Ota-onaga nima deb yozamiz? Bo'sh qoldirsa ham bo'ladi.", tugma: "Rad etish" });
    if (javob === null) return;
    setBand(a.id);
    try { await api(`/arizalar/${a.id}/qaror`, { method: "POST", body: JSON.stringify({ tasdiq, javob }) }); toast({ title: tasdiq ? "Tasdiqlandi, davomatda sababli bo'ladi" : "Rad etildi" }); }
    catch (e) { toast({ variant: "destructive", title: "Bo'lmadi", description: (e as Error).message }); }
    finally { setBand(""); await qc.invalidateQueries({ queryKey: KEY }); }
  }
  const kutayotgan = data?.arizalar.filter((a) => a.holat === "kutilmoqda") ?? [], korilgan = data?.arizalar.filter((a) => a.holat !== "kutilmoqda") ?? [];
  return (
    <section className="rounded-2xl border bg-card p-4">
      <h2 className="text-lg font-bold">Ota-onalardan arizalar</h2>
      {error && <p role="alert" className="mt-2 text-destructive">{error.message}</p>}
      {data && !kutayotgan.length && <p className="mt-1 text-muted-foreground">Javob kutayotgan ariza yo'q.</p>}
      <ul className="divide-y">
        {[...kutayotgan, ...(hammasi ? korilgan : [])].map((a) => (
          <li key={a.id} className="py-3">
            <div className="flex items-baseline justify-between gap-3"><b className="min-w-0 break-words font-semibold leading-snug">{a.ism}</b><span className="shrink-0 text-sm text-muted-foreground">{a.sinf}</span></div>
            <p>{kunlar(a)}</p>
            <p className="break-words text-muted-foreground">{a.sabab}</p>
            {a.holat === "kutilmoqda" ? (
              <div className="mt-2 grid grid-cols-2 gap-2">
                <Button className="h-11" disabled={band === a.id} onClick={() => void qaror(a, true)}><Check className="h-4 w-4" /> Tasdiqlash</Button>
                <Button variant="outline" className="h-11" disabled={band === a.id} onClick={() => void qaror(a, false)}><X className="h-4 w-4" /> Rad etish</Button>
              </div>
            ) : <p className={`text-sm font-semibold ${HOLAT[a.holat].rang}`}>{HOLAT[a.holat].nom}, {a.qaror_kim}</p>}
          </li>
        ))}
      </ul>
      {korilgan.length > 0 && <Button variant="ghost" className="mt-1 h-11 w-full" onClick={() => setHammasi(!hammasi)}>{hammasi ? "Yig'ish" : `Ko'rib chiqilganlar (${korilgan.length})`}</Button>}
    </section>
  );
}
