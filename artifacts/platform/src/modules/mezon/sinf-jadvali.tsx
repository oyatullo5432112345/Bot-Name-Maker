// Sinfning hamma fandan o'zlashtirishi (foiz, BSB yoki CHSB) yoki davomati bitta jadvalda. Ismlar chapda qotib turadi, fanlar yonga suriladi
import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { Royxat } from "@/components/royxat";
import { api } from "@/lib/face";
import { daraja, orta } from "./fan-natija";

interface Qator { id: string; ism: string; baholar: Record<string, { foiz: number; fb: number | null; bsb: number | null; bsb_max: number; chsb: number | null }>; sababsiz: number; sababli: number; kech: number; boshqa: number }

type Kor = "foiz" | "bsb" | "chsb";
export const QOTGAN = "sticky left-0 z-10 w-36 min-w-36 max-w-36 border-r bg-card px-3 text-left sm:w-56 sm:min-w-56 sm:max-w-56";

export function SinfJadvali({ sinf, chorak, tur }: { sinf: string; chorak: string; tur: "baho" | "davomat" }) {
  const { data, isLoading, error } = useQuery<{ fanlar: string[]; oquvchilar: Qator[] }, Error>({ queryKey: ["mezon-sinf", sinf, chorak], queryFn: () => api(`/mezon/sinf?${new URLSearchParams({ sinf, chorak })}`), enabled: !!sinf });
  const [kor, setKor] = useState<Kor>("foiz");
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
  const kataklar = data.oquvchilar.flatMap((o) => Object.values(o.baholar)), summativ = kataklar.some((k) => k.bsb !== null || k.chsb !== null), k: Kor = summativ ? kor : "foiz";
  const qiymat = (b: Qator["baholar"][string] | undefined): { matn: string; foiz: number } | null => {
    if (!b) return null;
    if (k === "foiz") return { matn: String(b.foiz), foiz: b.foiz };
    const v = b[k], max = k === "bsb" ? b.bsb_max : 40;
    return v === null || !max ? null : { matn: String(v), foiz: (v / max) * 100 };
  };
  const foiz = (n: number | null) => (n === null ? "–" : `${n}%`), fanOrta = (f: string) => orta(data.oquvchilar.map((o) => qiymat(o.baholar[f])?.foiz)), bolaOrta = (o: Qator) => orta(data.fanlar.map((f) => qiymat(o.baholar[f])?.foiz));
  return (
    <div className="space-y-3">
      {summativ && (
        <div role="group" aria-label="Nima ko'rinadi" className="flex gap-2">{([["foiz", "O'zlashtirish"], ["bsb", "BSB"], ["chsb", "CHSB"]] as const).map(([q, nom]) => (
          <button key={q} type="button" aria-pressed={k === q} onClick={() => setKor(q)} className={`min-h-10 rounded-full border px-4 text-sm font-semibold ${k === q ? "border-primary bg-primary/15" : "text-muted-foreground"}`}>{nom}</button>))}</div>
      )}
      <div className="overflow-x-auto rounded-2xl border bg-card" tabIndex={0} role="region" aria-label="O'zlashtirish">
        <table className="w-full border-separate border-spacing-0 text-center text-sm [&_td]:border-b [&_th]:border-b [&_tr:last-child>*]:border-b-0">
          <thead><tr><th scope="col" className={`${QOTGAN} py-2 align-bottom font-semibold`}>O'quvchi</th><th scope="col" className="min-w-16 px-1 pb-2 align-bottom font-semibold">Umumiy</th>
            {data.fanlar.map((f) => <th key={f} scope="col" className="h-36 min-w-12 px-1 pb-2 align-bottom font-medium"><span className="mx-auto inline-block max-h-32 rotate-180 overflow-hidden whitespace-nowrap text-left [writing-mode:vertical-rl]">{f}</span></th>)}</tr></thead>
          <tbody>
            <tr className="font-bold"><th scope="row" className={`${QOTGAN} py-2.5`}>Butun sinf</th><td className="bg-primary/10 text-base tabular-nums">{foiz(orta(data.oquvchilar.map(bolaOrta)))}</td>{data.fanlar.map((f) => <td key={f} className="bg-primary/10 tabular-nums">{foiz(fanOrta(f))}</td>)}</tr>
            {data.oquvchilar.map((o) => (
            <tr key={o.id}><th scope="row" className={`${QOTGAN} break-words py-2 font-medium leading-snug`}>{o.ism}</th><td className="text-base font-bold tabular-nums">{foiz(bolaOrta(o))}</td>
              {data.fanlar.map((f) => { const b = qiymat(o.baholar[f]); return <td key={f} className="px-1 py-2 tabular-nums">{b ? <span className="mx-auto block w-9">{b.matn}<span aria-hidden className={`mt-0.5 block h-1 rounded-full ${daraja(b.foiz)}`} /></span> : <span className="text-muted-foreground">–</span>}</td>; })}</tr>
          ))}</tbody>
        </table>
      </div>
      <p className="text-sm text-muted-foreground">{k === "foiz" ? "Raqamlar foizda. Kundalik, BSB va CHSB ballaridan nechtasi olingani." : k === "bsb" ? "Olingan BSB ballari, eng ko'pi 50. Umumiy ustun foizda." : "Olingan CHSB ballari, eng ko'pi 40. Umumiy ustun foizda."}</p>
      {!summativ && <p className="text-sm text-muted-foreground">Bu chorakda BSB va CHSB ballari hali yo'q. Fan jurnali fayli yuklansa chiqadi.</p>}
    </div>
  );
}
