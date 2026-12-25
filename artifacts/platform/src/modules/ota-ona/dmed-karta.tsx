// DMED: poliklinikada ochilgan kasallik varaqasi maktabga o'zi keladi. Kirish vazirlik saytida bo'ladi.
import { useEffect, useState } from "react";
import { HeartPulse, Loader2 } from "lucide-react";
import { Sorov } from "@/components/forma";
import { Button } from "@/components/ui/button";
import { useToast } from "@/hooks/use-toast";
import { API_BASE } from "@/lib/face";

export type DmedHolat = "yoq" | "ulangan" | "uzilgan";
const NATIJA: Record<string, { title: string; description?: string; xato?: boolean }> = {
  ok: { title: "DMED ulandi", description: "Kasallik varaqasi ochilsa, davomatda o'zi sababli bo'ladi." },
  boshqa: { title: "Ulanmadi", description: "DMED'da shu farzandingizni tanlang. 16 yoshdan katta o'quvchi o'z hisobi bilan kiradi.", xato: true },
  rad: { title: "Ruxsat berilmadi", description: "DMED ulanmadi. Xohlasangiz, qayta urinib ko'ring.", xato: true },
  eskirgan: { title: "Kirish vaqti o'tib ketdi", description: "DMED'ni ulash tugmasini qayta bosing.", xato: true },
  xato: { title: "DMED javob bermadi", description: "Birozdan keyin qayta urinib ko'ring.", xato: true },
};

/** Vazirlik saytidan qaytgandagi natija. useBolalar manzilni tozalashidan oldin chaqiriladi */
export function useDmedNatija() {
  const { toast } = useToast();
  const [natija] = useState(() => NATIJA[new URLSearchParams(window.location.search).get("dmed") ?? ""]);
  useEffect(() => {
    if (!natija) return;
    window.history.replaceState(window.history.state, "", window.location.pathname);
    toast({ title: natija.title, description: natija.description, variant: natija.xato ? "destructive" : undefined });
  }, [natija]); // eslint-disable-line react-hooks/exhaustive-deps
}

async function yubor(kalit: string, yol: string): Promise<{ url?: string }> {
  const r = await fetch(`${API_BASE}/ota-ona/dmed/${yol}`, { method: "POST", headers: { "X-Ota-Ona": kalit } });
  if (!r.ok) throw new Error(((await r.json().catch(() => null)) as { error?: string } | null)?.error ?? "Internetni tekshirib, qayta urinib ko'ring");
  return r.json() as Promise<{ url?: string }>;
}

export function DmedKarta({ kalit, holat, yangila }: { kalit: string; holat: DmedHolat; yangila: () => Promise<unknown> }) {
  const { toast } = useToast();
  const [band, setBand] = useState(false);
  const [uzish, setUzish] = useState(false);
  async function bajar(yol: "boshla" | "uz") {
    setBand(true);
    try {
      const { url } = await yubor(kalit, yol);
      if (url) { window.location.assign(url); return; }
      await yangila();
      toast({ title: "DMED uzildi" });
    } catch (e) { toast({ variant: "destructive", title: "Bo'lmadi", description: (e as Error).message }); }
    setBand(false);
  }
  const ulangan = holat === "ulangan";
  return (
    <section className="rounded-3xl border bg-card p-4">
      <div className="flex items-center justify-between gap-3">
        <h2 className="flex items-center gap-2 text-lg font-bold"><HeartPulse className="h-5 w-5 text-primary" /> DMED</h2>
        {ulangan && <span className="text-sm font-semibold text-emerald-700 dark:text-emerald-300">Ulangan</span>}
      </div>
      <p className="mt-1 text-muted-foreground">{ulangan ? "Poliklinikada kasallik varaqasi ochilsa, davomatda o'zi sababli bo'ladi. Ariza yuborish shart emas."
        : holat === "uzilgan" ? "Ruxsat muddati tugagan. Kasallik varaqasi o'zi kelishi uchun qayta ulang."
        : "Bir marta ulang: poliklinikada kasallik varaqasi ochilsa, maktabga o'zi keladi. Faqat kunlari yoziladi, tashxis saqlanmaydi."}</p>
      {ulangan ? <Button variant="ghost" className="-ml-3 mt-1 h-11 px-3 text-muted-foreground" disabled={band} onClick={() => setUzish(true)}>Uzish</Button>
        : <Button variant="outline" className="mt-3 h-12 w-full text-base" disabled={band} onClick={() => void bajar("boshla")}>{band && <Loader2 className="h-4 w-4 animate-spin" />} {holat === "uzilgan" ? "Qayta ulash" : "DMED'ni ulash"}</Button>}
      <Sorov savol={uzish ? "DMED uzilsinmi?" : null} matn="Kasallik varaqasi o'zi kelmaydi. Kasal bo'lsa, ariza yuborasiz." tugma="Uzish" yop={() => setUzish(false)} bajar={() => bajar("uz")} />
    </section>
  );
}
