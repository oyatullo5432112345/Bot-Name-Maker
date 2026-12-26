// Rahbariyat: hamma sinfning o'zlashtirishi, BSB va CHSB natijasi, qoldirilgan darslar bitta jadvalda
import { useQuery } from "@tanstack/react-query";
import { ChevronRight } from "lucide-react";
import { Royxat } from "@/components/royxat";
import { api } from "@/lib/face";
import { Chiziq } from "./fan-natija";

interface Sinf { sinf: string; oquvchi: number; baholangan: number; foiz: number | null; bsb: number | null; chsb: number | null; sababsiz: number }
const foiz = (n: number | null) => (n === null ? "–" : `${n}%`);

export function SinflarUmumiy({ chorak, och }: { chorak: string; och: (sinf: string) => void }) {
  const { data, isLoading, error } = useQuery<{ sinflar: Sinf[] }, Error>({ queryKey: ["mezon-umumiy", chorak], queryFn: () => api(`/mezon/umumiy?chorak=${chorak}`), placeholderData: (eski) => eski });
  if (error) return <p role="alert" className="text-destructive">{error.message}</p>;
  if (!data?.sinflar.length) return <Royxat rasm="baho" yuklanmoqda={isLoading} bosh="Sinflar hali ochilmagan">{null}</Royxat>;
  const l = data.sinflar, yig = (k: "oquvchi" | "sababsiz") => l.reduce((a, s) => a + s[k], 0);
  // Maktab o'rtachasida har o'quvchining ulushi teng
  const maktab = (k: "foiz" | "bsb" | "chsb") => { const b = l.filter((s) => s[k] !== null), n = b.reduce((a, s) => a + s.baholangan, 0); return n ? Math.round(b.reduce((a, s) => a + s[k]! * s.baholangan, 0) / n) : null; };
  const umumiy = maktab("foiz"), summativ = (["bsb", "chsb"] as const).filter((k) => maktab(k) !== null);
  return (
    <div className="space-y-4">
      <section className="rounded-2xl border bg-card p-4">
        <div className="flex items-end justify-between gap-4"><h2 className="font-semibold leading-snug">Maktab o'zlashtirishi<span className="block text-sm font-normal text-muted-foreground">{`${yig("oquvchi")} o'quvchi`}</span></h2><b className="text-4xl leading-none tabular-nums">{foiz(umumiy)}</b></div>
        <div className="mt-3"><Chiziq foiz={umumiy ?? 0} qalin /></div>
        <dl className="mt-3 grid grid-cols-3 divide-x text-center">{([["BSB", foiz(maktab("bsb"))], ["CHSB", foiz(maktab("chsb"))], ["Sababsiz", String(yig("sababsiz"))]] as const).map(([k, v]) => <div key={k} className="flex flex-col-reverse px-1"><dt className="text-xs text-muted-foreground">{k}</dt><dd className="font-bold tabular-nums">{v}</dd></div>)}</dl>
      </section>
      <table className="w-full table-fixed overflow-hidden rounded-2xl border bg-card text-center">
        <thead className="bg-muted text-xs sm:text-sm"><tr className="h-10"><th scope="col" className="w-14 pl-3 text-left font-semibold sm:w-32 sm:pl-4">Sinf</th><th scope="col" className="px-1 font-semibold">O'zlashtirish</th>{summativ.map((k) => <th key={k} scope="col" className="w-12 font-semibold sm:w-28">{k === "bsb" ? "BSB" : "CHSB"}</th>)}<th scope="col" className="w-16 font-semibold sm:w-32">Sababsiz</th><th className="hidden w-10 sm:table-cell"><span className="sr-only">Ochish</span></th></tr></thead>
        <tbody className="divide-y">{l.map((s) => (
          <tr key={s.sinf} className="cursor-pointer transition-colors hover:bg-muted/60" onClick={() => och(s.sinf)}>
            <th scope="row" className="pl-3 text-left sm:pl-4"><button type="button" className="min-h-14 text-base font-bold">{s.sinf}</button></th>
            <td className="px-2"><b className="block tabular-nums leading-tight">{foiz(s.foiz)}</b><span className="mx-auto mt-1 block max-w-40"><Chiziq foiz={s.foiz ?? 0} /></span></td>
            {summativ.map((k) => <td key={k} className="tabular-nums">{foiz(s[k])}</td>)}
            <td className={`tabular-nums ${s.sababsiz ? "text-rose-700 dark:text-rose-300" : "text-muted-foreground"}`}>{s.sababsiz}</td>
            <td className="hidden sm:table-cell"><ChevronRight aria-hidden className="h-4 w-4 text-muted-foreground" /></td></tr>
        ))}</tbody>
      </table>
      {!summativ.length && umumiy !== null && <p className="text-sm text-muted-foreground">Bu chorakda BSB va CHSB ballari hali yo'q. Fan jurnali fayli yuklansa chiqadi.</p>}
    </div>
  );
}
