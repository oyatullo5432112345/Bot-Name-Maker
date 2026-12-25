// Admin: o'quv markazlari, joyi va ulanish kaliti. Kalit faqat berilgan paytda ko'rinadi.
import { useState, type FormEvent } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { Copy, KeyRound, Loader2, Pencil, Plus } from "lucide-react";
import { Eslatma } from "@/components/forma";
import { XaritadaOchish, type Nuqta } from "@/components/xarita";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { toast } from "@/hooks/use-toast";
import { api } from "@/lib/face";
import { tasdiqla } from "@/lib/tasdiq";
import { uzSana } from "@/lib/uz-date";
import { JoyTanlash } from "@/modules/joylashuv/joy-tanlash";

interface Markaz { id: string; nom: string; manzil: string; telefon: string; platforma: string; lat: number | null; lng: number | null; faol: boolean; kalit: boolean; signal: string | null; oquvchi: number }
type Forma = Omit<Markaz, "id" | "kalit" | "signal" | "oquvchi"> & { id?: string };
const BOSH: Forma = { nom: "", manzil: "", telefon: "", platforma: "", lat: null, lng: null, faol: true };
const KALIT = ["oquv-markazlar"];
const FARGONA: Nuqta = { lat: 40.3864, lng: 71.7864 };
const xato = (e: unknown) => { toast({ variant: "destructive", title: (e as Error).message }); };

