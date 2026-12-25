// Sababli kunlar: o'quvchi o'zinikini, sinf rahbari sinfinikini, rahbariyat butun maktabnikini ko'radi. Bosilsa varaqasi ochiladi.
import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { FileText, Loader2 } from "lucide-react";
import { BolimSarlavha } from "@/components/bolim-sarlavha";
import { Tanlov } from "@/components/forma";
import { Button } from "@/components/ui/button";
import { api } from "@/lib/face";
import { useAuth } from "@/lib/use-auth";
import { ClassPick } from "@/modules/students/class-pick";
import type { Tur } from "./shared";
import { VaraqOyna } from "./varaq-oyna";

interface Davr { id: string; ism: string; sinf: string; boshi: string; oxiri: string; tur: Tur; sabab: string; kunlar: number }
const NOMI: Record<Tur, string> = { kasal: "Kasal", marosim: "Marosim", dafn: "Dafn", boshqa: "Boshqa" };
const sana = (d: string) => d.split("-").reverse().join(".");

export default function SababliSahifa() {
  const { user } = useAuth();
  const [sinf, setSinf] = useState("");
  const [tur, setTur] = useState<Tur | "">("");
  const [ochiq, setOchiq] = useState<Davr | null>(null);
  const { data, error } = useQuery<{ rahbariyat: boolean; ozi: boolean; davrlar: Davr[] }, Error>({
    queryKey: ["sababli", user?.login, sinf, tur], queryFn: () => api(`/sababli?${new URLSearchParams({ sinf, tur })}`), retry: false, staleTime: 0, placeholderData: (o) => o,
  });
  return (
    <div className="mx-auto max-w-2xl space-y-4 pb-12">
      <BolimSarlavha rasm="faollik" nom="Sababli kunlar" izoh="Qachon va nima sababdan kelmagan" />
      {data && !data.ozi && (
        <div className="space-y-3 rounded-2xl border bg-card p-4">
          {data.rahbariyat && <div className="flex gap-2"><div className="min-w-0 flex-1"><ClassPick value={sinf} onChange={setSinf} /></div>{sinf && <Button variant="outline" className="h-11 shrink-0" onClick={() => setSinf("")}>Hamma sinf</Button>}</div>}
          <Tanlov nom="Sababi" qiymat={tur} tanla={(v: Tur | "") => setTur(v)} variantlar={[["", "Hammasi"], ["kasal", NOMI.kasal], ["marosim", NOMI.marosim], ["dafn", NOMI.dafn], ["boshqa", NOMI.boshqa]]} />
        </div>
      )}
      {error ? <p role="alert" className="rounded-2xl border bg-card p-4 text-destructive">{error.message}</p>
        : !data ? <Loader2 className="mx-auto my-16 h-7 w-7 animate-spin text-muted-foreground" />
          : !data.davrlar.length ? <p className="rounded-2xl border bg-card p-4 text-muted-foreground">Sababli kun yo'q.</p> : (
            <ul className="divide-y rounded-2xl border bg-card px-4">
              {data.davrlar.map((d) => (
                <li key={d.id}>
                  <button type="button" onClick={() => setOchiq(d)} className="flex w-full items-center gap-3 py-3 text-left">
                    <span className="min-w-0 flex-1">
                      {!data.ozi && <b className="block break-words font-semibold leading-snug">{d.ism}, {d.sinf}</b>}
                      <span className={`block tabular-nums ${data.ozi ? "font-semibold" : ""}`}>{d.boshi === d.oxiri ? sana(d.boshi) : `${sana(d.boshi)} – ${sana(d.oxiri)}`}</span>
                      <span className="block break-words text-sm text-muted-foreground">{d.sabab}</span>
                    </span>
                    <FileText aria-label="Varaqasi" className="h-6 w-6 shrink-0 text-primary" />
                  </button>
                </li>
              ))}
            </ul>
          )}
      {ochiq && <VaraqOyna id={ochiq.id} izoh={`${ochiq.ism}, ${ochiq.sinf}`} yop={() => setOchiq(null)} />}
    </div>
  );
}
