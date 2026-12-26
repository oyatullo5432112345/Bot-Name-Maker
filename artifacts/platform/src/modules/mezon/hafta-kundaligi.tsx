// O'quvchi kundaligi: hafta kunlari, har darsda uy vazifasi va o'sha kungi baho
import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { ChevronLeft, ChevronRight, Loader2 } from "lucide-react";
import { api } from "@/lib/face";
import { addDays, uzDayText, uzKun, uzToday } from "@/lib/uz-date";
import { KunTanlash } from "@/modules/timetable/dars-qatori";
import { TUR, type Tur } from "./fan-natija";

interface Dars { dars: number | null; fan: string; ustoz: string; vaqt: string; vazifa: string[]; baholar: { tur: Tur | "besh"; ball: number; max: number }[] }
interface Hafta { bugun: string; dushanba: string; kunlar: { sana: string; tatil: boolean; darslar: Dars[] }[] }

const rang = (ball: number, max: number) => { const f = ball / max; return f >= 0.86 ? "bg-emerald-600" : f >= 0.66 ? "bg-blue-600" : f >= 0.3 ? "bg-amber-600" : "bg-rose-600"; };
const TUGMA = "grid h-11 w-11 shrink-0 place-items-center rounded-xl border bg-card disabled:opacity-40";

export function HaftaKundaligi() {
  const bugun = uzToday();
  const [sana, setSana] = useState(bugun);
  const [kun, setKun] = useState(new Date(bugun).getUTCDay() || 1); // telefonda bitta kun ko'rinadi, kengroq ekranda butun hafta
  const { data, error } = useQuery<Hafta, Error>({ queryKey: ["mezon-hafta", sana], queryFn: () => api(`/mezon/kundalik?sana=${sana}`), placeholderData: (eski) => eski });
  if (error) return <p role="alert" className="text-destructive">{error.message}</p>;
  if (!data) return <Loader2 className="mx-auto h-7 w-7 animate-spin text-primary" />;
  const joriy = bugun >= data.dushanba && bugun <= addDays(data.dushanba, 6);
  return (
    <div className="space-y-4">
      <div className="flex items-center gap-2">
        <button type="button" aria-label="Oldingi hafta" className={TUGMA} onClick={() => setSana(addDays(data.dushanba, -7))}><ChevronLeft className="h-5 w-5" /></button>
        <button type="button" className="min-h-11 min-w-0 flex-1 text-center" onClick={() => setSana(bugun)}><span className="block font-semibold">{`${uzKun(data.dushanba)} – ${uzKun(addDays(data.dushanba, 5))}`}</span><span className={`block text-sm ${joriy ? "text-muted-foreground" : "text-primary"}`}>{joriy ? "Shu hafta" : "Shu haftaga qaytish"}</span></button>
        <button type="button" aria-label="Keyingi hafta" className={TUGMA} onClick={() => setSana(addDays(data.dushanba, 7))}><ChevronRight className="h-5 w-5" /></button>
      </div>
      <div className="md:hidden"><KunTanlash kun={kun} tanla={setKun} /></div>
      <div className="grid items-start gap-3 md:grid-cols-2 xl:grid-cols-3">
        {data.kunlar.map((k, i) => (
          <section key={k.sana} className={`overflow-hidden rounded-2xl border bg-card ${i + 1 === kun ? "" : "hidden md:block"} ${k.sana === bugun ? "border-primary ring-1 ring-primary" : ""}`}>
            <h3 className={`flex items-baseline justify-between gap-2 px-4 py-2 font-semibold ${k.sana === bugun ? "bg-primary text-primary-foreground" : "bg-muted"}`}><span className="first-letter:uppercase">{uzDayText(k.sana)}</span>{k.sana === bugun && <span className="text-sm font-medium">Bugun</span>}</h3>
            {!k.darslar.length ? <p className="px-4 py-3 text-sm text-muted-foreground">{k.tatil ? "Dam olish kuni" : "Dars yo'q"}</p> : (
              <ol className="divide-y">
                {k.darslar.map((d, n) => (
                  <li key={n} className="flex items-start gap-3 px-4 py-2">
                    <span className="w-4 shrink-0 text-center font-semibold tabular-nums text-muted-foreground">{d.dars}</span>
                    <span className="min-w-0 flex-1"><span className="flex items-baseline justify-between gap-2"><span className="break-words font-medium leading-snug">{d.fan}</span>{!d.baholar.length && d.vaqt && <span className="shrink-0 text-xs tabular-nums text-muted-foreground">{d.vaqt}</span>}</span>
                      {d.vazifa.map((v, m) => <span key={m} className="block break-words text-sm text-muted-foreground">{v}</span>)}</span>
                    {d.baholar.map((b, m) => <span key={m} className="shrink-0 text-center"><b className={`grid h-8 min-w-8 place-items-center rounded-lg px-1.5 tabular-nums text-white ${rang(b.ball, b.max)}`}>{b.ball}</b>{b.tur !== "besh" && b.tur !== "fb" && <span className="block text-xs text-muted-foreground">{TUR[b.tur]}</span>}</span>)}
                  </li>
                ))}
              </ol>
            )}
          </section>
        ))}
      </div>
    </div>
  );
}
