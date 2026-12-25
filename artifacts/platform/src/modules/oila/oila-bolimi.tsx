// Varaqadagi "Oila" bo'limi: qarindoshlar ro'yxati, qo'shish va farzand hisobiga o'tish.
import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Loader2, LogIn, Phone, Plus, X } from "lucide-react";
import { Tanlov } from "@/components/forma";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { toast } from "@/hooks/use-toast";
import { api } from "@/lib/face";
import { tasdiqla } from "@/lib/tasdiq";

export interface OilaAzo { id: string; tur: "oquvchi" | "xodim" | "tashqi"; ism: string; izoh: string; telefon: string; aloqa: string; faol: boolean; kirish: boolean }
interface Oila { azolar: OilaAzo[]; tahrir: boolean; aloqalar: string[] }
interface Topilgan { tur: "oquvchi" | "xodim"; id: string; ism: string; izoh: string }

/** O'z oilasi (sorov bo'sh) yoki varaqa egasiniki */
export const useOila = (sorov = "", yoqilgan = true) =>
  useQuery<Oila>({ queryKey: ["oila", sorov], queryFn: () => api(`/oila${sorov}`), enabled: yoqilgan, staleTime: 10 * 60_000, retry: false });

/** Aka-uka hisobiga parolsiz o'tadi; sahifa boshidan ochiladi, eski hisobning ma'lumoti qolmaydi */
export async function hisobgaOt(a: OilaAzo): Promise<void> {
  try {
    const r = await api<{ token: string }>("/oila/almash", { method: "POST", body: JSON.stringify({ id: a.id }) });
    localStorage.setItem("talim_auth_token", r.token);
    window.location.assign(`${import.meta.env.BASE_URL}dashboard`);
  } catch (e) { toast({ variant: "destructive", title: "Hisobga o'tilmadi", description: (e as Error).message }); }
}

function Qoshish({ sorov, aloqalar, yop }: { sorov: string; aloqalar: string[]; yop: () => void }) {
  const qc = useQueryClient();
  const [tur, setTur] = useState<"maktab" | "tashqi">("maktab");
  const [q, setQ] = useState("");
  const [kim, setKim] = useState<Topilgan | null>(null);
  const [ism, setIsm] = useState("");
  const [telefon, setTelefon] = useState("");
  const [aloqa, setAloqa] = useState("");
  const { data = [], isFetching } = useQuery<Topilgan[]>({ queryKey: ["oila-izla", q.trim()], queryFn: () => api(`/oila/izla?q=${encodeURIComponent(q.trim())}`), enabled: tur === "maktab" && !kim && q.trim().length >= 3 });
  const saqla = useMutation({
    mutationFn: () => api(`/oila/azo${sorov}`, { method: "POST", body: JSON.stringify(tur === "maktab" ? { shaxs: kim!.id, tur: kim!.tur, aloqa } : { ism, telefon, aloqa }) }),
    onSuccess: async () => { toast({ title: "Oilaga qo'shildi" }); yop(); await qc.invalidateQueries({ queryKey: ["oila"] }); },
    onError: (e: Error) => toast({ variant: "destructive", title: "Qo'shilmadi", description: e.message }),
  });
  return (
    <Dialog open onOpenChange={(o) => !o && yop()}>
      <DialogContent className="max-h-[92dvh] max-w-md overflow-y-auto p-5">
        <DialogHeader className="pr-6 text-left"><DialogTitle>Qarindosh qo'shish</DialogTitle><DialogDescription>Bir oiladagi o'quvchilar bitta telefonda bir-birining hisobiga parolsiz o'ta oladi.</DialogDescription></DialogHeader>
        <form className="space-y-4" onSubmit={(e) => { e.preventDefault(); saqla.mutate(); }}>
          <Tanlov nom="Kim qo'shiladi" qiymat={tur} tanla={(v: "maktab" | "tashqi") => setTur(v)} variantlar={[["maktab", "Maktabda bor"], ["tashqi", "Ota-ona yoki boshqa"]]} />
          {tur === "maktab" ? kim ? (
            <div className="flex min-h-12 items-center gap-2 rounded-xl border px-3"><span className="min-w-0 flex-1 break-words font-medium">{kim.ism} <span className="font-normal text-muted-foreground">{kim.izoh}</span></span><Button type="button" variant="ghost" size="icon" className="h-11 w-11" aria-label="Boshqasini tanlash" onClick={() => setKim(null)}><X className="h-4 w-4" /></Button></div>
          ) : (
            <div className="space-y-1.5"><Label htmlFor="o-q">O'quvchi yoki xodim ismi</Label>
              <Input id="o-q" autoComplete="off" value={q} onChange={(e) => setQ(e.target.value)} placeholder="Kamida 3 harf" className="h-11" />
              {q.trim().length >= 3 && <ul className="max-h-56 divide-y overflow-y-auto rounded-xl border">{data.map((t) => <li key={t.id}><button type="button" onClick={() => { setKim(t); if (t.tur === "oquvchi") setAloqa("Farzand"); }} className="flex min-h-11 w-full items-center justify-between gap-2 px-3 py-2 text-left text-sm"><span className="min-w-0 break-words">{t.ism}</span><span className="shrink-0 text-muted-foreground">{t.izoh}</span></button></li>)}
                {data.length === 0 && <li className="p-3 text-center text-sm text-muted-foreground">{isFetching ? "Izlanmoqda…" : "Topilmadi"}</li>}</ul>}
            </div>
          ) : (
            <>
              <div className="space-y-1.5"><Label htmlFor="o-ism">Familiya va ismi</Label><Input id="o-ism" required maxLength={120} value={ism} onChange={(e) => setIsm(e.target.value)} className="h-11" /></div>
              <div className="space-y-1.5"><Label htmlFor="o-tel">Telefoni</Label><Input id="o-tel" type="tel" inputMode="tel" value={telefon} onChange={(e) => setTelefon(e.target.value)} placeholder="+998 90 123 45 67" className="h-11" /></div>
            </>
          )}
          <div className="space-y-1.5"><Label>Oilada kim</Label>
            <Select value={aloqa} onValueChange={setAloqa}><SelectTrigger className="h-11" aria-label="Oilada kim"><SelectValue placeholder="Tanlang" /></SelectTrigger><SelectContent>{aloqalar.map((a) => <SelectItem key={a} value={a}>{a}</SelectItem>)}</SelectContent></Select></div>
          <Button className="h-11 w-full" disabled={saqla.isPending || !aloqa || (tur === "maktab" ? !kim : ism.trim().length < 3)}>{saqla.isPending && <Loader2 className="h-4 w-4 animate-spin" />}Qo'shish</Button>
        </form>
      </DialogContent>
    </Dialog>
  );
}

