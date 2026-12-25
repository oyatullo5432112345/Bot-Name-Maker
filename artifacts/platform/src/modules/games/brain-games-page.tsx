// Intellektual o'yinlar: hamma o'yin bitta 3D orolda. Xohlagan odam oddiy ro'yxatga o'tadi.
import { lazy, Suspense, useCallback, useLayoutEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { createPortal } from "react-dom";
import { Link, useLocation } from "wouter";
import { ArrowRight, ChevronLeft, ChevronRight, LayoutGrid, Lock, Maximize2, Mountain, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useAuth } from "@/lib/use-auth";
import { GAMES, LEVELS } from "@/modules/brain/games";
import { loadProgress, summary } from "@/modules/brain/progress";
import { QulfOynasi, useOyinQulfi, type OyinId } from "./oyin-qulfi";
import { JOYLAR, binoRasmi, type JoyId, type OyinJoyi } from "./oyinlar";
import type { Joy } from "./orol-3d";
import { rasm } from "./rasm";

const Orol3D = lazy(() => import("./orol-3d"));
const STAFF_ROLES = ["admin", "director", "zam_direktor", "zavuch", "teacher", "sinf_rahbari", "boshlangich_oqituvchi"];
const BOLIMLAR: { tur: OyinJoyi["tur"]; nom: string; izoh: string }[] = [
  { tur: "aql", nom: "Aql o'yinlari", izoh: "Bepul, tangasiz. Har o'yinda 10 daraja" },
  { tur: "tanga", nom: "Tanga o'yinlari", izoh: "Yig'gan tangangizni sarflab o'ynaysiz" },
  { tur: "jamoa", nom: "Jamoa o'yinlari", izoh: "O'qituvchi darsda sinf bilan o'tkazadi" },
  { tur: "natija", nom: "Natijalar", izoh: "Tangalar va g'oliblar" },
];
const eslab = (k: string, v?: string) => { try { if (v === undefined) return sessionStorage.getItem(k) ?? ""; sessionStorage.setItem(k, v); } catch { /* xotira yopiq */ } return v ?? ""; };

function Daraja({ passed, stars, color }: { passed: number; stars: number; color: string }) {
  return (
    <span className="flex items-center gap-2 text-xs font-bold tabular-nums">
      <span className="h-1.5 flex-1 overflow-hidden rounded-full bg-secondary"><span className="block h-full rounded-full" style={{ width: `${(passed / LEVELS) * 100}%`, background: color }} /></span>
      <span>{passed}/{LEVELS}</span>
      <span className="inline-flex items-center gap-0.5"><img src={rasm("yulduz")} alt="" className="h-4 w-4" />{stars}</span>
    </span>
  );
}

export default function BrainGamesPage() {
  const { user } = useAuth();
  const [, ot] = useLocation();
  const [saved] = useState(() => loadProgress(user?.login ?? ""));
  const { tayyor, qulf } = useOyinQulfi();
  const [yopiq, setYopiq] = useState<{ nom: string; sana: string } | null>(null);
  const [uch, setUch] = useState(() => eslab("oyinlar_korinish") !== "royxat");
  const [katta, setKatta] = useState(false);
  const [xato, setXato] = useState(false);
  const isStaff = !!user && STAFF_ROLES.includes(user.role);

  const holat = useCallback((j: OyinJoyi) => {
    const g = GAMES.find((x) => x.id === j.id), sana = j.tur === "natija" ? null : qulf(j.id as OyinId);
    return { sana, oqituvchi: j.tur === "jamoa" && !isStaff, info: g ? summary(saved, g.id) : null, color: g?.color ?? "" };
  }, [qulf, isStaff, saved]);

  // Orol o'quvchi oxirgi kirgan binodan, birinchi marta esa navbatdagi o'yindan boshlanadi
  const [tanlangan, setTanlangan] = useState<JoyId>(() => {
    const oxirgi = eslab("oyinlar_joy");
    return (JOYLAR.find((j) => j.id === oxirgi) ?? JOYLAR.find((j) => j.tur === "aql" && summary(saved, j.id as (typeof GAMES)[number]["id"]).passed < LEVELS) ?? JOYLAR[0]!).id;
  });
  const n = JOYLAR.findIndex((j) => j.id === tanlangan), joy = JOYLAR[n]!, h = holat(joy);
  const tanla = (id: string) => { setTanlangan(id as JoyId); eslab("oyinlar_joy", id); };
  const yulduz = GAMES.reduce((s, g) => s + summary(saved, g.id).stars, 0);
  const qulflar = JOYLAR.map((j) => (holat(j).sana ? "1" : "0")).join("");
  const belgilar = useMemo((): Joy[] => JOYLAR.map((j) => {
    const { sana, info } = holat(j);
    return { id: j.id, nom: j.nom, belgi: sana ? "" : info ? `★ ${info.stars}` : "", yopiq: !!sana };
  }), [qulflar, tayyor]); // eslint-disable-line react-hooks/exhaustive-deps
  const kir = () => { if (h.sana) setYopiq({ nom: joy.nom, sana: h.sana }); else ot(joy.href); };
  const almashtir = (v: boolean) => { setUch(v); setKatta(false); eslab("oyinlar_korinish", v ? "orol" : "royxat"); };

  const tugma = h.oqituvchi ? null : h.sana ? <><Lock className="h-4 w-4" /> {`${h.sana.replace(/^\d+-yil /, "")}da ochiladi`}</>
    : <>{h.info ? (h.info.passed ? `Davom etish, ${h.info.opened}-daraja` : "O'ynash") : "Kirish"} <ArrowRight className="h-5 w-5" /></>;

  return (
    <div className="mx-auto max-w-5xl space-y-4 pb-4">
      <header className="flex items-center justify-between gap-3">
        <div className="min-w-0">
          <h1 className="text-2xl font-extrabold leading-tight tracking-tight sm:text-3xl">Intellektual o'yinlar</h1>
          <p className="mt-0.5 flex items-center gap-1 text-sm font-semibold tabular-nums text-muted-foreground"><img src={rasm("yulduz")} alt="" className="h-4 w-4" />{`${yulduz} / ${GAMES.length * LEVELS * 3} yulduz`}</p>
        </div>
        <div className="flex shrink-0 gap-1 rounded-xl bg-muted p-1">
          {([[true, "3D orol", Mountain], [false, "Ro'yxat", LayoutGrid]] as const).map(([v, nom, Icon]) => (
            <button key={nom} onClick={() => almashtir(v)} aria-label={nom} aria-pressed={uch === v} className={`flex h-10 items-center gap-1.5 rounded-lg px-3 text-sm font-semibold transition ${uch === v ? "bg-background shadow-sm" : "text-muted-foreground"}`}><Icon className="h-4 w-4" /><span className="hidden sm:inline">{nom}</span></button>
          ))}
        </div>
      </header>

      {uch && !xato ? (
        <Sahna katta={katta}>
          <Suspense fallback={null}><Orol3D joylar={belgilar} tanlangan={tanlangan} onTanla={tanla} onXato={() => setXato(true)} /></Suspense>
          <button onClick={() => setKatta(!katta)} aria-label={katta ? "Yopish" : "Butun ekran"} className="absolute right-2.5 top-[max(.625rem,env(safe-area-inset-top))] flex h-11 w-11 items-center justify-center rounded-xl bg-[#101828]/75 text-white">{katta ? <X className="h-5 w-5" /> : <Maximize2 className="h-5 w-5" />}</button>
          <section aria-live="polite" className="absolute inset-x-2.5 bottom-[max(.625rem,env(safe-area-inset-bottom))] mx-auto max-w-md rounded-2xl border bg-card p-3 shadow-2xl">
            <div className="flex items-center gap-2">
              <button onClick={() => tanla(JOYLAR[(n + JOYLAR.length - 1) % JOYLAR.length]!.id)} aria-label="Oldingi o'yin" className="flex h-11 w-9 shrink-0 items-center justify-center rounded-xl border"><ChevronLeft className="h-5 w-5" /></button>
              <div className="min-w-0 flex-1 text-center">
                <h2 className="font-extrabold leading-tight">{joy.nom}</h2>
                <p className="mt-0.5 text-[13px] leading-snug text-muted-foreground">{h.oqituvchi ? "Bu o'yinni o'qituvchi darsda o'tkazadi" : joy.izoh}</p>
              </div>
              <button onClick={() => tanla(JOYLAR[(n + 1) % JOYLAR.length]!.id)} aria-label="Keyingi o'yin" className="flex h-11 w-9 shrink-0 items-center justify-center rounded-xl border"><ChevronRight className="h-5 w-5" /></button>
            </div>
            {h.info && !h.sana && <div className="mt-2.5"><Daraja {...h.info} color={h.color} /></div>}
            {tugma && <Button onClick={kir} variant={h.sana ? "secondary" : "default"} className="mt-2.5 h-12 w-full rounded-xl text-base font-bold">{tugma}</Button>}
          </section>
        </Sahna>
      ) : (
        <div className="space-y-6">
          {xato && uch && <p className="rounded-xl bg-muted px-3 py-2.5 text-sm">Bu qurilmada 3D ochilmadi, o'yinlar ro'yxatda turibdi.</p>}
          {BOLIMLAR.filter((b) => b.tur !== "jamoa" || isStaff).map((b) => (
            <section key={b.tur}>
              <h2 className="text-lg font-extrabold tracking-tight">{b.nom}</h2>
              <p className="mb-2.5 text-sm text-muted-foreground">{b.izoh}</p>
              <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-3 lg:grid-cols-4">
                {JOYLAR.filter((j) => j.tur === b.tur).map((j) => <Karta key={j.id} j={j} {...holat(j)} yopiqBosildi={(sana) => setYopiq({ nom: j.nom, sana })} />)}
              </div>
            </section>
          ))}
        </div>
      )}
      <QulfOynasi oyin={yopiq} yop={() => setYopiq(null)} />
    </div>
  );
}

function Karta({ j, sana, info, color, yopiqBosildi }: { j: OyinJoyi; sana: string | null; info: ReturnType<typeof summary> | null; color: string; yopiqBosildi: (sana: string) => void }) {
  const ichi: ReactNode = (
    <>
      <span className="relative block aspect-[4/3] w-full overflow-hidden bg-[#7fb35a]">
        <img src={binoRasmi(j.id)} alt="" loading="lazy" className={`h-full w-full object-cover ${sana ? "brightness-[.55] saturate-[.6]" : ""}`} />
        {sana && <span className="absolute inset-0 m-auto flex h-11 w-11 items-center justify-center rounded-full bg-[#101828]/80 text-amber-300"><Lock className="h-5 w-5" /></span>}
      </span>
      <span className="flex flex-1 flex-col p-3">
        <span className="font-bold leading-tight">{j.nom}</span>
        <span className="mt-1 text-[13px] leading-snug text-muted-foreground">{j.izoh}</span>
        <span className="mt-auto block pt-2">{sana ? <span className="text-[13px] font-bold text-amber-700 dark:text-amber-400">{`${sana.replace(/^\d+-yil /, "")}da ochiladi`}</span> : info && <Daraja {...info} color={color} />}</span>
      </span>
    </>
  );
  const korinish = "flex h-full min-w-0 flex-col overflow-hidden rounded-2xl border bg-card text-left transition active:scale-[0.98] hover:border-primary/50";
  return sana ? <button type="button" onClick={() => yopiqBosildi(sana)} className={korinish}>{ichi}</button> : <Link href={j.href} className={korinish}>{ichi}</Link>;
}

/** Orol turadigan joy. Butun ekranga o'tganda 3D qayta yuklanmaydi: o'sha elementning o'zi sahifa ustiga ko'chadi */
function Sahna({ katta, children }: { katta: boolean; children: ReactNode }) {
  const joy = useRef<HTMLDivElement>(null), [quti] = useState(() => document.createElement("div"));
  useLayoutEffect(() => {
    quti.className = katta ? "fixed inset-0 z-50 overflow-hidden bg-[#1f7ba6]" : "relative h-full overflow-hidden rounded-3xl border bg-[#1f7ba6]";
    (katta ? document.body : joy.current!).appendChild(quti);
    if (!katta) return;
    document.body.style.overflow = "hidden";
    return () => { document.body.style.overflow = ""; };
  }, [katta, quti]);
  useLayoutEffect(() => () => quti.remove(), [quti]);
  return <div ref={joy} className="h-[calc(100dvh-18rem)] min-h-[420px] lg:h-[calc(100dvh-14rem)]">{createPortal(children, quti)}</div>;
}
