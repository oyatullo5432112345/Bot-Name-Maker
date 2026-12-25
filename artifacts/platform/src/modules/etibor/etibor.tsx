// E'tibor kerak: ko'p kelmayotgan yoki bahosi tushayotgan o'quvchilar. Sinf rahbari o'z sinfini, rahbariyat maktabini ko'radi.
import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Check, ChevronRight, Loader2, Phone } from "lucide-react";
import { Link } from "wouter";
import { BolimSarlavha } from "@/components/bolim-sarlavha";
import { Button } from "@/components/ui/button";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { toast } from "@/hooks/use-toast";
import { compareClass } from "@/lib/class-order";
import { api } from "@/lib/face";
import { matnSora } from "@/lib/tasdiq";
import { currentViewMaktab } from "@/lib/view-school";

interface Qator { login: string; ism: string; sinf: string; telefon: string; daraja: "qizil" | "sariq"; sabablar: string[]; ish: { kim: string; izoh: string; sana: string } | null }
const useEtibor = () => useQuery<{ sinf: string | null; oquvchilar: Qator[] }, Error>({ queryKey: ["etibor", currentViewMaktab()], queryFn: () => api("/etibor"), retry: false, staleTime: 5 * 60_000 });

/** Bosh sahifada: hech kim bo'lmasa ko'rinmaydi */
export function EtiborKartasi() {
  const { data } = useEtibor();
  const soni = data?.oquvchilar.filter((o) => !o.ish).length ?? 0;
  if (!soni) return null;
  return <Link href="/etibor" className="flex min-h-14 items-center justify-between gap-3 rounded-2xl border border-red-500/45 bg-red-500/10 px-4 py-3 font-semibold"><span>{soni} o'quvchiga e'tibor kerak</span><ChevronRight className="h-5 w-5 shrink-0" /></Link>;
}

function Bitta({ o, sinfBilan, belgila, band }: { o: Qator; sinfBilan: boolean; belgila: (o: Qator) => void; band: boolean }) {
  return (
    <li className="space-y-2 rounded-2xl border bg-card p-4">
      <div className="flex items-start gap-3">
        <span className={`mt-1.5 h-2.5 w-2.5 shrink-0 rounded-full ${o.daraja === "qizil" ? "bg-red-500" : "bg-amber-500"}`} role="img" aria-label={o.daraja === "qizil" ? "Jiddiy" : "Kuzatish kerak"} />
        <span className="min-w-0 flex-1"><b className="block break-words font-semibold leading-snug">{o.ism}</b>{o.sabablar.map((s) => <span key={s} className="mt-0.5 block text-sm text-muted-foreground">{s}</span>)}</span>
        {sinfBilan && <span className="shrink-0 text-sm font-medium text-muted-foreground">{o.sinf}</span>}
      </div>
      {o.ish ? <p className="rounded-xl bg-muted/60 px-3 py-2 text-sm">{o.ish.sana}, {o.ish.kim}{o.ish.izoh && `: ${o.ish.izoh}`}</p> : (
        <div className="flex gap-2">
          {o.telefon && <Button asChild variant="outline" className="h-11 flex-1"><a href={`tel:${o.telefon}`}><Phone className="h-4 w-4" /> Qo'ng'iroq</a></Button>}
          <Button variant={o.telefon ? "default" : "outline"} className="h-11 flex-1" disabled={band} onClick={() => belgila(o)}><Check className="h-4 w-4" /> Gaplashdim</Button>
        </div>
      )}
    </li>
  );
}

export default function EtiborSahifa() {
  const qc = useQueryClient();
  const { data, isPending, error } = useEtibor();
  const [sinf, setSinf] = useState("hammasi");
  const ish = useMutation({
    mutationFn: (v: { login: string; izoh: string }) => api("/etibor/gaplashdim", { method: "POST", body: JSON.stringify(v) }),
    onSuccess: async () => { toast({ title: "Belgilandi" }); await qc.invalidateQueries({ queryKey: ["etibor"] }); },
    onError: (e: Error) => toast({ variant: "destructive", title: "Saqlanmadi", description: e.message }),
  });
  const belgila = async (o: Qator) => {
    const izoh = await matnSora({ savol: `${o.ism} bo'yicha gaplashdingizmi?`, matn: "Nima deyishdi? Bo'sh qoldirsa ham bo'ladi. O'quvchi 14 kun \"Gaplashilgan\" qatorida turadi.", tugma: "Saqlash" });
    if (izoh !== null) ish.mutate({ login: o.login, izoh });
  };
  const sinflar = [...new Set(data?.oquvchilar.map((o) => o.sinf))].sort(compareClass);
  const korinadi = data?.oquvchilar.filter((o) => sinf === "hammasi" || o.sinf === sinf) ?? [];
  const kutadi = korinadi.filter((o) => !o.ish), gaplashilgan = korinadi.filter((o) => o.ish);
  const royxat = (l: Qator[]) => <ul className="grid gap-2.5 md:grid-cols-2">{l.map((o) => <Bitta key={o.login} o={o} sinfBilan={!data?.sinf} belgila={(x) => void belgila(x)} band={ish.isPending} />)}</ul>;
  return (
    <div className="mx-auto max-w-4xl space-y-4 pb-8">
      <BolimSarlavha rasm="faollik" nom="E'tibor kerak" izoh="Ko'p kelmayotgan yoki bahosi tushayotgan o'quvchilar" />
      {isPending ? <div className="flex justify-center py-12"><Loader2 className="h-7 w-7 animate-spin text-primary" /></div>
        : error ? <p role="alert" className="rounded-2xl border bg-card p-6 text-center text-muted-foreground">{error.message}</p> : (
          <>
            {!data.sinf && sinflar.length > 1 && (
              <Select value={sinf} onValueChange={setSinf}><SelectTrigger className="h-11 sm:w-56" aria-label="Sinf"><SelectValue /></SelectTrigger>
                <SelectContent><SelectItem value="hammasi">Hamma sinflar</SelectItem>{sinflar.map((s) => <SelectItem key={s} value={s}>{s}</SelectItem>)}</SelectContent></Select>
            )}
            {kutadi.length ? royxat(kutadi) : <p className="rounded-2xl border bg-card p-6 text-center text-muted-foreground">Hozir e'tibor kerak bo'lgan o'quvchi yo'q.</p>}
            {gaplashilgan.length > 0 && <section className="space-y-2.5"><h2 className="pt-2 font-semibold">Gaplashilgan</h2>{royxat(gaplashilgan)}</section>}
            <p className="text-sm text-muted-foreground">Face ID ishlagan oxirgi 20 dars kuni va oxirgi 3 oy baholari hisobga olinadi. Yuzi kiritilmagan o'quvchining davomati bu yerga kirmaydi.</p>
          </>
        )}
    </div>
  );
}
