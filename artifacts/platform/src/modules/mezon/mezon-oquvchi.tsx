// O'quvchi: BSB va CHSB bo'yicha chorak ballari
import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { Royxat } from "@/components/royxat";
import { api } from "@/lib/face";
import { FanNatijalar, QOIDA, RIM, UmumiyNatija, type FanNatija } from "./fan-natija";

export function ChorakTanlov({ qiymat, tanla }: { qiymat: string; tanla: (v: string) => void }) {
  return (
    <div role="group" aria-label="Chorak" className="grid grid-cols-4 gap-1 rounded-xl border bg-card p-0.5 md:max-w-md">
      {["1", "2", "3", "4"].map((c) => (
        <button key={c} type="button" aria-pressed={qiymat === c} aria-label={`${RIM[Number(c)]} chorak`} onClick={() => tanla(c)}
          className={`min-h-10 rounded-lg text-sm font-semibold transition-colors ${qiymat === c ? "bg-primary text-primary-foreground" : "text-muted-foreground hover:text-foreground"}`}>{RIM[Number(c)]}</button>
      ))}
    </div>
  );
}

export function MezonOquvchi({ joriy }: { joriy: number }) {
  const [chorak, setChorak] = useState(String(joriy));
  const { data, isLoading, error } = useQuery<{ fanlar: FanNatija[] }, Error>({ queryKey: ["mezon-ozim", chorak], queryFn: () => api(`/mezon/ozim?chorak=${chorak}`) });
  const fanlar = data?.fanlar ?? [];
  return (
    <div className="space-y-4">
      <ChorakTanlov qiymat={chorak} tanla={setChorak} />
      <UmumiyNatija fanlar={fanlar} />
      {error && <p role="alert" className="text-destructive">{error.message}</p>}
      {!data?.fanlar.length ? !error && <Royxat rasm="baho" yuklanmoqda={isLoading} bosh="Bu chorakda hali ball qo'yilmagan">{null}</Royxat>
        : <section className="rounded-2xl border bg-card px-4 py-1"><FanNatijalar fanlar={data.fanlar} /></section>}
      <p className="text-sm text-muted-foreground">{QOIDA}</p>
    </div>
  );
}
