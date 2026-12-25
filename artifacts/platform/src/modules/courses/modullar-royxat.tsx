// Kurs sahifasidagi modullar va sertifikat holati
import { useState, type ReactNode } from "react";
import { Link } from "wouter";
import { useQuery } from "@tanstack/react-query";
import { Award, CheckCircle2, Clock, Loader2, Lock, Play } from "lucide-react";
import { Button } from "@/components/ui/button";
import { bolimRasmi } from "@/components/bolim-sarlavha";
import { api } from "@/lib/face";
import { BOSQICHLAR, bosqichNomi, type ModulQisqa, type Modullar } from "./modul-turlari";
import { SertifikatOyna } from "./sertifikat-oyna";

export const useModullar = () => useQuery<Modullar>({ queryKey: ["kurs-modullar"], queryFn: () => api<Modullar>("/kurs/modullar"), staleTime: 0 });

function Karta({ m, children }: { m: ModulQisqa; children: ReactNode }) {
  const c = "flex h-full items-center gap-3 rounded-3xl border bg-card p-4 md:flex-col md:items-stretch md:p-5";
  return m.yopiq ? <div aria-disabled className={`${c} text-muted-foreground`}>{children}</div>
    : <Link href={`/kurs/modul/${m.id}`} className={`${c} shadow-sm transition-colors hover:border-primary`}>{children}</Link>;
}

const rasm = (r: string) => bolimRasmi(r);

export function ModullarRoyxat({ tr }: { tr: (s: string) => string }) {
  const { data, isError, refetch } = useModullar();
  const [ochiq, setOchiq] = useState(() => new URLSearchParams(window.location.search).has("sertifikat")); // bosh sahifadagi "Sertifikatim" shu yerga olib keladi
  if (isError) return <div className="rounded-2xl border bg-card p-4 text-center"><p className="mb-3">{tr("Modullar yuklanmadi")}</p><Button className="h-11" onClick={() => void refetch()}>{tr("Qayta yuklash")}</Button></div>;
  if (!data) return <div className="flex justify-center py-8"><Loader2 className="h-7 w-7 animate-spin text-primary" /></div>;
  const jami = data.modullar.length, tugagan = data.modullar.filter((m) => m.tugadi).length;
  // Boshlangan modul birinchi taklif qilinadi
  const keyingi = data.modullar.find((m) => m.bosqich > 0 && !m.tugadi) ?? data.modullar.find((m) => !m.tugadi && !m.yopiq);
  return (
    <>
      <section className="flex flex-wrap items-center gap-4 rounded-3xl border bg-card p-5">
        <div className="min-w-0 flex-1 basis-60">
          <h2 className="text-lg font-bold leading-tight">{tr(keyingi ? `${jami} moduldan ${tugagan} tasi tugadi` : "Hamma modul tugadi")}</h2>
          <p className="mt-1 text-sm text-muted-foreground">{tr(data.sertifikat ? "Sertifikatingiz tayyor" : "Sertifikat hamma modul tugagach beriladi")}</p>
          <div role="progressbar" aria-valuemin={0} aria-valuemax={jami} aria-valuenow={tugagan} aria-label={tr("Kurs bo'yicha natija")} className="mt-3 h-2 overflow-hidden rounded-full bg-muted">
            <div className="h-full rounded-full bg-emerald-600" style={{ width: `${(data.modullar.reduce((n, m) => n + Math.min(m.bosqich, BOSQICHLAR.length), 0) / (jami * BOSQICHLAR.length)) * 100}%` }} />
          </div>
        </div>
        {data.sertifikat && <Button className="h-12 w-full text-base sm:w-auto sm:px-6" onClick={() => setOchiq(true)}><Award className="h-5 w-5" /> {tr("Sertifikatim")}</Button>}
        {keyingi && <Button asChild variant={data.sertifikat ? "outline" : "default"} className="h-12 w-full text-base sm:w-auto sm:px-6"><Link href={`/kurs/modul/${keyingi.id}`}><Play className="h-4 w-4 fill-current" /> {tr(keyingi.bosqich ? "Davom ettirish" : "Boshlash")}</Link></Button>}
      </section>

      <ul className={`grid gap-3 ${jami === 4 ? "md:grid-cols-2 xl:grid-cols-4" : "md:grid-cols-3"}`}>
        {data.modullar.map((m) => {
          const { tugadi } = m;
          return (
            <li key={m.id}>
              <Karta m={m}>
                <img src={rasm(m.rasm)} alt="" width={128} height={128} className={`h-20 w-20 shrink-0 object-contain md:mx-auto md:h-32 md:w-32 ${m.yopiq ? "opacity-50 grayscale" : ""}`} />
                <span className="flex min-w-0 flex-1 flex-col">
                  <span className="text-lg font-bold leading-tight">{tr(m.nom)}</span>
                  <span className={`mb-3 mt-1 flex items-center gap-1.5 text-sm ${tugadi ? "font-medium text-emerald-700 dark:text-emerald-400" : "text-muted-foreground"}`}>
                    {tugadi ? <CheckCircle2 className="h-4 w-4 shrink-0" /> : m.yopiq ? <Lock className="h-4 w-4 shrink-0" /> : <Clock className="h-4 w-4 shrink-0" />}
                    {tr(tugadi ? "Tugatilgan" : m.yopiq ? "Birinchi moduldan keyin ochiladi" : m.bosqich ? `Keyingisi: ${bosqichNomi(m.bosqich, m.amal).toLowerCase()}, ${Math.min(m.daqiqa, Math.floor(m.soniya / 60))}/${m.daqiqa} daqiqa` : `${m.daqiqa} daqiqa, 5 bosqich`)}
                  </span>
                  <span className="mt-auto flex gap-1" aria-label={tr(`${m.bosqich} bosqich tugagan, jami 5`)}>
                    {BOSQICHLAR.map((b, i) => <span key={b} className={`h-1.5 flex-1 rounded-full ${i < m.bosqich ? (tugadi ? "bg-emerald-600" : "bg-primary") : "bg-muted"}`} />)}
                  </span>
                </span>
              </Karta>
            </li>
          );
        })}
      </ul>
      {ochiq && data.sertifikat && <SertifikatOyna kod={data.sertifikat.kod} nom={data.kurs_nomi} tr={tr} yop={() => setOchiq(false)} />}
    </>
  );
}
