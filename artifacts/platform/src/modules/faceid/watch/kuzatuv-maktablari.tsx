// "Kuzatuv" bo'limi: hamma maktablar ro'yxati. Maktab bosilsa, kameralari ochiladi
import { useState } from "react";
import { ChevronRight, Loader2, Search } from "lucide-react";
import { Link } from "wouter";
import { Input } from "@/components/ui/input";
import { useJonliMaktablar, type JonliMaktab } from "./jonli-qator";

const soni = (m: JonliMaktab) => m.kiosklar.filter((k) => k.nom).length;
const yuzlar = (m: JonliMaktab) => m.kiosklar.length - soni(m);
const holat = (m: JonliMaktab): [rang: string, matn: string[]] => {
  const bor = [yuzlar(m) && `${yuzlar(m)} ta Face ID ulangan`, soni(m) && `${soni(m)} ta kamera ulangan`].filter((x) => !!x) as string[];
  return bor.length ? ["bg-emerald-500", bor] : m.kamera_bor ? ["bg-amber-500", ["Kameralar kompyuteri ulanmagan"]] : ["bg-muted-foreground/40", ["Hozir ulangan qurilma yo'q"]];
};

export function KuzatuvMaktablari() {
  const { data, error } = useJonliMaktablar(true);
  const [q, setQ] = useState("");
  if (!data) return error ? <p className="py-10 text-center text-muted-foreground">{(error as Error).message}</p> : <Loader2 className="mx-auto my-12 h-6 w-6 animate-spin text-muted-foreground" />;
  const soz = q.trim().toLowerCase();
  const daraja = (m: JonliMaktab) => (m.kiosklar.length ? 0 : m.kamera_bor ? 1 : 2);
  const list = data.filter((m) => !soz || String(m.id) === soz || m.nom.toLowerCase().includes(soz)).sort((a, b) => daraja(a) - daraja(b) || a.id - b.id);
  return (
    <div className="space-y-3">
      {data.length > 5 && (
        <div className="relative">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
          <Input className="h-11 pl-9" placeholder="Maktab raqami yoki nomi" aria-label="Maktab qidirish" value={q} onChange={(e) => setQ(e.target.value)} />
        </div>
      )}
      <ul className="grid gap-2 md:grid-cols-2">
        {list.map((m) => {
          const [rang, matn] = holat(m);
          return (
            <li key={m.id}>
              <Link href={`/kuzatuv/${m.id}`} className="flex min-h-16 items-center gap-3 rounded-2xl border bg-card px-3.5 py-2.5 transition-colors hover:border-primary/50">
                <span className="grid h-11 w-11 shrink-0 place-items-center rounded-xl bg-primary/15 text-lg font-bold text-primary">{m.id}</span>
                <span className="min-w-0 flex-1"><b className="block truncate font-semibold">{m.nom}</b>
                  <span className="flex flex-wrap items-center gap-x-2 text-sm text-muted-foreground"><i className={`h-2 w-2 shrink-0 rounded-full ${rang}`} />{matn.map((x) => <span key={x}>{x}</span>)}</span></span>
                <ChevronRight className="h-5 w-5 shrink-0 text-muted-foreground" />
              </Link>
            </li>
          );
        })}
      </ul>
      {!list.length && <p className="rounded-2xl border border-dashed py-10 text-center text-sm text-muted-foreground">Bunday maktab topilmadi</p>}
    </div>
  );
}
