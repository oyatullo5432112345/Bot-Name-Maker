// Har xil yozilgan familya va ismlar bo'lsa chiqadi, bitta tugma bilan hammasi bir xil yozuvga keladi.
import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { ArrowRight, Loader2, SpellCheck } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { toast } from "@/hooks/use-toast";
import { api } from "@/lib/face";
import { currentViewMaktab } from "@/lib/view-school";

export function IsmTartibi() {
  const qc = useQueryClient();
  const [ochiq, setOchiq] = useState(false);
  const { data } = useQuery<{ soni: number; namuna: { eski: string; yangi: string }[] }>({ queryKey: ["ism-tartibi", currentViewMaktab()], queryFn: () => api("/ismlar/tartib"), retry: false });
  const tuzat = useMutation({
    mutationFn: () => api<{ soni: number }>("/ismlar/tartib", { method: "POST" }),
    onSuccess: async (r) => { setOchiq(false); toast({ title: `${r.soni} ta ism tartiblandi` }); await qc.invalidateQueries(); },
    onError: (e: Error) => toast({ variant: "destructive", title: "Xatolik", description: e.message }),
  });
  if (!data?.soni) return null;
  return (
    <div className="flex items-center gap-3 rounded-xl border bg-card p-4">
      <SpellCheck className="h-5 w-5 shrink-0 text-primary" />
      <p className="min-w-0 flex-1 text-sm"><b className="block text-base">{data.soni} ta ism har xil yozilgan</b><span className="text-muted-foreground">Katta harf, kirill yoki turli belgi</span></p>
      <Button size="sm" onClick={() => setOchiq(true)}>Tartiblash</Button>
      <Dialog open={ochiq} onOpenChange={setOchiq}>
        <DialogContent className="flex max-h-[88dvh] max-w-md flex-col gap-3 p-4 sm:p-6">
          <DialogHeader className="pr-6 text-left">
            <DialogTitle>Ismlarni tartiblash</DialogTitle>
            <DialogDescription>{data.soni} ta ism shu ko'rinishga keladi. Eski yozuvi bazada saqlanadi.</DialogDescription>
          </DialogHeader>
          <ul className="min-h-0 flex-1 divide-y overflow-y-auto rounded-xl border px-3 text-sm">
            {data.namuna.map((n) => (
              <li key={n.eski} className="py-2">
                <span className="block break-words text-muted-foreground">{n.eski}</span>
                <span className="flex items-start gap-1.5 break-words font-medium"><ArrowRight className="mt-0.5 h-4 w-4 shrink-0 text-primary" />{n.yangi}</span>
              </li>
            ))}
          </ul>
          {data.soni > data.namuna.length && <p className="text-xs text-muted-foreground">Yana {data.soni - data.namuna.length} ta.</p>}
          <Button disabled={tuzat.isPending} onClick={() => tuzat.mutate()}>{tuzat.isPending && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}Hammasini tartiblash</Button>
        </DialogContent>
      </Dialog>
    </div>
  );
}
