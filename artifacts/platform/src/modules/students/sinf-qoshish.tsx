// Sinfni boshqa sinfga qo'shish yoki undan bir necha o'quvchini ko'chirish, oxirgi ko'chirishlarni ortga qaytarish.
import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { ArrowRight, Loader2, Undo2 } from "lucide-react";
import { Tanlov } from "@/components/forma";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { toast } from "@/hooks/use-toast";
import { compareClass, gradeOf } from "@/lib/class-order";
import { api } from "@/lib/face";
import { tasdiqla } from "@/lib/tasdiq";
import { currentViewMaktab } from "@/lib/view-school";

export interface SinfQisqa { id: string; name: string; teacher_name?: string | null; student_count?: number }
interface Kochish { id: string; manba: string; qabul: string; soni: number; yopildi: boolean; vaqt: string }

export function SinfQoshish({ manba, sinflar, yop }: { manba: SinfQisqa; sinflar: SinfQisqa[]; yop: () => void }) {
  const qc = useQueryClient();
  const [qabulId, setQabulId] = useState("");
  const [usul, setUsul] = useState<"hammasi" | "tanlab">("hammasi");
  const [tanlangan, setTanlangan] = useState<string[]>([]);
  const boshqalar = sinflar.filter((s) => s.id !== manba.id && gradeOf(s.name) === gradeOf(manba.name)).sort((a, b) => compareClass(a.name, b.name));
  const qabul = boshqalar.find((s) => s.id === qabulId);
  const { data: oquvchilar = [], isPending } = useQuery<{ login: string; full_name: string }[]>({
    queryKey: ["sinf-oquvchilari", manba.name, currentViewMaktab()], enabled: usul === "tanlab",
    queryFn: async () => (await api<{ login: string; full_name: string }[]>(`/students?class_name=${encodeURIComponent(manba.name)}`)).sort((a, b) => a.full_name.localeCompare(b.full_name)),
  });
  const jami = manba.student_count ?? 0, soni = usul === "hammasi" ? jami : tanlangan.length, yopiladi = soni === jami;
  const ish = useMutation({
    mutationFn: () => api<Kochish>("/sinf-kochirish", { method: "POST", body: JSON.stringify({ manba: manba.id, qabul: qabulId, ...(usul === "tanlab" && { loginlar: tanlangan }) }) }),
    onSuccess: async (r) => { toast({ title: r.yopildi ? `${r.manba} sinfi ${r.qabul} ga qo'shildi` : `${r.soni} o'quvchi ${r.qabul} ga ko'chdi` }); yop(); await qc.invalidateQueries(); },
    onError: (e: Error) => toast({ variant: "destructive", title: "Bajarilmadi", description: e.message }),
  });
  return (
    <Dialog open onOpenChange={(o) => !o && yop()}>
      <DialogContent className="flex max-h-[92dvh] max-w-lg flex-col gap-4 p-4 sm:p-6">
        <DialogHeader className="pr-6 text-left"><DialogTitle>{manba.name} sinfini qo'shish</DialogTitle><DialogDescription>Baho, davomat va tangalar o'quvchida qoladi.</DialogDescription></DialogHeader>
        <div className="-mx-1 min-h-0 flex-1 space-y-4 overflow-y-auto px-1">
          <div className="space-y-2"><p className="text-sm font-medium">Qaysi sinfga</p>
            {boshqalar.length ? <Tanlov nom="Qaysi sinfga" qiymat={qabulId} tanla={setQabulId} variantlar={boshqalar.map((s) => [s.id, `${s.name}, ${s.student_count ?? 0} o'quvchi`] as const)} />
              : <p className="text-sm text-muted-foreground">Boshqa {gradeOf(manba.name)}-sinf yo'q.</p>}
          </div>
          {boshqalar.length > 0 && jami > 0 && (
            <div className="space-y-2"><p className="text-sm font-medium">Kimlar</p>
              <Tanlov<"hammasi" | "tanlab"> nom="Kimlar" qiymat={usul} tanla={setUsul} variantlar={[["hammasi", `Hammasi (${jami})`], ["tanlab", "Tanlab"]]} />
              {usul === "tanlab" && (isPending ? <Loader2 className="mx-auto h-6 w-6 animate-spin text-primary" /> : (
                <ul className="divide-y rounded-xl border">{oquvchilar.map((o) => (
                  <li key={o.login}><label className="flex min-h-11 items-center gap-3 px-3 py-1.5 text-sm">
                    <input type="checkbox" className="h-5 w-5 shrink-0 accent-primary" checked={tanlangan.includes(o.login)} onChange={(e) => setTanlangan(e.target.checked ? [...tanlangan, o.login] : tanlangan.filter((l) => l !== o.login))} />
                    <span className="min-w-0 break-words">{o.full_name}</span></label></li>))}</ul>))}
            </div>
          )}
          {qabul && (soni > 0 || jami === 0) && (
            <div className="rounded-xl bg-muted/60 p-3 text-sm leading-relaxed">
              <p className="text-base font-semibold tabular-nums">{qabul.name} da {(qabul.student_count ?? 0) + soni} o'quvchi bo'ladi</p>
              <p className="text-muted-foreground">{yopiladi
                ? <>{manba.name} yopiladi, Telegram guruhi {qabul.name} ga ulanadi. Rahbari: {qabul.teacher_name || manba.teacher_name || "biriktirilmagan"}. {qabul.name} ning o'z dars jadvali qoladi, u bo'sh bo'lsa {manba.name} niki o'tadi.</>
                : <>{manba.name} da {jami - soni} o'quvchi qoladi.</>}</p>
            </div>
          )}
        </div>
        <Button className="h-12 w-full text-base" disabled={ish.isPending || !qabul || (soni === 0 && jami > 0)} onClick={() => ish.mutate()}>
          {ish.isPending && <Loader2 className="h-5 w-5 animate-spin" />} {qabul ? yopiladi ? `${manba.name} ni ${qabul.name} ga qo'shish` : `${soni} o'quvchini ko'chirish` : "Sinfni tanlang"}
        </Button>
      </DialogContent>
    </Dialog>
  );
}

/** Oxirgi ko'chirishlar. Eng yangisi ko'rinadi, qolganlari ochiladi */
export function KochirishTarixi() {
  const qc = useQueryClient();
  const [hammasi, setHammasi] = useState(false);
  const { data = [] } = useQuery<Kochish[]>({ queryKey: ["sinf-kochirish", currentViewMaktab()], queryFn: () => api("/sinf-kochirish"), retry: false });
  const ortga = useMutation({
    mutationFn: (k: Kochish) => api(`/sinf-kochirish/${k.id}/qaytar`, { method: "POST" }),
    onSuccess: async () => { toast({ title: "Oldingi holatiga qaytarildi" }); await qc.invalidateQueries(); },
    onError: (e: Error) => toast({ variant: "destructive", title: "Qaytarilmadi", description: e.message }),
  });
  if (!data.length) return null;
  return (
    <section className="rounded-xl border bg-card px-4 py-2">
      <ul className="divide-y">{(hammasi ? data : data.slice(0, 1)).map((k) => (
        <li key={k.id} className="flex min-h-12 items-center gap-3 py-1.5">
          <span className="min-w-0 flex-1"><b className="flex items-center gap-1.5">{k.manba} <ArrowRight className="h-4 w-4 text-primary" aria-label="qo'shildi" /> {k.qabul}</b><span className="block text-sm text-muted-foreground tabular-nums">{k.soni} o'quvchi, {k.vaqt}</span></span>
          <Button variant="outline" size="sm" className="h-10" disabled={ortga.isPending} onClick={async () => { if (await tasdiqla({ savol: "Ortga qaytarilsinmi?", matn: `${k.soni} o'quvchi ${k.manba} sinfiga qaytadi.`, tugma: "Qaytarish", xavfsiz: true })) ortga.mutate(k); }}><Undo2 className="h-4 w-4" /> Qaytarish</Button>
        </li>))}</ul>
      {data.length > 1 && !hammasi && <button type="button" className="min-h-10 text-sm font-medium text-primary" onClick={() => setHammasi(true)}>Yana {data.length - 1} ta</button>}
    </section>
  );
}
