// Tuman bo'yicha umumiy ko'rinish: xalq ta'limi bo'limi rahbarining bosh sahifasi. Ma'lumot o'zgartirilmaydi, jonli kuzatuvda ko'rish va chaqirish bor.
import { useRef, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { CalendarOff, ChevronRight, Loader2, Search } from "lucide-react";
import { Link } from "wouter";
import { Tanlov } from "@/components/forma";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { api } from "@/lib/face";
import { uzDayText } from "@/lib/uz-date";
import { MaktablarXaritasi } from "@/modules/joylashuv/maktablar-xaritasi";
import { JonliQator, useJonliMaktablar } from "@/modules/faceid/watch/jonli-qator";
import { foiz, son, SonlarKartasi, type TumanMaktab } from "./tuman-types";

const TARTIB = [["raqam", "Raqami"], ["davomat", "Davomati"], ["faol", "Faolligi"]] as const;
type Tartib = (typeof TARTIB)[number][0];
const davomatFoizi = (m: TumanMaktab) => (m.davomat ? foiz(m.davomat.keldi, m.oquvchi) : -1);
const jamla = (l: TumanMaktab[], k: "oquvchi" | "xodim" | "sinf" | "guruh" | "oquvchi_faol" | "xodim_faol") => l.reduce((a, m) => a + m[k], 0);

/** Eng oxirgi o'quv kunida Face ID ishlagan maktablar birga hisoblanadi */
function TumanDavomati({ list }: { list: TumanMaktab[] }) {
  const sana = list.map((m) => m.davomat?.sana ?? "").sort().at(-1);
  if (!sana) return null;
  const shu = list.filter((m) => m.davomat?.sana === sana);
  const jami = jamla(shu, "oquvchi"), keldi = shu.reduce((a, m) => a + m.davomat!.keldi, 0), kech = shu.reduce((a, m) => a + m.davomat!.kechikdi, 0);
  return (
    <Card>
      <CardContent className="p-4">
        <h2 className="font-semibold">Davomat</h2>
        <p className="text-sm text-muted-foreground">{uzDayText(sana)}, Face ID ishlagan {shu.length} ta maktab</p>
        <div className="mt-3 flex flex-wrap items-end gap-x-6 gap-y-3">
          <p className="text-5xl font-bold leading-none">{foiz(keldi, jami)}%</p>
          <dl className="flex gap-5 text-sm">
            {([["Keldi", keldi], ["Kechikdi", kech], ["Kelmadi", Math.max(0, jami - keldi)]] as const).map(([k, v]) => (
              <div key={k}><dt className="text-muted-foreground">{k}</dt><dd className="text-lg font-semibold tabular-nums">{son(v)}</dd></div>
            ))}
          </dl>
        </div>
      </CardContent>
    </Card>
  );
}

/** Hozir Face ID ekrani yoki kuzatuv kameralari ulangan maktablar: ko'rish va navbatchini chaqirish shu yerda */
function JonliKuzatuv({ list }: { list: TumanMaktab[] }) {
  const { data, error } = useJonliMaktablar(true);
  const korilgan = useRef(new Set<number>()); // ulangani uzilsa ham qatori turadi, sababi ko'rinib qolsin
  for (const j of data ?? []) if (j.kiosklar.length) korilgan.current.add(j.id);
  const ulangan = list.filter((m) => korilgan.current.has(m.id));
  return (
    <Card>
      <CardContent className="p-4">
        <h2 className="font-semibold">Jonli kuzatuv</h2>
        {ulangan.length ? (
          <ul className="mt-1 divide-y">
            {ulangan.map((m) => (
              <li key={m.id} className="py-3 last:pb-0">
                <JonliQator school={m} nomi={m.nom} kiosklar={data?.find((j) => j.id === m.id)?.kiosklar ?? []} />
              </li>
            ))}
          </ul>
        ) : <p className="mt-1 text-sm text-muted-foreground">{error ? (error as Error).message : !data ? "Tekshirilmoqda…" : "Hozir hech bir maktabda planshet yoki kamera ulangan emas. Ulansa, shu yerda chiqadi."}</p>}
      </CardContent>
    </Card>
  );
}

function MaktabQatori({ m }: { m: TumanMaktab }) {
  const p = davomatFoizi(m);
  return (
    <Link href={`/tuman/maktab/${m.id}`} className="flex min-w-0 items-center gap-3 rounded-2xl border bg-card p-3.5 transition hover:border-primary/50 active:scale-[.99] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring">
      <span className="grid h-12 w-12 shrink-0 place-items-center rounded-xl bg-primary/15 text-lg font-bold text-primary">{m.id}</span>
      <span className="min-w-0 flex-1">
        <span className="flex items-center gap-2">
          <span className="truncate text-lg font-semibold leading-tight">{m.nom}</span>
          {m.tatil && <span className="inline-flex shrink-0 items-center gap-1 rounded-full bg-amber-500/15 px-2 py-0.5 text-xs font-medium text-amber-700 dark:text-amber-300"><CalendarOff className="h-3 w-3" /> Ta'til</span>}
        </span>
        <span className="block truncate text-sm text-muted-foreground">{m.direktor || "Direktori kiritilmagan"}</span>
        <span className="mt-0.5 block text-sm text-muted-foreground">{son(m.oquvchi_faol)} / {son(m.oquvchi)} o'quvchi faol</span>
      </span>
      <span className="shrink-0 text-right">
        <b className={`block text-xl tabular-nums ${p < 0 ? "text-muted-foreground" : ""}`}>{p < 0 ? "–" : `${p}%`}</b>
        <span className="block text-xs text-muted-foreground">davomat</span>
      </span>
      <ChevronRight className="h-5 w-5 shrink-0 text-muted-foreground" />
    </Link>
  );
}

export default function TumanDashboard() {
  const [q, setQ] = useState("");
  const [korinish, setKorinish] = useState<"royxat" | "xarita">("royxat");
  const [tartib, setTartib] = useState<Tartib>("raqam");
  const { data, isLoading, error, refetch } = useQuery<{ bugun: string; maktablar: TumanMaktab[] }>({
    queryKey: ["tuman-umumiy"], queryFn: () => api("/tuman/umumiy"), staleTime: 60_000,
  });
  if (isLoading) return <Loader2 className="mx-auto my-16 h-7 w-7 animate-spin text-primary" />;
  if (error || !data) return (
    <div className="space-y-3 py-12 text-center text-muted-foreground"><p>{(error as Error | null)?.message ?? "Ma'lumot kelmadi"}</p><Button variant="outline" onClick={() => void refetch()}>Qayta urinish</Button></div>
  );

  const list = data.maktablar, soz = q.trim().toLowerCase();
  const korinadi = list.filter((m) => !soz || String(m.id) === soz || `${m.nom} ${m.direktor}`.toLowerCase().includes(soz))
    .sort((a, b) => (tartib === "davomat" ? davomatFoizi(b) - davomatFoizi(a) : tartib === "faol" ? foiz(b.oquvchi_faol, b.oquvchi) - foiz(a.oquvchi_faol, a.oquvchi) : 0) || a.id - b.id);

  return (
    <div className="space-y-4 pb-8">
      <SonlarKartasi
        sonlar={[["maktablar", "Maktab", list.length], ["oquvchi", "O'quvchi", jamla(list, "oquvchi")], ["xodim", "Xodim", jamla(list, "xodim")], ["sinflar", "Sinf", jamla(list, "sinf")]]}
        ulushlar={[["Haftada kirgan o'quvchilar", jamla(list, "oquvchi_faol"), jamla(list, "oquvchi")], ["Haftada kirgan xodimlar", jamla(list, "xodim_faol"), jamla(list, "xodim")]]}
      />
      <JonliKuzatuv list={list} />
      <TumanDavomati list={list} />
      <section className="space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2"><h2 className="text-lg font-bold">Maktablar</h2>
          <Tanlov nom="Ko'rinishi" qiymat={korinish} tanla={(v: "royxat" | "xarita") => setKorinish(v)} variantlar={[["royxat", "Ro'yxat"], ["xarita", "Xarita"]]} /></div>
        {korinish === "xarita" ? <MaktablarXaritasi list={list} /> : <>
        <div className="flex flex-col gap-3 md:flex-row">
          <div className="relative flex-1">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
            <Input className="h-11 pl-9" placeholder="Raqami, nomi yoki direktori" aria-label="Maktab qidirish" value={q} onChange={(e) => setQ(e.target.value)} />
          </div>
          <Tanlov nom="Tartiblash" qiymat={tartib} tanla={(v: Tartib) => setTartib(v)} variantlar={TARTIB} />
        </div>
        <div className="grid grid-cols-1 gap-3 md:grid-cols-2">{korinadi.map((m) => <MaktabQatori key={m.id} m={m} />)}</div>
        {!korinadi.length && <p className="rounded-2xl border border-dashed py-10 text-center text-sm text-muted-foreground">Bunday maktab topilmadi</p>}
        </>}
      </section>
    </div>
  );
}