export function Markazlar() {
  const qc = useQueryClient();
  const { data, error } = useQuery<Markaz[], Error>({ queryKey: KALIT, queryFn: () => api("/admin/oquv-markazlar") });
  const [f, setF] = useState<Forma | null>(null);
  const [xarita, setXarita] = useState(false);
  const [havola, setHavola] = useState<{ nom: string; url: string; kalit: string } | null>(null);
  const [band, setBand] = useState(false);
  if (error) return <p role="alert" className="py-8 text-center text-muted-foreground">{error.message}</p>;
  if (!data) return <Loader2 className="mx-auto my-12 h-7 w-7 animate-spin text-primary" />;

  const och = (m: Forma) => { setF(m); setXarita(false); };
  async function saqla(e: FormEvent) {
    e.preventDefault();
    if (!f) return;
    setBand(true);
    try {
      const { nom, manzil, telefon, platforma, lat, lng, faol } = f;
      await api(`/admin/oquv-markazlar${f.id ? `/${f.id}` : ""}`, { method: f.id ? "PUT" : "POST", body: JSON.stringify({ nom, manzil, telefon, platforma, lat, lng, faol }) });
      toast({ title: "Saqlandi" }); setF(null); await qc.invalidateQueries({ queryKey: KALIT });
    } catch (x) { xato(x); }
    setBand(false);
  }
  async function kalitBer(m: Markaz) {
    if (m.kalit && !(await tasdiqla({ savol: "Yangi havola berilsinmi?", matn: "Oldingi havola va kalit shu zahoti ishlamay qoladi.", tugma: "Yangisini berish" }))) return;
    setBand(true);
    try { const { kalit } = await api<{ kalit: string }>(`/admin/oquv-markazlar/${m.id}/kalit`, { method: "POST" }); setHavola({ nom: m.nom, kalit, url: `${window.location.origin}/markaz#${kalit}` }); void qc.invalidateQueries({ queryKey: KALIT }); } catch (x) { xato(x); }
    setBand(false);
  }
  const nusxa = (t: string) => void navigator.clipboard.writeText(t).then(() => toast({ title: "Nusxalandi" }), () => toast({ variant: "destructive", title: "Nusxalab bo'lmadi" }));

  return (
    <>
      {data.map((m) => (
        <article key={m.id} className={`space-y-3 rounded-2xl border bg-card p-4 ${m.faol ? "" : "opacity-60"}`}>
          <div className="flex items-start justify-between gap-3">
            <div className="min-w-0"><h2 className="break-words text-lg font-semibold leading-tight">{m.nom}</h2>{m.manzil && <p className="mt-1 break-words text-sm text-muted-foreground">{m.manzil}</p>}</div>
            <Button variant="outline" size="icon" className="h-11 w-11 shrink-0" aria-label={`${m.nom}: tahrirlash`} onClick={() => och(m)}><Pencil className="h-4 w-4" /></Button>
          </div>
          <p className="text-sm">{m.oquvchi} o'quvchi{m.platforma && `, platformasi ${m.platforma}`}<span className="block text-muted-foreground">{!m.faol ? "Yopilgan" : m.signal ? `Oxirgi ulanish ${uzSana(m.signal)}` : m.kalit ? "Havola berilgan, hali ulanmagan" : "Hali ulanmagan"}</span></p>
          <XaritadaOchish joy={m.lat !== null && m.lng !== null ? { lat: m.lat, lng: m.lng } : null} matn={`${m.nom}, ${m.manzil}`} />
          {m.faol && <Button variant="outline" className="h-11 w-full" disabled={band} onClick={() => void kalitBer(m)}><KeyRound className="h-4 w-4" /> {m.kalit ? "Yangi havola berish" : "Markazga havola berish"}</Button>}
        </article>
      ))}
      <Button className="h-12 w-full text-base" onClick={() => och(BOSH)}><Plus className="h-5 w-5" /> Markaz qo'shish</Button>

      <Dialog open={!!f} onOpenChange={(o) => { if (!o) setF(null); }}>
        <DialogContent className="max-h-[92dvh] overflow-y-auto [&>*]:min-w-0">
          <DialogHeader><DialogTitle>{f?.id ? f.nom : "Yangi o'quv markazi"}</DialogTitle><DialogDescription className="sr-only">Markaz ma'lumotlari</DialogDescription></DialogHeader>
          {f && (
            <form onSubmit={(e) => void saqla(e)} className="space-y-4">
              {([["nom", "Nomi", "Registon, Farg'ona"], ["manzil", "Manzili", "Farg'ona shahri, ko'cha, mo'ljal"], ["telefon", "Telefoni", "+998 90 123 45 67"], ["platforma", "Keldi-ketdi platformasi", "Bo'lmasa, bo'sh qoldiring"]] as const).map(([n, l, p]) => (
                <div key={n} className="space-y-1.5"><Label htmlFor={`m-${n}`}>{l}</Label><Input id={`m-${n}`} className="h-12" placeholder={p} value={f[n]} onChange={(e) => setF({ ...f, [n]: e.target.value })} /></div>
              ))}
              {xarita ? <JoyTanlash nom="Markaz joyi" boshi={f.lat !== null && f.lng !== null ? { lat: f.lat, lng: f.lng } : FARGONA} ozgardi={(p) => setF((x) => x && { ...x, ...p })} />
                : <Button type="button" variant="outline" className="h-11 w-full" onClick={() => setXarita(true)}>{f.lat !== null ? "Xaritadagi joyni o'zgartirish" : "Xaritada belgilash"}</Button>}
              {f.id && <label className="flex min-h-11 items-center gap-3 text-sm"><input type="checkbox" className="h-5 w-5" checked={f.faol} onChange={(e) => setF({ ...f, faol: e.target.checked })} /> Markaz ishlayapti</label>}
              <Button type="submit" className="h-12 w-full text-base" disabled={band || f.nom.trim().length < 2}>{band && <Loader2 className="h-4 w-4 animate-spin" />} Saqlash</Button>
            </form>
          )}
        </DialogContent>
      </Dialog>

      <Dialog open={!!havola} onOpenChange={(o) => { if (!o) setHavola(null); }}>
        <DialogContent className="[&>*]:min-w-0">
          <DialogHeader><DialogTitle>{havola?.nom}</DialogTitle><DialogDescription>Havola faqat hozir ko'rinadi. Uni markaz rahbariga shaxsan yuboring.</DialogDescription></DialogHeader>
          {havola && (
            <div className="space-y-3">
              <Button className="h-12 w-full" onClick={() => nusxa(havola.url)}><Copy className="h-4 w-4" /> Xodim uchun havola</Button>
              <Button variant="outline" className="h-12 w-full" onClick={() => nusxa(havola.kalit)}><Copy className="h-4 w-4" /> Platforma uchun kalit</Button>
              <Eslatma>Havolani ochgan xodim keldi va ketdini bosadi. Markazning platformasi bo'lsa, dasturchisi kalit bilan ulaydi, yo'riqnoma /markaz sahifasida.</Eslatma>
            </div>
          )}
        </DialogContent>
      </Dialog>
    </>
  );
}
