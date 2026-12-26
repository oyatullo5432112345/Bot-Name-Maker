// O'quvchi: BSB va CHSB bo'yicha chorak ballari
import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { Royxat } from "@/components/royxat";
import { api } from "@/lib/face";
import { FanNatijalar, QOIDA, RIM, type FanNatija } from "./fan-natija";

export function ChorakTanlov({ qiymat, tanla }: { qiymat: string; tanla: (v: string) => void }) {
  return (
    <div role="group" aria-label="Chorak" className="grid grid-cols-4 gap-1 rounded-xl bg-muted p-1 sm:max-w-md">
      {["1", "2", "3", "4"].map((c) => (
        <button key={c} type="button" aria-pressed={qiymat === c} aria-label={`${RIM[Number(c)]} chorak`} onClick={() => tanla(c)}
          className={`min-h-11 rounded-lg text-sm font-semibold transition-colors ${qiymat === c ? "bg-primary text-primary-foreground" : "text-muted-foreground hover:text-foreground"}`}>{RIM[Number(c)]}</button>
      ))}
    </div>
  );
}

export function MezonOquvchi({ joriy }: { joriy: number }) {
  const [chorak, setChorak] = useState(String(joriy));
  const { data, isLoading, error } = useQuery<{ fanlar: FanNatija[] }, Error>({ queryKey: ["mezon-ozim", chorak], queryFn: () => api(`/mezon/ozim?chorak=${chorak}`) });
  const fanlar = data?.fanlar ?? [], baholar = fanlar.flatMap((f) => (f.baho === null ? [] : [f.baho]));
  const qoldirgan = fanlar.reduce((a, f) => a + (f.qoldirgan ? f.qoldirgan.sababsiz + f.qoldirgan.sababli + f.qoldirgan.boshqa : 0), 0);
  return (
    <div className="space-y-4">
      <div className="space-y-1.5"><p className="text-sm font-medium">Chorak</p><ChorakTanlov qiymat={chorak} tanla={setChorak} /></div>
      {fanlar.length > 0 && (
        <dl className="grid grid-cols-3 divide-x rounded-2xl border bg-card py-3 text-center">
          {([["Fanlar", fanlar.length], ["O'rtacha baho", baholar.length ? (baholar.reduce((a, b) => a + b, 0) / baholar.length).toFixed(1) : "—"], ["Qoldirgan dars", qoldirgan]] as const).map(([k, v]) => (
            <div key={k} className="flex flex-col-reverse px-1"><dt className="text-xs text-muted-foreground">{k}</dt><dd className="text-2xl font-bold tabular-nums">{v}</dd></div>
          ))}
        </dl>
      )}
      {error && <p role="alert" className="text-destructive">{error.message}</p>}
      {!data?.fanlar.length ? !error && <Royxat rasm="baho" yuklanmoqda={isLoading} bosh="Bu chorakda hali ball qo'yilmagan">{null}</Royxat>
        : <section className="rounded-2xl border bg-card px-4 py-1"><FanNatijalar fanlar={data.fanlar} /></section>}
      <p className="text-sm text-muted-foreground">{QOIDA}</p>
    </div>
  );
}
