// Kundalik.com: o'quvchiga kundalik va baholar, xodimga jurnal va sinf jadvallari.
// Sinf, fan va chorak bitta qatorda tanlanadi va hamma ko'rinishda saqlanib qoladi.
import { useEffect, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { Loader2, Settings2 } from "lucide-react";
import { getListClassesQueryKey, useListClasses } from "@workspace/api-client-react";
import { BolimSarlavha } from "@/components/bolim-sarlavha";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { api } from "@/lib/face";
import { useAuth } from "@/lib/use-auth";
import { currentViewMaktab } from "@/lib/view-school";
import { EmaktabYuklash } from "@/modules/mezon/emaktab-yuklash";
import { HaftaKundaligi } from "@/modules/mezon/hafta-kundaligi";
import { MaktabTanlash } from "@/modules/mezon/maktab-tanlash";
import { MezonJurnal } from "@/modules/mezon/mezon-jurnal";
import { MezonMaktablar } from "@/modules/mezon/mezon-maktablar";
import { ChorakTanlov, MezonOquvchi } from "@/modules/mezon/mezon-oquvchi";
import { MezonSozlama } from "@/modules/mezon/mezon-sozlama";
import { QollanmaVideo } from "@/modules/mezon/qollanma-video";
import { SinfJadvali } from "@/modules/mezon/sinf-jadvali";
import { SinflarUmumiy } from "@/modules/mezon/sinflar-umumiy";
import { YillikJadval } from "@/modules/mezon/yillik-jadval";
import { COMMON_SUBJECTS } from "@/modules/staff/staff-common";
import { BeshBallik, useBaholar } from "./besh-ballik";

interface Holat { dan: number | null; chorak: number; yoqilgan: boolean; video?: boolean }
const RAHBARIYAT = ["admin", "director", "zam_direktor", "zavuch"];
const yagona = (l: (string | null | undefined)[]) => [...new Set(l.filter((x): x is string => !!x))];
const tartib = (l: string[]) => l.sort((a, b) => a.localeCompare(b, undefined, { numeric: true }));

function Tablar<T extends string>({ faol, tanla, tablar }: { faol: T; tanla: (t: T) => void; tablar: (readonly [T, string])[] }) {
  return (
    <div role="tablist" aria-label="Kundalik.com bo'limlari" className="grid auto-cols-fr grid-flow-col border-b">
      {tablar.map(([k, nom]) => (
        <button key={k} type="button" role="tab" data-ru={k === "davomat" ? "Пропуски" : undefined} aria-selected={faol === k} onClick={() => tanla(k)}
          className={`-mb-px min-h-12 border-b-[3px] px-1 text-[15px] font-semibold transition-colors ${faol === k ? "border-primary text-foreground" : "border-transparent text-muted-foreground hover:text-foreground"}`}>{nom}</button>
      ))}
    </div>
  );
}

function Tanla({ nom, qiymat, tanla, variantlar }: { nom: string; qiymat: string; tanla: (v: string) => void; variantlar: string[] }) {
  return (
    <Select value={qiymat} onValueChange={tanla}>
      <SelectTrigger aria-label={nom} className="h-11 bg-card text-base font-semibold"><SelectValue placeholder={nom} /></SelectTrigger>
      <SelectContent>{variantlar.map((v) => <SelectItem key={v} value={v}>{v}</SelectItem>)}</SelectContent>
    </Select>
  );
}

export default function BaholashPage() {
  const { user } = useAuth();
  useEffect(() => localStorage.setItem("talim_kundalik_ochildi", "1"), []); // bosh sahifadagi "Yangi" belgisi o'chadi
  const { data: holat, isLoading } = useQuery<Holat>({ queryKey: ["mezon-holat"], queryFn: () => api("/mezon/holat"), retry: false, enabled: !!user });
  const oquvchi = user?.role === "student", rahbar = RAHBARIYAT.includes(user?.role ?? ""), maktabsiz = user?.role === "admin" && !currentViewMaktab();
  return (
    <div className="space-y-4">
      <BolimSarlavha rasm="emaktab" nom="Kundalik.com" izoh={oquvchi ? "Baholarim va qoldirgan darslarim" : undefined}>
        {oquvchi && holat?.video && <div className="mt-3 [text-shadow:none]"><QollanmaVideo /></div>}
        {!oquvchi && holat && <div className="mt-3 flex gap-2 [text-shadow:none]"><EmaktabYuklash yoqaOladi={rahbar} />{rahbar && <Sozlama dan={holat.dan} admin={user?.role === "admin"} />}</div>}
      </BolimSarlavha>
      {isLoading ? <Loader2 className="mx-auto h-7 w-7 animate-spin text-primary" />
        : oquvchi ? <Oquvchi holat={holat} />
        : maktabsiz ? <><MaktabTanlash /><div className="rounded-2xl border bg-card"><MezonMaktablar /></div></>
        : holat?.yoqilgan ? <Xodim holat={holat} rahbar={rahbar} /> : <BeshBallik />}
    </div>
  );
}

function Sozlama({ dan, admin }: { dan: number | null; admin: boolean }) {
  const [ochiq, setOchiq] = useState(false);
  return (
    <>
      <button type="button" aria-label="Baholash tizimi" title="Baholash tizimi" onClick={() => setOchiq(true)} className="grid h-11 w-11 shrink-0 place-items-center rounded-xl bg-white/15 text-white transition hover:bg-white/25"><Settings2 className="h-5 w-5" /></button>
      <Dialog open={ochiq} onOpenChange={setOchiq}>
        <DialogContent className="max-w-md"><DialogHeader><DialogTitle>Baholash tizimi</DialogTitle><DialogDescription>5 ballik yoki BSB va CHSB</DialogDescription></DialogHeader>
          <div className="divide-y rounded-2xl border bg-card"><MezonSozlama dan={dan} />{admin && <MezonMaktablar />}</div></DialogContent>
      </Dialog>
    </>
  );
}

type OquvchiTab = "hafta" | "fanlar" | "yil" | "davomat";
function Oquvchi({ holat }: { holat: Holat | undefined }) {
  const [tab, setTab] = useState<OquvchiTab>("hafta");
  const { data: besh = [] } = useBaholar();
  return (
    <>
      <Tablar<OquvchiTab> faol={tab} tanla={setTab} tablar={[["hafta", "Hafta"], ["fanlar", "Fanlar"], ...(holat?.yoqilgan ? [["yil", "Chorak"], ["davomat", "Davomat"]] as const : [])]} />
      {tab === "hafta" && <HaftaKundaligi />}
      {tab === "yil" && <YillikJadval tur="baho" />}
      {tab === "davomat" && <YillikJadval tur="davomat" />}
      {tab === "fanlar" && <>
        {holat?.yoqilgan && <MezonOquvchi joriy={holat.chorak} />}
        {(!holat?.yoqilgan || besh.length > 0) && <section className="space-y-3">{holat?.yoqilgan && <h2 className="text-lg font-bold">5 ballik baholar</h2>}<BeshBallik /></section>}
      </>}
    </>
  );
}

type Tab = "sinflar" | "jurnal" | "baho" | "davomat";
function Xodim({ holat, rahbar }: { holat: Holat; rahbar: boolean }) {
  const { user } = useAuth(), dan = holat.dan ?? 1, mezonli = (s: string) => (parseInt(s, 10) || 0) >= dan;
  const [tab, setTab] = useState<Tab>(rahbar ? "sinflar" : "jurnal");
  const [sinfQ, setSinf] = useState(""), [fanQ, setFan] = useState(""), [chorak, setChorak] = useState(String(holat.chorak)), [besh, setBesh] = useState(false);
  const { data: hamma = [], isLoading: s1 } = useListClasses({ query: { queryKey: getListClassesQueryKey() } });
  const { data: tanlov, isLoading: s2 } = useQuery<{ darslar: { sinf: string; fan: string }[] }>({ queryKey: ["uy-vazifa-tanlov"], queryFn: () => api("/uy-vazifa/tanlov"), enabled: !rahbar });
  const { data: baholar = [] } = useBaholar();
  // Rahbariyat hamma sinfni ko'radi. O'qituvchida faqat dars o'tadigan va o'zi rahbar bo'lgan sinflar chiqadi.
  // Darsi hali jadvalga yozilmagan o'qituvchi jurnalda sinfni hammasidan tanlaydi
  const darslar = tanlov?.darslar ?? [], hammasi = tartib(yagona(hamma.map((c) => c.name))), ozimniki = rahbar ? hammasi : tartib(yagona([user?.class_name, ...darslar.map((d) => d.sinf)]));
  const sinflar = tab === "jurnal" ? (ozimniki.length ? ozimniki : hammasi) : ozimniki.filter(mezonli), sinf = sinflar.includes(sinfQ) ? sinfQ : sinflar.find(mezonli) ?? sinflar[0] ?? "";
  const jurnalda = tab === "jurnal" && !!sinf && mezonli(sinf);
  const { data: sinfFanlari, isLoading: s3 } = useQuery<string[]>({ queryKey: ["mezon-fanlar", sinf], queryFn: () => api(`/mezon/fanlar?sinf=${encodeURIComponent(sinf)}`), enabled: jurnalda });
  const fanlar = yagona([...darslar.filter((d) => d.sinf === sinf).map((d) => d.fan), ...(sinfFanlari ?? []), ...COMMON_SUBJECTS]), fan = fanlar.includes(fanQ) ? fanQ : fanlar[0]!;
  const eski = baholar.filter((g) => g.class_name === sinf).length;
  const tablar: [Tab, string][] = [...(rahbar ? [["sinflar", "Sinflar"]] as [Tab, string][] : []), ["jurnal", "Jurnal"], ["baho", "Baholar"], ["davomat", "Davomat"]];
  return (
    <>
      <Tablar<Tab> faol={tab} tanla={setTab} tablar={tablar} />
      {s1 || s2 ? <Loader2 className="mx-auto h-7 w-7 animate-spin text-primary" /> : <>
        <div className="flex flex-col gap-2 md:flex-row">
          {tab !== "sinflar" && sinf && (
            <div className={`grid gap-2 md:w-96 ${jurnalda ? "grid-cols-[7rem_minmax(0,1fr)]" : ""}`}>
              <Tanla nom="Sinf" qiymat={sinf} tanla={setSinf} variantlar={sinflar} />
              {jurnalda && <Tanla nom="Fan" qiymat={fan} tanla={setFan} variantlar={fanlar} />}
            </div>
          )}
          {(tab !== "jurnal" || jurnalda) && <div className="min-w-0 flex-1"><ChorakTanlov qiymat={chorak} tanla={setChorak} /></div>}
        </div>
        {tab === "sinflar" ? <SinflarUmumiy chorak={chorak} och={(s) => { setSinf(s); setTab("baho"); }} />
          : !sinf ? <p className="py-8 text-center text-muted-foreground">Sizga hali sinf biriktirilmagan</p>
          : tab !== "jurnal" ? <SinfJadvali sinf={sinf} chorak={chorak} tur={tab} />
          : !jurnalda ? <BeshBallik sinf={sinf} />
          : s3 ? <Loader2 className="mx-auto h-7 w-7 animate-spin text-primary" /> : <>
            <MezonJurnal joy={{ sinf, fan, chorak }} />
            {eski > 0 && <Button variant="outline" className="h-11 w-full" onClick={() => setBesh(!besh)}>{besh ? "Yig'ish" : `5 ballik baholar (${eski})`}</Button>}
            {eski > 0 && besh && <BeshBallik sinf={sinf} />}
          </>}
      </>}
    </>
  );
}
