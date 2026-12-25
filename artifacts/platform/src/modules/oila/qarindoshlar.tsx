// Tizim topgan ehtimoliy qarindoshlar: o'quvchilar ro'yxati tepasidagi qator va tasdiqlash oynasi.
import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { UsersRound } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { toast } from "@/hooks/use-toast";
import { api } from "@/lib/face";
import { currentViewMaktab } from "@/lib/view-school";

interface Taklif { kalit: string; sabab: string; azolar: { tur: string; id: string; ism: string; izoh: string; aloqa: string }[] }
const KORSAT = 20;

function Bitta({ t, bajar, band }: { t: Taklif; bajar: (nima: "tasdiq" | "rad", ids: string[]) => void; band: boolean }) {
  const [emas, setEmas] = useState<string[]>([]);
  const ids = t.azolar.map((a) => a.id).filter((id) => !emas.includes(id));
  return (
    <li className="space-y-2 rounded-xl border p-3">
      <p className="text-xs text-muted-foreground">{t.sabab}</p>
      {t.azolar.map((a) => (
        <label key={a.id} className="flex min-h-9 items-center gap-2.5 text-sm">
          <input type="checkbox" className="h-5 w-5 shrink-0 accent-primary" checked={!emas.includes(a.id)} onChange={(e) => setEmas(e.target.checked ? emas.filter((x) => x !== a.id) : [...emas, a.id])} />
          <span className="min-w-0 flex-1 break-words font-medium">{a.ism}</span><span className="shrink-0 text-muted-foreground">{a.tur === "xodim" ? `${a.aloqa}, xodim` : a.izoh}</span>
        </label>
      ))}
      <div className="grid grid-cols-2 gap-2">
        <Button variant="outline" className="h-10" disabled={band} onClick={() => bajar("rad", ids)}>Qarindosh emas</Button>
        <Button className="h-10" disabled={band || ids.length < 2} onClick={() => bajar("tasdiq", ids)}>Bir oila</Button>
      </div>
    </li>
  );
}

export function Qarindoshlar() {
  const qc = useQueryClient();
  const [ochiq, setOchiq] = useState(false);
  const key = ["oila-takliflar", currentViewMaktab()];
  const { data = [] } = useQuery<Taklif[]>({ queryKey: key, queryFn: () => api("/oila/takliflar"), retry: false, staleTime: 5 * 60_000 });
  const ish = useMutation({
    mutationFn: (v: { nima: "tasdiq" | "rad"; kalit: string; ids: string[] }) => api(`/oila/${v.nima}`, { method: "POST", body: JSON.stringify(v) }),
    onSuccess: (_r, v) => { qc.setQueryData<Taklif[]>(key, (l) => l?.filter((t) => t.kalit !== v.kalit)); void qc.invalidateQueries({ queryKey: ["oila"] }); },
    onError: (e: Error) => { toast({ variant: "destructive", title: "Saqlanmadi", description: e.message }); void qc.invalidateQueries({ queryKey: key }); },
  });
  if (!data.length && !ochiq) return null;
  return (
    <div className="flex items-center gap-3 rounded-xl border bg-card p-4">
      <UsersRound className="h-5 w-5 shrink-0 text-primary" />
      <p className="min-w-0 flex-1 text-sm"><b className="block text-base">{data.length} ta oila topildi</b><span className="text-muted-foreground">Aka-uka va opa-singillarni tasdiqlang</span></p>
      <Button size="sm" className="h-10" onClick={() => setOchiq(true)}>Ko'rish</Button>
      <Dialog open={ochiq} onOpenChange={setOchiq}>
        <DialogContent className="flex max-h-[90dvh] max-w-lg flex-col gap-3 p-4 sm:p-6">
          <DialogHeader className="pr-6 text-left"><DialogTitle>Qarindoshlar</DialogTitle><DialogDescription>Faqat aniq bilganingizni tasdiqlang: bir oiladagi o'quvchilar bir-birining hisobiga o'ta oladi, ota-ona hammasini bitta havolada ko'radi.</DialogDescription></DialogHeader>
          {data.length === 0 ? <p className="py-8 text-center text-muted-foreground">Hammasi ko'rib chiqildi</p>
            : <ul className="min-h-0 flex-1 space-y-2.5 overflow-y-auto">{data.slice(0, KORSAT).map((t) => <Bitta key={t.kalit} t={t} band={ish.isPending} bajar={(nima, ids) => ish.mutate({ nima, kalit: t.kalit, ids })} />)}
                {data.length > KORSAT && <li className="py-2 text-center text-sm text-muted-foreground">Yana {data.length - KORSAT} ta. Yuqoridagilarni ko'rib chiqsangiz, keyingilari chiqadi.</li>}</ul>}
        </DialogContent>
      </Dialog>
    </div>
  );
}
