// Savollar bankidan tanlash: test yaratishda va olimpiada varaqasida ishlatiladi
import { useMemo, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { Check, Loader2, Search, Shuffle } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Tanlov } from "@/components/forma";
import { api } from "@/lib/face";

export interface BankSavol {
  id: string; fan: string; sinf: number; mavzu: string; qiyinlik: "oson" | "orta" | "qiyin";
  savol: string; variantlar: string[]; togri: number; izoh?: string; holat: "tekshirilgan" | "tekshirish kerak";
}
export type BankTuri = "monitoring" | "olimpiada";
const QIYINLIK = { oson: "Oson", orta: "O'rta", qiyin: "Qiyin" };

export const useBank = <T,>(tur: string, yoqilgan = true) =>
  useQuery({ queryKey: ["savollar-banki", tur], queryFn: () => api<T[]>(`/savollar-banki/${tur}`), staleTime: Infinity, enabled: yoqilgan });

export function aralashtir<T>(a: T[]): T[] {
  const b = [...a];
  for (let i = b.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [b[i], b[j]] = [b[j]!, b[i]!]; }
  return b;
}

export const TekshirishKerak = () => <span className="rounded-lg bg-amber-500/15 px-2 py-0.5 text-xs font-semibold text-amber-800 dark:text-amber-300">Tekshirish kerak</span>;

