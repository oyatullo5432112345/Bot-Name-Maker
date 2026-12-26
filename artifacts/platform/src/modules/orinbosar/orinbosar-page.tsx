// Rahbariyat: kelmagan o'qituvchini tanlaydi, uning har bir darsiga shu paytda bo'sh o'qituvchi belgilaydi
import { useOrqaga } from "@/lib/orqaga";
import { useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { Check, ChevronLeft, ChevronRight, Loader2, Search } from "lucide-react";
import { BolimSarlavha } from "@/components/bolim-sarlavha";
import { Tanlov } from "@/components/forma";
import { Royxat } from "@/components/royxat";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { useToast } from "@/hooks/use-toast";
import { api } from "@/lib/face";
import { addDays, uzToday } from "@/lib/uz-date";
import { muddatMatni } from "@/modules/uy-vazifa/shared";

type Holat = "keldi" | "sababli" | "kelmagan" | "";
interface Ustoz { id: string; ism: string; holat: Holat; darslar: number; belgilangan: number }
interface Bosh { id: string; ism: string; holat: Holat; shu_fan: boolean; shu_sinf: boolean; darslari: number }
interface Dars { class_id: string; sinf: string; dars: number; fan: string; ustoz_id: string; vaqt: string; tayin: { id: string; ism: string } | null; boshlar: Bosh[] }

const HOLAT: Record<Holat, [string, string]> = {
  keldi: ["Keldi", "text-emerald-700 dark:text-emerald-300"], sababli: ["Sababli kelmadi", "text-rose-700 dark:text-rose-300"],
  kelmagan: ["Hali kelmagan", "text-amber-700 dark:text-amber-300"], "": ["", ""],
};
const izoh = (b: Bosh) => [b.shu_fan && "shu fandan dars beradi", b.shu_sinf && "shu sinfni biladi", b.holat === "keldi" && "maktabda", b.holat === "kelmagan" && "hali kelmagan", b.darslari ? `${b.darslari} ta darsi bor` : "o'zining darsi yo'q"].filter(Boolean).join(", ");

export default function OrinbosarSahifa() {
  const bugun = uzToday();
  const [sana, setSana] = useState(bugun);
  const [qidiruv, setQidiruv] = useState("");
  const [tanlangan, setTanlangan] = useState<Ustoz | null>(null);
  const { data, isLoading, error } = useQuery<{ tatil: boolean; ustozlar: Ustoz[] }, Error>({ queryKey: ["orinbosar", sana], queryFn: () => api(`/orinbosar?sana=${sana}`), retry: false });
  const tartib = (u: Ustoz) => (u.holat === "sababli" ? 0 : u.holat === "kelmagan" ? 1 : u.belgilangan ? 2 : 3);
  const list = (data?.ustozlar ?? []).filter((u) => u.ism.toLowerCase().includes(qidiruv.trim().toLowerCase())).sort((a, b) => tartib(a) - tartib(b));

  if (tanlangan) return <UstozDarslari key={tanlangan.id + sana} ustoz={tanlangan} sana={sana} orqaga={() => setTanlangan(null)} />;
  return (
    <div className="mx-auto max-w-2xl space-y-5 pb-12">
      <BolimSarlavha rasm="xodim" nom="O'rinbosar o'qituvchi" izoh="Kelmagan o'qituvchini tanlang, bo'sh o'qituvchilar chiqadi" />
      <div className="space-y-3 rounded-2xl border bg-card p-4">
        <Tanlov nom="Kun" qiymat={sana} tanla={setSana} variantlar={[[bugun, "Bugun"], [addDays(bugun, 1), "Ertaga"]]} />
        <Input type="date" aria-label="Boshqa kun" className="h-11" min={bugun} max={addDays(bugun, 30)} value={sana} onChange={(e) => { if (e.target.value) setSana(e.target.value); }} />
      </div>
      {error && <p role="alert" className="text-destructive">{error.message}</p>}
      {data?.tatil && <p className="rounded-xl bg-amber-500/15 p-3">Bugun ta'til kuni.</p>}
      {(data?.ustozlar.length ?? 0) > 8 && <div className="relative"><Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" /><Input className="h-11 pl-9" placeholder="O'qituvchi ismi" aria-label="O'qituvchi ismi" value={qidiruv} onChange={(e) => setQidiruv(e.target.value)} /></div>}
      {!error && <Royxat rasm="xodim" yuklanmoqda={isLoading} bosh={!list.length && (qidiruv ? "Bunday o'qituvchi topilmadi" : "Bu kunga dars jadvali kiritilmagan")}>
        {list.map((u) => (
          <li key={u.id}>
            <button type="button" onClick={() => setTanlangan(u)} className="flex min-h-16 w-full items-center gap-3 rounded-2xl border bg-card p-3 pl-4 text-left transition active:scale-[.99]">
              <span className="min-w-0 flex-1"><b className="block break-words font-semibold leading-snug">{u.ism}</b><span className="text-sm text-muted-foreground">{u.darslar} ta darsi bor{u.belgilangan > 0 && `, ${u.belgilangan} tasiga o'rinbosar bor`}</span>{u.holat && <span className={`block text-sm font-semibold ${HOLAT[u.holat][1]}`}>{HOLAT[u.holat][0]}</span>}</span>
              <ChevronRight className="h-5 w-5 shrink-0 text-muted-foreground" />
            </button>
          </li>
        ))}
      </Royxat>}
    </div>
  );
}

function UstozDarslari({ ustoz, sana, orqaga }: { ustoz: Ustoz; sana: string; orqaga: () => void }) {
  useOrqaga(orqaga);
  const { data, isLoading, error } = useQuery<{ darslar: Dars[] }, Error>({ queryKey: ["orinbosar", sana, ustoz.id], queryFn: () => api(`/orinbosar/${ustoz.id}?sana=${sana}`), staleTime: 0 });
  return (
    <div className="mx-auto max-w-2xl space-y-4 pb-12">
      <button type="button" onClick={orqaga} className="orqaga-havola -ml-1 inline-flex min-h-11 items-center gap-1 pr-3 font-medium text-primary"><ChevronLeft className="h-5 w-5" /> O'qituvchilar</button>
      <div><h1 className="break-words text-2xl font-bold">{ustoz.ism}</h1><p className="text-muted-foreground first-letter:uppercase">{muddatMatni(sana)}. Har darsga o'rinbosar tanlang.</p></div>
      {isLoading && <Loader2 className="mx-auto h-7 w-7 animate-spin text-primary" />}
      {error && <p role="alert" className="text-destructive">{error.message}</p>}
      <ul className="space-y-3">{data?.darslar.map((d) => <DarsKarta key={`${d.class_id}${d.dars}`} d={d} sana={sana} />)}</ul>
    </div>
  );
}

function DarsKarta({ d, sana }: { d: Dars; sana: string }) {
  const qc = useQueryClient();
  const { toast } = useToast();
  const [band, setBand] = useState(false);
  const [hammasi, setHammasi] = useState(false);
  async function bajar(ish: () => Promise<unknown>, matn: string) {
    setBand(true);
    try { await ish(); toast({ title: matn }); } catch (e) { toast({ variant: "destructive", title: "Bo'lmadi", description: (e as Error).message }); }
    finally { await qc.invalidateQueries({ queryKey: ["orinbosar", sana] }); setBand(false); }
  }
  return (
    <li className="rounded-2xl border bg-card p-4">
      <h2 className="font-bold">{d.dars}-dars{d.vaqt && `, ${d.vaqt}`}</h2>
      <p className="text-muted-foreground">{d.sinf} sinf, {d.fan}</p>
      {d.tayin ? (
        <div className="mt-3 flex items-center justify-between gap-3">
          <p className="flex min-w-0 items-center gap-2 font-semibold text-emerald-700 dark:text-emerald-300"><Check className="h-5 w-5 shrink-0" /><span className="min-w-0 break-words">{d.tayin.ism}</span></p>
          <Button variant="outline" className="h-11 shrink-0" disabled={band} onClick={() => void bajar(() => api(`/orinbosar/${d.tayin!.id}`, { method: "DELETE" }), "O'rinbosar bekor qilindi")}>Bekor qilish</Button>
        </div>
      ) : !d.boshlar.length ? <p className="mt-2">Bu paytda bo'sh o'qituvchi yo'q.</p> : (
        <>
          <ul className="mt-2 divide-y">
            {d.boshlar.slice(0, hammasi ? undefined : 3).map((b) => (
              <li key={b.id} className="flex items-center gap-3 py-2.5">
                <span className="min-w-0 flex-1"><b className="block break-words font-semibold leading-snug">{b.ism}</b><span className="block text-sm text-muted-foreground first-letter:uppercase">{izoh(b)}</span></span>
                <Button className="h-11 shrink-0" disabled={band} onClick={() => void bajar(() => api("/orinbosar", { method: "POST", body: JSON.stringify({ sana, class_id: d.class_id, dars: d.dars, ustoz_id: d.ustoz_id, orinbosar_id: b.id }) }), `${b.ism} belgilandi`)}>Belgilash</Button>
              </li>
            ))}
          </ul>
          {d.boshlar.length > 3 && <Button variant="ghost" className="h-11 w-full" onClick={() => setHammasi(!hammasi)}>{hammasi ? "Yig'ish" : `Yana ${d.boshlar.length - 3} ta bo'sh o'qituvchi`}</Button>}
        </>
      )}
    </li>
  );
}
