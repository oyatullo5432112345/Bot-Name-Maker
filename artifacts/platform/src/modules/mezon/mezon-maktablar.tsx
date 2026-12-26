// Admin: qaysi maktab BSB va CHSB tizimida baholaydi. Bir nechta maktabga birdan belgilanadi
import { useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { Loader2, School } from "lucide-react";
import { Tanlov } from "@/components/forma";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { useToast } from "@/hooks/use-toast";
import { api } from "@/lib/face";
import { TIZIMLAR, nomi } from "./mezon-sozlama";

interface Maktab { id: number; nom: string; dan: number | null }

export function MezonMaktablar() {
  const qc = useQueryClient();
  const { toast } = useToast();
  const { data = [] } = useQuery<Maktab[]>({ queryKey: ["mezon-maktablar"], queryFn: () => api("/mezon/maktablar") });
  const [ochiq, setOchiq] = useState(false);
  const [tanlangan, setTanlangan] = useState<number[]>([]);
  const [q, setQ] = useState<string>("5");
  const [band, setBand] = useState(false);
  const yoqilgan = data.filter((m) => m.dan !== null).length, hammasi = data.length > 0 && tanlangan.length === data.length;

  async function saqla() {
    setBand(true);
    try {
      const { soni } = await api<{ soni: number }>("/mezon/maktablar", { method: "PATCH", body: JSON.stringify({ idlar: tanlangan, dan: Number(q) || null }) });
      await Promise.all(["mezon-maktablar", "mezon-holat"].map((k) => qc.invalidateQueries({ queryKey: [k] })));
      toast({ title: `${soni} ta maktabga belgilandi` }); setOchiq(false);
    } catch (e) { toast({ variant: "destructive", title: "Saqlanmadi", description: (e as Error).message }); }
    setBand(false);
  }
  return (
    <>
      <button type="button" onClick={() => { setTanlangan([]); setOchiq(true); }} className="flex min-h-14 w-full items-center gap-3 px-4 py-2.5 text-left">
        <School className="h-5 w-5 shrink-0 text-muted-foreground" />
        <span className="min-w-0 flex-1"><span className="block font-semibold">Hamma maktablar tizimi</span><span className="block text-sm text-muted-foreground">{`BSB va CHSB: ${yoqilgan} / ${data.length}`}</span></span>
        <span className="shrink-0 text-sm font-medium text-primary">Belgilash</span>
      </button>
      <Dialog open={ochiq} onOpenChange={setOchiq}>
        <DialogContent className="flex max-h-[92dvh] max-w-md flex-col gap-4 overflow-hidden">
          <DialogHeader><DialogTitle>Hamma maktablar tizimi</DialogTitle><DialogDescription>Maktablarni belgilang va tizimni tanlang. Qo'yilgan baho va ballar o'chmaydi.</DialogDescription></DialogHeader>
          <label className="flex min-h-11 cursor-pointer items-center gap-3 rounded-xl bg-muted px-4 font-medium"><input type="checkbox" className="h-5 w-5 shrink-0 accent-primary" checked={hammasi} onChange={() => setTanlangan(hammasi ? [] : data.map((m) => m.id))} /> <span className="flex-1">Hammasi</span> <span className="tabular-nums text-muted-foreground">{`${tanlangan.length} / ${data.length}`}</span></label>
          <ul className="-mt-2 min-h-0 flex-1 divide-y overflow-y-auto rounded-xl border">
            {data.map((m) => (
              <li key={m.id}><label className="flex min-h-12 cursor-pointer items-center gap-3 px-4 py-2">
                <input type="checkbox" className="h-5 w-5 shrink-0 accent-primary" checked={tanlangan.includes(m.id)} onChange={(e) => setTanlangan(e.target.checked ? [...tanlangan, m.id] : tanlangan.filter((x) => x !== m.id))} />
                <span className="min-w-0 flex-1"><span className="block break-words font-medium leading-snug">{m.nom}</span><span className={`block text-sm ${m.dan === null ? "text-muted-foreground" : "text-emerald-700 dark:text-emerald-300"}`}>{nomi(m.dan)}</span></span>
              </label></li>
            ))}
          </ul>
          <Tanlov nom="Baholash tizimi" qiymat={q} tanla={setQ} variantlar={TIZIMLAR} />
          <Button className="h-12 w-full shrink-0 text-base" disabled={band || !tanlangan.length} onClick={() => void saqla()}>{band && <Loader2 className="h-5 w-5 animate-spin" />} Belgilash</Button>
        </DialogContent>
      </Dialog>
    </>
  );
}
