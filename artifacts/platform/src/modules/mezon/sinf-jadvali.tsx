// Sinfning chorak baholari yoki davomati bitta jadvalda. Ismlar chapda qotib turadi, fanlar yonga suriladi
import { useQuery } from "@tanstack/react-query";
import { Royxat } from "@/components/royxat";
import { api } from "@/lib/face";
import { BahoKatak } from "./fan-natija";

interface Qator { id: string; ism: string; baholar: Record<string, { baho: number | null; fb: number | null }>; sababsiz: number; sababli: number; kech: number; boshqa: number }

export const QOTGAN = "sticky left-0 z-10 w-36 min-w-36 max-w-36 border-r bg-card px-3 text-left sm:w-56 sm:min-w-56 sm:max-w-56";

export function SinfJadvali({ sinf, chorak, tur }: { sinf: string; chorak: string; tur: "baho" | "davomat" }) {
  const { data, isLoading, error } = useQuery<{ fanlar: string[]; oquvchilar: Qator[] }, Error>({ queryKey: ["mezon-sinf", sinf, chorak], queryFn: () => api(`/mezon/sinf?${new URLSearchParams({ sinf, chorak })}`), enabled: !!sinf });
  if (!sinf) return null;
  if (error) return <p role="alert" className="text-destructive">{error.message}</p>;
  if (!data?.fanlar.length) return <Royxat rasm="baho" yuklanmoqda={isLoading} bosh="Bu chorakda hali baho yo'q">{null}</Royxat>;
  if (tur === "davomat") {
    const l = [...data.oquvchilar].sort((a, b) => b.sababsiz - a.sababsiz || b.sababli + b.boshqa - a.sababli - a.boshqa);
    // Hech kimda yo'q belgi ustuni chiqmaydi: telefonda ismga joy qoladi
    const ustun = ([["sababsiz", "Sababsiz"], ["sababli", "Sababli"], ["boshqa", "Boshqa"], ["kech", "Kech"]] as const).filter(([k]) => k === "sababsiz" || l.some((o) => o[k]));
    return (
      <table className="w-full table-fixed overflow-hidden rounded-2xl border bg-card text-center text-sm">
        <thead className="bg-muted"><tr><th scope="col" className="px-3 py-2 text-left font-semibold">O'quvchi</th>{ustun.map(([k, n]) => <th key={k} scope="col" className="w-[3.6rem] text-xs font-semibold sm:w-24 sm:text-sm">{n}</th>)}</tr></thead>
        <tbody className="divide-y">{l.map((o) => (
          <tr key={o.id}><th scope="row" className="break-words px-3 py-2.5 text-left font-medium leading-snug">{o.ism}</th>
            <td className={`tabular-nums ${o.sababsiz ? "text-base font-bold text-rose-700 dark:text-rose-300" : "text-muted-foreground"}`}>{o.sababsiz}</td>
            {ustun.slice(1).map(([k]) => <td key={k} className={`tabular-nums ${o[k] ? "font-semibold" : "text-muted-foreground"}`}>{o[k]}</td>)}</tr>
        ))}</tbody>
      </table>
    );
  }
  // Chorak baholarining yarmi ham qo'yilmagan bo'lsa, o'rtacha kundalik ballardan: bitta-ikkita baho chalg'itmasin
  const kataklar = data.oquvchilar.flatMap((o) => Object.values(o.baholar)), bahoda = kataklar.filter((x) => x.baho !== null).length * 2 >= kataklar.length;
  const ortacha = (o: Qator) => { const b = Object.values(o.baholar).flatMap((x) => (bahoda ? x.baho : x.fb) ?? []); return b.length ? (b.reduce((x, y) => x + y, 0) / b.length).toFixed(1) : "–"; };
  return (
    <div className="space-y-2">
      <div className="overflow-x-auto rounded-2xl border bg-card" tabIndex={0} role="region" aria-label="Chorak baholari">
        <table className="border-separate border-spacing-0 text-center text-sm [&_td]:border-b [&_th]:border-b [&_tr:last-child>*]:border-b-0">
          <thead><tr><th scope="col" className={`${QOTGAN} py-2 align-bottom font-semibold`}>O'quvchi</th><th scope="col" className="min-w-14 px-1 pb-2 align-bottom font-semibold">O'rtacha</th>
            {data.fanlar.map((f) => <th key={f} scope="col" className="h-36 min-w-12 px-1 pb-2 align-bottom font-medium"><span className="mx-auto inline-block max-h-32 rotate-180 overflow-hidden whitespace-nowrap text-left [writing-mode:vertical-rl]">{f}</span></th>)}</tr></thead>
          <tbody>{data.oquvchilar.map((o) => (
            <tr key={o.id}><th scope="row" className={`${QOTGAN} break-words py-1.5 font-medium leading-snug`}>{o.ism}</th><td className="font-bold tabular-nums">{ortacha(o)}</td>
              {data.fanlar.map((f) => { const b = o.baholar[f]; return <td key={f} className="p-1 tabular-nums">{b?.baho ? <span className="inline-block align-middle"><BahoKatak baho={b.baho} /></span> : <span className="text-muted-foreground">{b?.fb ?? "–"}</span>}</td>; })}</tr>
          ))}</tbody>
        </table>
      </div>
      <p className="text-sm text-muted-foreground">Rangli katak chorak bahosi. Rangsiz raqam: chorak bahosi hali yo'q, kundalik baholar o'rtachasi (10 ballik).</p>
    </div>
  );
}
