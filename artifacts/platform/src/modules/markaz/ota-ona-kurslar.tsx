// Ota-ona sahifasi: farzandning o'quv kurslari. Kursni ota-ona o'zi qo'shadi, shu bilan markazga ruxsat beradi.
import { useState, type FormEvent } from "react";
import { useQuery } from "@tanstack/react-query";
import { Loader2, Plus } from "lucide-react";
import { Sorov } from "@/components/forma";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { toast } from "@/hooks/use-toast";
import { API_BASE } from "@/lib/face";
import { HAFTA, KursKarta, type Kurs } from "./shared";

interface Malumot { kurslar: Kurs[]; markazlar: { id: string; nom: string; manzil: string }[] }
async function sorov<T>(kalit: string, yol = "", body?: object): Promise<T> {
  const r = await fetch(`${API_BASE}/ota-ona/kurslar${yol}`, { method: body ? "POST" : "GET", headers: { "X-Ota-Ona": kalit, "Content-Type": "application/json" }, body: body && JSON.stringify(body), cache: "no-store" });
  const j = (await r.json().catch(() => null)) as (T & { error?: string }) | null;
  if (!r.ok || !j) throw new Error(j?.error ?? "Internetni tekshirib, qayta urinib ko'ring");
  return j;
}
const BOSH = { markaz_id: "", fan: "", kunlar: [] as number[], boshlanish: "", tugash: "" };

export function OtaOnaKurslar({ kalit }: { kalit: string }) {
  const { data, refetch } = useQuery<Malumot, Error>({ queryKey: ["ota-ona-kurslar", kalit], queryFn: () => sorov(kalit), refetchInterval: 60_000, retry: 1 });
  const [ochiq, setOchiq] = useState(false);
  const [f, setF] = useState(BOSH);
  const [band, setBand] = useState(false);
  const [olish, setOlish] = useState<Kurs | null>(null);
  if (!data || (!data.markazlar.length && !data.kurslar.length)) return null;

  async function bajar(ish: () => Promise<unknown>, tayyor: string) {
    setBand(true);
    try { await ish(); toast({ title: tayyor }); await refetch(); return true; }
    catch (e) { toast({ variant: "destructive", title: (e as Error).message }); return false; }
    finally { setBand(false); }
  }
  async function saqla(e: FormEvent) {
    e.preventDefault();
    if (await bajar(() => sorov(kalit, "", f), "Kurs qo'shildi")) { setF(BOSH); setOchiq(false); }
  }
  const toliq = f.markaz_id && f.fan.trim().length > 1 && f.kunlar.length && f.boshlanish && f.tugash;

  return (
    <section className="rounded-3xl border bg-card p-4">
      <h2 className="text-lg font-bold">O'quv kurslari</h2>
      {!data.kurslar.length && !ochiq && <p className="mt-1 text-muted-foreground">Farzandingiz o'quv markaziga borsa, qo'shing. Kelgani va chiqqani shu yerda ko'rinadi, botga ham xabar keladi.</p>}
      <div className="divide-y">
        {data.kurslar.map((k) => (
          <div key={k.id} className="py-4">
            <KursKarta k={k}>
              <div className="flex items-center justify-between gap-3 rounded-xl bg-muted/60 py-1 pl-3 pr-1">
                <p className="text-sm">Markazga ayting: <b className="text-base tabular-nums tracking-wider">{k.kod}</b></p>
                <Button variant="ghost" className="h-11 shrink-0 text-destructive" disabled={band} onClick={() => setOlish(k)}>O'chirish</Button>
              </div>
            </KursKarta>
          </div>
        ))}
      </div>
      {ochiq ? (
        <form onSubmit={(e) => void saqla(e)} className="mt-3 space-y-4">
          <div className="space-y-1.5"><Label htmlFor="kurs-markaz">O'quv markazi</Label>
            <select id="kurs-markaz" className="h-12 w-full rounded-xl border bg-background px-3 text-base" value={f.markaz_id} onChange={(e) => setF({ ...f, markaz_id: e.target.value })}>
              <option value="">Tanlang</option>{data.markazlar.map((m) => <option key={m.id} value={m.id}>{m.nom}</option>)}
            </select>
            <p className="text-sm text-muted-foreground">Ro'yxatda yo'q bo'lsa, qo'llab-quvvatlashga yozing.</p></div>
          <div className="space-y-1.5"><Label htmlFor="kurs-fan">Fan</Label><Input id="kurs-fan" className="h-12" maxLength={60} placeholder="Ingliz tili" value={f.fan} onChange={(e) => setF({ ...f, fan: e.target.value })} /></div>
          <div className="space-y-1.5"><Label>Dars kunlari</Label>
            <div role="group" aria-label="Dars kunlari" className="grid grid-cols-7 gap-1">
              {HAFTA.map(([n, m]) => { const on = f.kunlar.includes(n); return <button key={n} type="button" aria-pressed={on} onClick={() => setF({ ...f, kunlar: on ? f.kunlar.filter((x) => x !== n) : [...f.kunlar, n] })} className={`h-11 rounded-lg border text-sm font-medium ${on ? "border-primary bg-primary text-primary-foreground" : "bg-background"}`}>{m}</button>; })}
            </div></div>
          <div className="grid grid-cols-2 gap-3">
            {([["boshlanish", "Boshlanishi"], ["tugash", "Tugashi"]] as const).map(([n, m]) => <div key={n} className="min-w-0 space-y-1.5"><Label htmlFor={`kurs-${n}`}>{m}</Label><Input id={`kurs-${n}`} type="time" className="h-12" value={f[n]} onChange={(e) => setF({ ...f, [n]: e.target.value })} /></div>)}
          </div>
          <p className="text-sm text-muted-foreground">Markaz farzandingizning faqat ismi, sinfi va dars vaqtini ko'radi. Istalgan payt o'chirsangiz bo'ladi.</p>
          <div className="space-y-2"><Button type="submit" className="h-12 w-full text-base" disabled={band || !toliq}>{band && <Loader2 className="h-4 w-4 animate-spin" />} Ruxsat berib qo'shish</Button><Button type="button" variant="outline" className="h-12 w-full" onClick={() => setOchiq(false)}>Bekor qilish</Button></div>
        </form>
      ) : <Button variant="outline" className="mt-3 h-12 w-full text-base" onClick={() => setOchiq(true)}><Plus className="h-4 w-4" /> Kurs qo'shish</Button>}
      <Sorov savol={olish ? "Kurs o'chirilsinmi?" : null} matn="Markaz farzandingizni boshqa ko'rmaydi va xabar kelmaydi." tugma="O'chirish" yop={() => setOlish(null)} bajar={() => { if (olish) void bajar(() => sorov(kalit, `/${olish.id}/bekor`, {}), "Kurs o'chirildi"); }} />
    </section>
  );
}
