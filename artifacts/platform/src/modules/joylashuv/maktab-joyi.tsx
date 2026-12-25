// Maktab joylashuvi va qurilmalar shu joyda turgani. Direktor va admin belgilaydi, boshqa rahbariyat ko'radi.
import { useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { DoorOpen, Loader2, Pencil, Tablet } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Tanlov } from "@/components/forma";
import { uzunlikMatni, Xarita, XaritadaOchish, type Belgi, type Nuqta } from "@/components/xarita";
import { toast } from "@/hooks/use-toast";
import { api } from "@/lib/face";
import { useAuth } from "@/lib/use-auth";
import { JoyTanlash, type Gps } from "./joy-tanlash";

interface Planshet { id: string; nom: string; lat: number | null; lng: number | null; vaqt: string; holat: "joyida" | "uzoq" | "noaniq"; masofa: number | null }
interface Turniket { id: string; nom: string; lat: number | null; lng: number | null; masofa: number | null }
export interface MaktabJoy { id: number; nom: string; lat: number | null; lng: number | null; radius: number; kim: string; tahrir: boolean; planshetlar: Planshet[]; turniketlar: Turniket[] }
type Tahrir = { tur: "maktab" } | { tur: "turniket"; t: Turniket };

const payt = (iso: string) => new Date(iso).toLocaleString("ru-RU", { timeZone: "Asia/Tashkent", day: "2-digit", month: "2-digit", hour: "2-digit", minute: "2-digit" });
const RADIUS = [["100", "100 m"], ["200", "200 m"], ["500", "500 m"]] as const;
const joyi = (x: { lat: number | null; lng: number | null }): Nuqta | null => (x.lat === null || x.lng === null ? null : { lat: x.lat, lng: x.lng });

export const useMaktabJoyi = (id: number | null | undefined, yoq = true) => useQuery<MaktabJoy, Error>({ queryKey: ["maktab-joyi", id], queryFn: () => api(`/maktablar/${id}/joy`), enabled: !!id && yoq, retry: false });

