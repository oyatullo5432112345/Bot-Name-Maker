// "Tangalarim" bo'laklari: balans va unvon, tanga qanday ishlanadi, so'nggi harakatlar
import { UnvonMedal } from "@/components/unvon-medal";
import { ChevronDown, ChevronRight } from "lucide-react";
import { Link } from "wouter";
import { BolimSarlavha, bolimRasmi } from "@/components/bolim-sarlavha";
import { uzKun } from "@/lib/uz-date";
import type { MyTanga } from "./coins-page";

/** Sahifa tepasi: nechta tanga bor, qaysi unvon va keyingisigacha qancha */
export function Hisobim({ my }: { my?: MyTanga }) {
  const keyingi = my?.next_unvon, boshi = my?.unvon.min_tanga ?? 0;
  return (
    <BolimSarlavha rasm="tanga" nom="Tangalarim">
      {!my ? <div className="h-[5.25rem]" /> : (
        <>
          <p className="mt-0.5 flex flex-wrap items-baseline gap-x-2.5"><b className="text-5xl font-black leading-tight tracking-tight text-[#ffd257] tabular-nums">{my.total}</b><span className="inline-flex items-center gap-1.5 font-bold"><UnvonMedal id={my.unvon.id} className="h-8 w-8" /><span>{my.unvon.title}</span></span></p>
          {keyingi && (
            <div className="mt-1 max-w-sm">
              <div className="h-2 overflow-hidden rounded-full bg-white/20"><div className="h-full rounded-full bg-[linear-gradient(90deg,#fde68a,#f59e0b)]" style={{ width: `${Math.min(100, Math.max(2, ((my.total - boshi) / (keyingi.min_tanga - boshi)) * 100))}%` }} /></div>
              <p className="mt-1.5 text-sm leading-snug text-white/90"><span className="font-semibold">{keyingi.title}</span> <span>{`unvoniga yana ${keyingi.min_tanga - my.total} tanga`}</span></p>
            </div>
          )}
        </>
      )}
    </BolimSarlavha>
  );
}

