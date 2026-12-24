// Kurs sahifasidagi modullar va olingan sertifikatlar
import { useState } from "react";
import { Link } from "wouter";
import { useQuery } from "@tanstack/react-query";
import { Award, ChevronRight, Loader2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { bolimRasmi, type BolimRasm } from "@/components/bolim-sarlavha";
import { api } from "@/lib/face";
import { uzSana } from "@/lib/uz-date";
import { BOSQICHLAR, type Modullar, type Sertifikat } from "./modul-turlari";
import { SertifikatOyna } from "./sertifikat-oyna";

export const useModullar = () => useQuery<Modullar>({ queryKey: ["kurs-modullar"], queryFn: () => api<Modullar>("/kurs/modullar"), staleTime: 0 });

const rasm = (r: string) => (r === "oquvchi" ? `${import.meta.env.BASE_URL}imagine/kirish/sumka.webp` : bolimRasmi(r as BolimRasm));

export function ModullarRoyxat({ tr }: { tr: (s: string) => string }) {
  const { data, isError, refetch } = useModullar();
  const [ochiq, setOchiq] = useState<Sertifikat | null>(null);
  if (isError) return <div className="rounded-2xl border bg-card p-4 text-center"><p className="mb-3">{tr("Modullar yuklanmadi")}</p><Button className="h-11" onClick={() => void refetch()}>{tr("Qayta yuklash")}</Button></div>;
  if (!data) return <div className="flex justify-center py-8"><Loader2 className="h-7 w-7 animate-spin text-primary" /></div>;
  return (
    <>
      <ul className="grid gap-3">
        {data.modullar.map((m) => {
          const tugadi = m.bosqich >= BOSQICHLAR.length;
          return (
            <li key={m.id}>
              <Link href={`/kurs/modul/${m.id}`} className="flex items-center gap-3 rounded-3xl border bg-card p-4 shadow-sm transition-colors hover:border-primary">
                <img src={rasm(m.rasm)} alt="" width={72} height={72} className="h-[72px] w-[72px] shrink-0 object-contain" />
                <span className="min-w-0 flex-1">
                  <span className="block text-lg font-bold leading-tight">{tr(m.nom)}</span>
                  <span className="mt-0.5 block text-sm text-muted-foreground">{tr(tugadi ? "Tugatilgan, sertifikat olingan" : m.bosqich ? `Keyingisi: ${BOSQICHLAR[m.bosqich]!.toLowerCase()}` : `${m.daqiqa} daqiqa, 5 bosqich`)}</span>
                  <span className="mt-2 flex gap-1" aria-label={tr(`${m.bosqich} bosqich tugagan, jami 5`)}>
                    {BOSQICHLAR.map((b, i) => <span key={b} className={`h-1.5 flex-1 rounded-full ${i < m.bosqich ? (tugadi ? "bg-emerald-500" : "bg-primary") : "bg-muted"}`} />)}
                  </span>
                </span>
                <ChevronRight className="h-5 w-5 shrink-0 text-muted-foreground" />
              </Link>
            </li>
          );
        })}
      </ul>
      {data.sertifikatlar.length > 0 && (
        <section className="rounded-3xl border bg-card p-4">
          <h2 className="mb-1 text-lg font-bold">{tr("Sertifikatlarim")}</h2>
          <ul className="divide-y">
            {data.sertifikatlar.map((s) => (
              <li key={s.kod}>
                <button type="button" onClick={() => setOchiq(s)} className="flex min-h-14 w-full items-center gap-3 py-2 text-left cursor-pointer">
                  <Award className="h-6 w-6 shrink-0 text-amber-500" />
                  <span className="min-w-0 flex-1"><span className="block font-medium leading-tight">{tr(s.modul_nom)}</span><span className="block text-sm text-muted-foreground">{tr(uzSana(s.berilgan))}, {tr("natija")} {s.ball}/{s.jami}</span></span>
                  <ChevronRight className="h-5 w-5 shrink-0 text-muted-foreground" />
                </button>
              </li>
            ))}
          </ul>
        </section>
      )}
      {ochiq && <SertifikatOyna kod={ochiq.kod} nom={ochiq.modul_nom} tr={tr} yop={() => setOchiq(null)} />}
    </>
  );
}
