// O'quvchining uy vazifalari: bajarilmagani tepada, belgini bosib "bajardim" qilinadi
import { useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { Check, ChevronRight } from "lucide-react";
import { Link } from "wouter";
import { Royxat } from "@/components/royxat";
import { useToast } from "@/hooks/use-toast";
import { api } from "@/lib/face";
import { uzToday } from "@/lib/uz-date";
import { muddatMatni, type OquvchiVazifa } from "./shared";

const KEY = ["uy-vazifa"];
type Javob = { vazifalar: OquvchiVazifa[] };
const useVazifalar = () => useQuery<Javob, Error>({ queryKey: KEY, queryFn: () => api<Javob>("/uy-vazifa") });

function Qator({ v }: { v: OquvchiVazifa }) {
  const qc = useQueryClient();
  const { toast } = useToast();
  const [band, setBand] = useState(false);
  const otgan = !v.bajardi && v.muddat < uzToday();
  async function almashtir() {
    setBand(true);
    const yoz = (bajardi: boolean) => qc.setQueryData<Javob>(KEY, (d) => d && { vazifalar: d.vazifalar.map((x) => (x.id === v.id ? { ...x, bajardi } : x)) });
    yoz(!v.bajardi);
    try { await api(`/uy-vazifa/${v.id}/bajardim`, { method: "POST", body: JSON.stringify({ bajardi: !v.bajardi }) }); }
    catch (e) { yoz(v.bajardi); toast({ variant: "destructive", title: "Saqlanmadi", description: (e as Error).message }); }
    finally { setBand(false); }
  }
  return (
    <li className="flex items-start gap-3 rounded-2xl border bg-card p-3">
      <button type="button" role="checkbox" aria-checked={v.bajardi} aria-label={`${v.fan}: bajardim`} disabled={band} onClick={() => void almashtir()}
        className={`grid h-12 w-12 shrink-0 place-items-center rounded-2xl border-2 transition active:scale-90 ${v.bajardi ? "border-emerald-600 bg-emerald-600 text-white" : "border-muted-foreground/40"}`}>
        {v.bajardi && <Check className="h-7 w-7" strokeWidth={3} />}
      </button>
      <div className="min-w-0 flex-1">
        <h3 className="break-words font-semibold leading-snug">{v.fan}</h3>
        <p className={`text-sm ${otgan ? "font-semibold text-rose-700 dark:text-rose-300" : "text-muted-foreground"}`}>{otgan ? "Muddati o'tdi: " : "Muddat: "}{muddatMatni(v.muddat)}</p>
        <p className={`mt-1.5 whitespace-pre-line break-words leading-relaxed ${v.bajardi ? "text-muted-foreground" : ""}`}>{v.matn}</p>
        {v.ustoz && <p className="mt-1 text-sm text-muted-foreground">{v.ustoz}</p>}
      </div>
    </li>
  );
}

export function OquvchiVazifalar() {
  const { data, isLoading, error } = useVazifalar();
  if (error) return <p role="alert" className="text-destructive">{error.message}</p>;
  const hammasi = data?.vazifalar ?? [];
  const qolgan = hammasi.filter((v) => !v.bajardi), tayyor = hammasi.filter((v) => v.bajardi).reverse();
  return (
    <div className="space-y-6">
      <section className="space-y-3">
        <h2 className="text-lg font-bold">Bajarish kerak{qolgan.length > 0 && `: ${qolgan.length}`}</h2>
        {isLoading || !qolgan.length
          ? <Royxat rasm="baho" yuklanmoqda={isLoading} bosh={hammasi.length ? "Hammasi bajarilgan" : "Hozircha vazifa berilmagan"}>{null}</Royxat>
          : <ul className="grid gap-2.5 md:grid-cols-2 2xl:grid-cols-3">{qolgan.map((v) => <Qator key={v.id} v={v} />)}</ul>}
      </section>
      {tayyor.length > 0 && <section className="space-y-3"><h2 className="text-lg font-bold">Bajarilgan</h2><ul className="grid gap-2.5 md:grid-cols-2 2xl:grid-cols-3">{tayyor.map((v) => <Qator key={v.id} v={v} />)}</ul></section>}
    </div>
  );
}

/** Bosh sahifadagi karta: bajarilmagan vazifa bo'lsagina chiqadi */
export function VazifaKarta() {
  const { data } = useVazifalar();
  const qolgan = (data?.vazifalar ?? []).filter((v) => !v.bajardi && v.muddat >= uzToday());
  if (!qolgan.length) return null;
  return (
    <Link href="/uy-vazifa" className="block rounded-2xl border bg-card p-4 transition active:scale-[.99]">
      <span className="flex items-center justify-between gap-3"><b className="text-lg">Uy vazifasi: {qolgan.length}</b><ChevronRight className="h-5 w-5 text-muted-foreground" /></span>
      <ul className="mt-2 divide-y">
        {qolgan.slice(0, 3).map((v) => <li key={v.id} className="flex justify-between gap-4 py-2"><span className="min-w-0 break-words font-medium">{v.fan}</span><span className="shrink-0 text-right text-sm text-muted-foreground">{muddatMatni(v.muddat)}</span></li>)}
      </ul>
    </Link>
  );
}
