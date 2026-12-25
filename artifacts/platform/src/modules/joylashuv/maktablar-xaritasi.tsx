// Tuman xaritasi: hamma maktab bitta xaritada, bosilsa Google yoki Yandex xaritada ochiladi
import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Xarita, XaritadaOchish } from "@/components/xarita";

interface M { id: number; nom: string; direktor: string; lat: number | null; lng: number | null }
export function MaktablarXaritasi({ list, belgila }: { list: M[]; belgila?: (id: number) => void }) {
  const [tanlangan, setTanlangan] = useState<number | null>(null);
  const bor = list.flatMap((m) => (m.lat !== null && m.lng !== null ? [{ ...m, lat: m.lat, lng: m.lng }] : []));
  const yoq = list.filter((m) => m.lat === null || m.lng === null);
  const m = bor.find((x) => x.id === tanlangan);
  return (
    <div className="space-y-3">
      {bor.length > 0 && <Xarita nom="Maktablar xaritasi" balandlik={360} belgilar={bor.map((x) => ({ id: x.id, lat: x.lat, lng: x.lng, matn: x.nom, tus: x.id === tanlangan ? "bg-rose-700" : undefined, bos: () => setTanlangan(x.id) }))} />}
      {m ? (
        <div className="space-y-3 rounded-2xl border bg-card p-4">
          <p className="font-semibold">{m.nom}{m.direktor && <span className="block text-sm font-normal text-muted-foreground">{m.direktor}</span>}</p>
          <XaritadaOchish joy={m} />
          {belgila && <Button variant="outline" className="h-11 w-full" onClick={() => belgila(m.id)}>Joylashuv va qurilmalar</Button>}
        </div>
      ) : bor.length > 0 && <p className="text-sm text-muted-foreground">Yo'lni ochish uchun maktabni bosing.</p>}
      {yoq.length > 0 && (
        <section className="rounded-2xl border bg-card p-4">
          <h3 className="font-semibold">Joyi belgilanmagan ({yoq.length})</h3>
          {belgila ? (
            <div className="mt-3 flex flex-wrap gap-2">{yoq.map((x) => <Button key={x.id} variant="outline" className="h-11" onClick={() => belgila(x.id)}>{x.nom}</Button>)}</div>
          ) : <p className="mt-1 text-sm text-muted-foreground">{yoq.map((x) => x.nom).join(", ")}</p>}
        </section>
      )}
    </div>
  );
}
