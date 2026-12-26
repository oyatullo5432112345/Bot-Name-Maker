// O'quvchi: to'rt chorak o'zlashtirishi bitta jadvalda va choraklik davomat
import { useQuery } from "@tanstack/react-query";
import { Royxat } from "@/components/royxat";
import { api } from "@/lib/face";
import { RIM, orta, type Natija } from "./fan-natija";

type Qoldirgan = NonNullable<Natija["qoldirgan"]>;
interface Yillik { yil: number; fanlar: { fan: string; choraklar: { foiz: number | null; qoldirgan: Qoldirgan | null }[] }[] }
const jamiQ = (q: Qoldirgan | null) => (q ? q.sababsiz + q.sababli + q.boshqa : 0);

export function YillikJadval({ tur }: { tur: "baho" | "davomat" }) {
  const { data, isLoading, error } = useQuery<Yillik, Error>({ queryKey: ["mezon-yillik"], queryFn: () => api("/mezon/yillik") });
  if (error) return <p role="alert" className="text-destructive">{error.message}</p>;
  const fanlar = (data?.fanlar ?? []).filter((f) => tur === "baho" || f.choraklar.some((c) => jamiQ(c.qoldirgan)));
  if (!data || !fanlar.length) return <Royxat rasm={tur === "baho" ? "baho" : "faollik"} yuklanmoqda={isLoading} bosh={tur === "baho" ? "Hali baho qo'yilmagan" : "Qoldirilgan dars yo'q"}>{null}</Royxat>;
  const yig = (c: number, k: keyof Qoldirgan) => data.fanlar.reduce((a, f) => a + (f.choraklar[c]!.qoldirgan?.[k] ?? 0), 0);
  return (
    <div className="space-y-4">
      {tur === "davomat" && (
        <table className="w-full overflow-hidden rounded-2xl border bg-card text-center">
          <thead className="bg-muted text-sm"><tr><th scope="col" className="px-4 py-2 text-left font-semibold">Jami dars</th>{[1, 2, 3, 4].map((c) => <th key={c} scope="col" className="w-14 font-semibold">{RIM[c]}</th>)}</tr></thead>
          <tbody className="divide-y">{([["sababsiz", "Sababsiz"], ["sababli", "Sababli"], ["boshqa", "Boshqa"], ["kech", "Kechikkan"]] as const).map(([k, nom]) => (
            <tr key={k}><th scope="row" className="px-4 py-2 text-left font-medium">{nom}</th>{[0, 1, 2, 3].map((c) => <td key={c} className={`tabular-nums ${k === "sababsiz" && yig(c, k) ? "font-bold text-rose-700 dark:text-rose-300" : yig(c, k) ? "font-semibold" : "text-muted-foreground"}`}>{yig(c, k)}</td>)}</tr>
          ))}</tbody>
        </table>
      )}
      <table className="w-full overflow-hidden rounded-2xl border bg-card text-center">
        <thead className="bg-muted text-sm"><tr><th scope="col" className="px-4 py-2 text-left font-semibold">Fan</th>{[1, 2, 3, 4].map((c) => <th key={c} scope="col" className="w-14 font-semibold">{RIM[c]}</th>)}</tr></thead>
        <tbody className="divide-y">{tur === "baho" && <tr className="bg-primary/10 text-base font-bold"><th scope="row" className="px-4 py-2.5 text-left">Hamma fan</th>{[0, 1, 2, 3].map((c) => { const f = orta(fanlar.map((x) => x.choraklar[c]!.foiz)); return <td key={c} className="tabular-nums">{f === null ? "–" : `${f}%`}</td>; })}</tr>}{fanlar.map((f) => (
          <tr key={f.fan}><th scope="row" className="break-words px-4 py-2.5 text-left font-medium leading-snug">{f.fan}</th>
            {f.choraklar.map((c, n) => <td key={n} className="py-1 tabular-nums">{tur === "davomat" ? <span className={jamiQ(c.qoldirgan) ? "font-semibold" : "text-muted-foreground"}>{jamiQ(c.qoldirgan) || "–"}</span> : c.foiz !== null ? <span className="font-semibold">{`${c.foiz}%`}</span> : <span className="text-muted-foreground">–</span>}</td>)}</tr>
        ))}</tbody>
      </table>
      {tur === "baho" && <p className="text-sm text-muted-foreground">O'zlashtirish foizi: qo'yilgan kundalik, BSB va CHSB ballaridan nechtasi olingani.</p>}
    </div>
  );
}