export function SavolTanlash({ tugma, bajar, boshTur = "monitoring" }: { tugma: string; bajar: (s: BankSavol[]) => void; boshTur?: BankTuri }) {
  const [tur, setTur] = useState<BankTuri>(boshTur);
  const [fan, setFan] = useState("hammasi");
  const [sinf, setSinf] = useState("hammasi");
  const [qiyinlik, setQiyinlik] = useState("hammasi");
  const [izla, setIzla] = useState("");
  const [tanlangan, setTanlangan] = useState<BankSavol[]>([]);
  const { data, isLoading, error, refetch } = useBank<BankSavol>(tur);

  const fanlar = useMemo(() => [...new Set((data ?? []).map((s) => s.fan))], [data]);
  const sinflar = useMemo(() => [...new Set((data ?? []).filter((s) => fan === "hammasi" || s.fan === fan).map((s) => s.sinf))].sort((a, b) => a - b), [data, fan]);
  const soz = izla.trim().toLowerCase().replace(/[ʻʼ‘’`]/g, "'");
  const korinadi = (data ?? []).filter((s) =>
    (fan === "hammasi" || s.fan === fan) && (sinf === "hammasi" || s.sinf === Number(sinf)) && (qiyinlik === "hammasi" || s.qiyinlik === qiyinlik)
    && (!soz || `${s.savol} ${s.mavzu}`.toLowerCase().includes(soz)));
  const idlar = new Set(tanlangan.map((s) => s.id));
  const almashtir = (s: BankSavol) => setTanlangan((t) => (idlar.has(s.id) ? t.filter((x) => x.id !== s.id) : [...t, s]));
  const qolgan = korinadi.filter((s) => !idlar.has(s.id));

  return (
    <div className="space-y-3 rounded-2xl border bg-muted/30 p-3" onInput={(e) => e.stopPropagation()}>
      <Tanlov nom="Savollar turi" qiymat={tur} variantlar={[["monitoring", "Darslik mavzulari"], ["olimpiada", "Olimpiada"]]}
        tanla={(v) => { setTur(v); setFan("hammasi"); setSinf("hammasi"); setQiyinlik("hammasi"); }} />
      <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
        <Select value={fan} onValueChange={(v) => { setFan(v); setSinf("hammasi"); }}>
          <SelectTrigger aria-label="Fan" className="h-11"><SelectValue /></SelectTrigger>
          <SelectContent><SelectItem value="hammasi">Barcha fan</SelectItem>{fanlar.map((f) => <SelectItem key={f} value={f}>{f}</SelectItem>)}</SelectContent>
        </Select>
        <Select value={sinf} onValueChange={setSinf}>
          <SelectTrigger aria-label="Sinf" className="h-11"><SelectValue /></SelectTrigger>
          <SelectContent><SelectItem value="hammasi">Barcha sinf</SelectItem>{sinflar.map((n) => <SelectItem key={n} value={String(n)}>{n}-sinf</SelectItem>)}</SelectContent>
        </Select>
        <Select value={qiyinlik} onValueChange={setQiyinlik}>
          <SelectTrigger aria-label="Qiyinligi" className="col-span-2 h-11 sm:col-span-1"><SelectValue /></SelectTrigger>
          <SelectContent><SelectItem value="hammasi">Har xil qiyinlik</SelectItem>{Object.entries(QIYINLIK).map(([k, v]) => <SelectItem key={k} value={k}>{v}</SelectItem>)}</SelectContent>
        </Select>
      </div>
      <div className="relative">
        <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
        <Input value={izla} onChange={(e) => setIzla(e.target.value)} aria-label="Savol qidirish" placeholder="Savol yoki mavzu" className="h-11 pl-9" />
      </div>

      {isLoading && <div className="flex justify-center py-8"><Loader2 className="h-6 w-6 animate-spin text-muted-foreground" /></div>}
      {error && <div className="space-y-2 py-4 text-center"><p role="alert" className="text-sm text-destructive">{error.message}</p><Button variant="outline" type="button" onClick={() => void refetch()}>Qayta urinish</Button></div>}
      {data && (
        <>
          <div className="flex flex-wrap items-center justify-between gap-2">
            <p className="text-sm text-muted-foreground">{korinadi.length} ta savol</p>
            <Button type="button" variant="outline" size="sm" disabled={!qolgan.length} onClick={() => setTanlangan((t) => [...t, ...aralashtir(qolgan.filter((s) => s.holat === "tekshirilgan")).slice(0, 10)])}>
              <Shuffle className="h-4 w-4" /> Tasodifiy 10 ta
            </Button>
          </div>
          <ul className="max-h-[50dvh] space-y-2 overflow-y-auto overscroll-contain">
            {korinadi.map((s) => {
              const bor = idlar.has(s.id);
              return (
                <li key={s.id}>
                  <button type="button" aria-pressed={bor} onClick={() => almashtir(s)} className={`flex w-full cursor-pointer gap-3 rounded-xl border bg-card p-3 text-left transition-colors ${bor ? "border-primary" : "hover:bg-accent/40"}`}>
                    <span className={`mt-0.5 grid h-6 w-6 shrink-0 place-items-center rounded-md border ${bor ? "border-primary bg-primary text-primary-foreground" : ""}`}>{bor && <Check className="h-4 w-4" />}</span>
                    <span className="min-w-0 flex-1">
                      <span className="block break-words font-medium leading-snug">{s.savol}</span>
                      <span className="mt-1 block text-sm text-emerald-700 dark:text-emerald-300">Javob: {s.variantlar[s.togri]}</span>
                      <span className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-1 text-sm text-muted-foreground">{s.sinf}-sinf, {s.mavzu}, {QIYINLIK[s.qiyinlik].toLowerCase()} {s.holat !== "tekshirilgan" && <TekshirishKerak />}</span>
                    </span>
                  </button>
                </li>
              );
            })}
            {!korinadi.length && <li className="py-6 text-center text-sm text-muted-foreground">Bunday savol topilmadi</li>}
          </ul>
          <div className="flex gap-2">
            <Button type="button" className="h-12 flex-1" disabled={!tanlangan.length} onClick={() => bajar(tanlangan)}>{tugma}{tanlangan.length > 0 && ` (${tanlangan.length})`}</Button>
            {tanlangan.length > 0 && <Button type="button" variant="outline" className="h-12" onClick={() => setTanlangan([])}>Tozalash</Button>}
          </div>
        </>
      )}
    </div>
  );
}