const Miqdor = ({ n, gacha }: { n: string; gacha?: boolean }) => (
  <span className="shrink-0 text-right font-extrabold tabular-nums text-amber-600 dark:text-amber-400"><span className="block text-lg leading-tight">{n}</span>{gacha && <span className="block text-xs font-semibold">eng ko'pi</span>}</span>
);
const Rasm = ({ nom }: { nom: string }) => <img src={bolimRasmi(nom)} alt="" width={44} height={44} className="h-11 w-11 shrink-0 object-contain" />;
const QATOR = "flex min-h-16 items-center gap-3 px-4 py-2.5";

function Yol({ href, rasm, nom, izoh, miqdor }: { href?: string; rasm: string; nom: string; izoh: string; miqdor: string }) {
  const ichi = <><Rasm nom={rasm} /><span className="min-w-0 flex-1"><b className="block font-semibold leading-snug">{nom}</b><span className="block text-sm leading-snug text-muted-foreground">{izoh}</span></span><Miqdor n={miqdor} />{href ? <ChevronRight className="h-4 w-4 shrink-0 text-muted-foreground" /> : <span className="w-4 shrink-0" />}</>;
  return href ? <Link href={href} className={`${QATOR} transition hover:bg-muted/60`}>{ichi}</Link> : <div className={QATOR}>{ichi}</div>;
}

function Batafsil({ rasm, nom, izoh, miqdor, qatorlar }: { rasm: string; nom: string; izoh: string; miqdor: string; qatorlar: [string, string][] }) {
  return (
    <details className="group">
      <summary className={`${QATOR} cursor-pointer list-none transition hover:bg-muted/60 [&::-webkit-details-marker]:hidden`}>
        <Rasm nom={rasm} /><span className="min-w-0 flex-1"><b className="block font-semibold leading-snug">{nom}</b><span className="block text-sm leading-snug text-muted-foreground">{izoh}</span></span><Miqdor n={miqdor} gacha />
        <ChevronDown className="h-4 w-4 shrink-0 text-muted-foreground transition group-open:rotate-180" />
      </summary>
      <dl className="mx-4 mb-3 space-y-1.5 rounded-xl bg-muted px-3.5 py-2.5 text-sm">
        {qatorlar.map(([k, v]) => <div key={k} className="flex justify-between gap-3"><dt className="text-muted-foreground">{k}</dt><dd className="font-bold tabular-nums">{v}</dd></div>)}
      </dl>
    </details>
  );
}

/** Miqdorlar server bilan bir xil: games/coins.ts, games/rewards.ts, library/library.ts */
export function TangaYollari({ bugunKirdi }: { bugunKirdi: boolean }) {
  return (
    <section className="overflow-hidden rounded-2xl border bg-card lg:col-start-2 lg:row-span-3 lg:row-start-1">
      <h2 className="px-4 pb-1 pt-4 text-lg font-bold">Tanga qanday ishlanadi</h2>
      <div className="divide-y">
        <Batafsil rasm="baho" nom="Yaxshi baholar" izoh="Kunlik o'rtacha bahoga qarab" miqdor="+15" qatorlar={[["4.5 – 5.0", "+15"], ["4.0 – 4.4", "+10"], ["3.5 – 3.9", "+6"], ["3.0 – 3.4", "+3"]]} />
        <Yol href="/kutubxona" rasm="kutubxona" nom="Kitob o'qish" izoh="O'qib, testdan o'tsangiz" miqdor="+25" />
        <Batafsil rasm="jadval" nom="Darsni qoldirmaslik" izoh="Har hafta va har oy" miqdor="+30" qatorlar={[["Bir hafta", "+10"], ["Bir oy", "+30"]]} />
        <Batafsil rasm="olimpiada" nom="Olimpiada" izoh="Qatnashsangiz ham tanga bor" miqdor="+100" qatorlar={[["Ro'yxatdan o'tish", "+5"], ["Qatnashish", "+10"], ["3-o'rin", "+30"], ["2-o'rin", "+50"], ["1-o'rin", "+100"]]} />
        <Yol rasm="tanga" nom="Har kuni kirish" izoh={bugunKirdi ? "Bugungisini oldingiz" : "Kuniga bir marta"} miqdor="+2" />
        <Yol rasm="sovga" nom="Tug'ilgan kun" izoh="Shu haftada kirsangiz" miqdor="+20" />
      </div>
    </section>
  );
}

const MANBA: Record<string, string> = {
  grade: "Baho", olimpiada: "Olimpiada", attendance: "Davomat", birthday: "Tug'ilgan kun", daily_login: "Kunlik kirish", reklama: "Video", video: "Video",
  elib: "Kutubxona", game_idle: "Maktab olami", sayohat: "Sayohat", new_year: "Yangi yil", merge: "Milliy hunar", game: "O'yin", shop: "Do'kon", manual: "Admin",
};

export function Harakatlar({ my }: { my: MyTanga }) {
  return (
    <section className="rounded-2xl border bg-card p-4 lg:col-start-1">
      <h2 className="text-lg font-bold">Tanga tarixi</h2>
      <dl className="mt-3 grid grid-cols-3 divide-x rounded-xl bg-muted py-2.5 text-center">
        {([["Baholar", my.grade_tanga], ["Bonuslar", my.bonus_tanga], ["Sarflangan", my.spent]] as const).map(([k, v]) => <div key={k} className="flex flex-col-reverse px-1"><dt className="text-sm text-muted-foreground">{k}</dt><dd className="text-lg font-bold tabular-nums">{v}</dd></div>)}
      </dl>
      {my.history.length > 0 && (
        <ul className="mt-1 divide-y">
          {my.history.map((h, i) => (
            <li key={i} className="flex items-center gap-3 py-2.5">
              <div className="min-w-0 flex-1"><p className="break-words text-sm font-medium leading-snug">{h.reason}</p><p className="text-sm text-muted-foreground"><span>{MANBA[h.source] ?? h.source}</span>, <span>{uzKun(h.created_at)}</span></p></div>
              <span className={`shrink-0 font-bold tabular-nums ${h.amount > 0 ? "text-emerald-600 dark:text-emerald-400" : "text-red-600 dark:text-red-400"}`}>{h.amount > 0 && "+"}{h.amount}</span>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