export function MaktabJoyi({ id }: { id: number }) {
  const qc = useQueryClient();
  const { data: m, error } = useMaktabJoyi(id);
  const [tahrir, setTahrir] = useState<Tahrir | null>(null);
  const [yangi, setYangi] = useState<Nuqta | null>(null);
  const [gps, setGps] = useState<Gps | null>(null);
  const gpsShart = useAuth().user?.role !== "admin";
  const [radius, setRadius] = useState("200");
  const [band, setBand] = useState(false);

  if (error) return <p role="alert" className="py-6 text-center text-muted-foreground">{error.message}</p>;
  if (!m) return <Loader2 className="mx-auto my-12 h-7 w-7 animate-spin text-primary" />;
  const joy = joyi(m);
  const boshla = (t: Tahrir) => { setTahrir(t); setRadius(String(m.radius)); setGps(null); setYangi(gpsShart ? null : t.tur === "maktab" ? joy : joyi(t.t) ?? joy); };

  async function saqla() {
    if (!tahrir || !yangi) return;
    setBand(true);
    try {
      await api(tahrir.tur === "maktab" ? `/maktablar/${id}/joy` : `/turniketlar/${tahrir.t.id}/joy`, { method: "PUT", body: JSON.stringify({ ...yangi, gps, radius: Number(radius) }) });
      toast({ title: "Joy saqlandi" });
      for (const k of ["maktab-joyi", "tuman-umumiy", "tuman-maktab"]) void qc.invalidateQueries({ queryKey: [k] });
      setTahrir(null);
    } catch (e) { toast({ variant: "destructive", title: (e as Error).message }); }
    setBand(false);
  }

  if (tahrir) return (
    <div className="space-y-4">
      {tahrir.tur === "turniket" && <h3 className="font-semibold">{tahrir.t.nom}</h3>}
      <JoyTanlash nom="Joyni belgilash" gpsShart={gpsShart} boshi={yangi} ozgardi={(p, g) => { setYangi(p); setGps(g); }} />
      {gpsShart && <p className="text-sm text-muted-foreground">Joyni shu yerning o'zida turib belgilang.</p>}
      {tahrir.tur === "maktab" && (
        <div className="space-y-2"><p className="text-sm font-medium">Planshet maktabdan qancha uzoqda turishi mumkin</p><Tanlov nom="Ruxsat etilgan masofa" qiymat={radius} tanla={(v: string) => setRadius(v)} variantlar={RADIUS} /></div>
      )}
      <div className="flex gap-2">
        <Button className="h-12 flex-1" disabled={band || !yangi} onClick={() => void saqla()}>{band && <Loader2 className="h-4 w-4 animate-spin" />} Saqlash</Button>
        <Button variant="outline" className="h-12" onClick={() => setTahrir(null)}>Bekor qilish</Button>
      </div>
    </div>
  );

  if (!joy) return (
    <div className="rounded-2xl border border-dashed p-6 text-center">
      <p className="text-muted-foreground">Maktab joyi hali belgilanmagan.</p>
      {m.tahrir ? <Button className="mt-4 h-12" onClick={() => boshla({ tur: "maktab" })}>Xaritada belgilash</Button> : <p className="mt-1 text-sm text-muted-foreground">Uni direktor yoki admin belgilaydi.</p>}
    </div>
  );

  const belgilar: Belgi[] = [
    ...m.planshetlar.flatMap((p) => (joyi(p) && p.holat !== "noaniq" ? [{ id: p.id, ...joyi(p)!, matn: "Planshet", tus: p.holat === "uzoq" ? "bg-rose-700" : "bg-emerald-700" }] : [])),
    ...m.turniketlar.flatMap((t) => (joyi(t) ? [{ id: t.id, ...joyi(t)!, matn: t.nom, tus: "bg-slate-700" }] : [])),
    { id: "maktab", ...joy, matn: m.nom },
  ];
  return (
    <div className="space-y-4">
      <Xarita nom={`${m.nom} xaritada`} markaz={joy} belgilar={belgilar} doira={{ joy, metr: m.radius }} />
      <XaritadaOchish joy={joy} />
      {m.tahrir && <Button variant="outline" className="h-11 w-full" onClick={() => boshla({ tur: "maktab" })}><Pencil className="h-4 w-4" /> Joyni o'zgartirish</Button>}
      <section>
        <h3 className="font-semibold">Qurilmalar</h3>
        {!m.planshetlar.length && !m.turniketlar.length ? <p className="py-3 text-sm text-muted-foreground">Planshetda Face ID ochilganda uning joyi shu yerda ko'rinadi.</p> : (
          <ul className="divide-y">
            {m.planshetlar.map((p) => (
              <li key={p.id} className="flex items-center gap-3 py-3">
                <Tablet className="h-5 w-5 shrink-0 text-primary" />
                <span className="min-w-0 flex-1"><b className="block break-words font-medium">Planshet{p.nom && ` (${p.nom})`}</b><span className="text-sm text-muted-foreground">Oxirgi marta {payt(p.vaqt)}</span></span>
                <span className={`shrink-0 text-right text-sm font-semibold ${p.holat === "uzoq" ? "text-rose-700 dark:text-rose-300" : p.holat === "joyida" ? "text-emerald-700 dark:text-emerald-300" : "text-muted-foreground"}`}>
                  {p.holat === "uzoq" ? "Boshqa joyda" : p.holat === "joyida" ? "Joyida" : "Joyi noaniq"}{p.masofa !== null && <span className="block font-normal text-muted-foreground">{uzunlikMatni(p.masofa)}</span>}</span>
              </li>
            ))}
            {m.turniketlar.map((t) => (
              <li key={t.id} className="flex items-center gap-3 py-3">
                <DoorOpen className="h-5 w-5 shrink-0 text-primary" />
                <span className="min-w-0 flex-1"><b className="block break-words font-medium">{t.nom}</b><span className="text-sm text-muted-foreground">{t.masofa === null ? "Turniket, maktab joyida" : `Turniket, maktab nuqtasidan ${uzunlikMatni(t.masofa)}`}</span></span>
                {m.tahrir && <Button variant="outline" className="h-11 shrink-0" onClick={() => boshla({ tur: "turniket", t })}>Belgilash</Button>}
              </li>
            ))}
          </ul>
        )}
        <p className="mt-2 text-sm text-muted-foreground">Planshet {uzunlikMatni(m.radius)} dan uzoqda ishlasa, direktor va adminga xabar boradi. Davomat to'xtamaydi.</p>
      </section>
    </div>
  );
}