export function OilaBolimi({ sorov }: { sorov: string }) {
  const qc = useQueryClient();
  const { data } = useOila(sorov);
  const [qosh, setQosh] = useState(false);
  const [band, setBand] = useState<string | null>(null);
  if (!data || (!data.tahrir && data.azolar.length === 0)) return null;
  const olib = async (a: OilaAzo) => {
    if (!(await tasdiqla({ savol: "Oiladan chiqarilsinmi?", matn: a.ism, tugma: "Chiqarish" }))) return;
    try { await api(`/oila/azo/${a.id}${sorov}`, { method: "DELETE" }); await qc.invalidateQueries({ queryKey: ["oila"] }); }
    catch (e) { toast({ variant: "destructive", title: "Bajarilmadi", description: (e as Error).message }); }
  };
  return (
    <section id="oila" className="rounded-2xl border bg-card p-4">
      <div className="flex min-h-10 items-center justify-between gap-3"><h2 className="font-semibold">Oila</h2>
        {data.tahrir && <Button size="sm" variant="outline" className="h-10" onClick={() => setQosh(true)}><Plus className="h-4 w-4" /> Qo'shish</Button>}</div>
      {data.azolar.length === 0 ? <p className="mt-1 text-sm text-muted-foreground">Aka-uka, opa-singil yoki ota-onasi hali qo'shilmagan.</p> : (
        <ul className="mt-2 divide-y">
          {data.azolar.map((a) => (
            <li key={a.id} className="flex min-h-14 items-center gap-2 py-2">
              <span className="min-w-0 flex-1"><span className="block break-words font-medium">{a.ism}</span>
                <span className="block text-sm text-muted-foreground">{[a.aloqa, a.tur === "xodim" ? "maktab xodimi" : a.izoh, !a.faol && "arxivda"].filter(Boolean).join(", ")}</span></span>
              {a.telefon && <Button asChild variant="ghost" size="icon" className="h-11 w-11 shrink-0 text-primary"><a href={`tel:${a.telefon}`} aria-label={`${a.ism}: qo'ng'iroq`}><Phone className="h-4 w-4" /></a></Button>}
              {a.kirish && <Button size="sm" className="h-10 shrink-0" disabled={band !== null} onClick={async () => { setBand(a.id); await hisobgaOt(a); setBand(null); }}>{band === a.id ? <Loader2 className="h-4 w-4 animate-spin" /> : <LogIn className="h-4 w-4" />} O'tish</Button>}
              {data.tahrir && <Button variant="ghost" size="icon" className="h-11 w-11 shrink-0 text-muted-foreground" aria-label={`${a.ism}: oiladan chiqarish`} onClick={() => void olib(a)}><X className="h-4 w-4" /></Button>}
            </li>
          ))}
        </ul>
      )}
      {qosh && <Qoshish sorov={sorov} aloqalar={data.aloqalar} yop={() => setQosh(false)} />}
    </section>
  );
}
