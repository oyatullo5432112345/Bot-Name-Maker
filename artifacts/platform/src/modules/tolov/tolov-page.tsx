// To'lov: o'quvchi o'zi uchun, sinf rahbari sinfidan tanlab, rahbariyat butun sinflar yoki bitta o'quvchi uchun
import { useOrqaga } from "@/lib/orqaga";
import { useState } from "react";
import { createPortal } from "react-dom";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { Check, ChevronLeft, ChevronRight, Loader2 } from "lucide-react";
import { BolimSarlavha } from "@/components/bolim-sarlavha";
import { Eslatma } from "@/components/forma";
import { Button } from "@/components/ui/button";
import { useAuth } from "@/lib/use-auth";
import { uzToday } from "@/lib/uz-date";
import { RejaTanlash, TolashTugmasi, useQaytish } from "./reja";
import { OY_NOMI, kun, som, tolovApi, type Oy, type TolovMalumot } from "./shared";

interface SinfQator { sinf: string; jami: number; tolangan: number }
interface Oquvchi { login: string; ism: string; oxiri: string | null }
interface Tarix { id: number; kim: string; oy: Oy; soni: number; summa: number; sana: string; sinflar: string | null }

const Kutish = () => <Loader2 className="mx-auto my-16 h-7 w-7 animate-spin text-muted-foreground" />;
const Xato = ({ e }: { e: Error }) => <p role="alert" className="rounded-2xl border bg-card p-4 text-destructive">{e.message}</p>;

export default function TolovSahifa() {
  const qc = useQueryClient();
  const { user } = useAuth();
  const { data, error } = useQuery<TolovMalumot, Error>({ queryKey: ["tolov", user?.login], queryFn: () => tolovApi(""), retry: 1, staleTime: 0 });
  const yangila = () => Promise.all([qc.invalidateQueries({ queryKey: ["tolov"] }), qc.invalidateQueries({ queryKey: ["maktab-holati"] })]);
  const kutyapti = useQaytish(undefined, yangila);
  return (
  <div className="space-y-4 pb-12">
      <BolimSarlavha rasm="tanga" nom="To'lov" izoh={data?.ozi ? "3 oy, 6 oy yoki 1 yilga" : data?.sinf ? `${data.sinf} sinfi` : undefined} />
      {kutyapti && <p role="status" className="flex items-center gap-2 rounded-2xl border bg-card p-4"><Loader2 className="h-5 w-5 animate-spin" /> To'lov tekshirilmoqda</p>}
      {error ? <Xato e={error} /> : !data ? <Kutish /> : (
        <>
          {data.sinov && <Eslatma tus="sariq">Sinov rejimi. Haqiqiy pul olinmaydi va bu bo'limni faqat siz ko'rasiz.</Eslatma>}
          {data.ozi ? <Ozi m={data} yangila={yangila} /> : <Kopchilik m={data} yangila={yangila} />}
        </>
      )}
    </div>
  );
}

function Ozi({ m, yangila }: { m: TolovMalumot; yangila: () => Promise<unknown> }) {
  const [oy, setOy] = useState<Oy>(12);
  const h = m.ozi!;
  return (
    <section className="space-y-4 rounded-2xl border bg-card p-4">
      <p className={`text-lg font-bold ${h.yopiq ? "text-rose-700 dark:text-rose-300" : ""}`}>{h.yopiq ? "Muddat tugagan" : h.oxiri ? `${kun(h.oxiri)} gacha to'langan` : `${h.bepul_gacha ? kun(h.bepul_gacha) : ""} gacha bepul`}</p>
      <RejaTanlash narxlar={m.narxlar} oy={oy} tanla={setOy} />
      <TolashTugmasi m={m} oy={oy} soni={1} kimga={{}} tayyor={yangila} />
      {!h.yopiq && <p className="text-sm text-muted-foreground">Yangi muddat hozirgisi tugagandan keyin boshlanadi, kun yo'qolmaydi.</p>}
    </section>
  );
}

function Kopchilik({ m, yangila }: { m: TolovMalumot; yangila: () => Promise<unknown> }) {
  const [oy, setOy] = useState<Oy>(12);
  const [sinf, setSinf] = useState<string | null>(m.sinf);
  const [sinflar, setSinflar] = useState<string[]>([]);
  const [bolalar, setBolalar] = useState<string[]>([]);
  const royxat = useQuery<SinfQator[], Error>({ queryKey: ["tolov", "sinflar"], queryFn: () => tolovApi("/sinflar"), enabled: m.rahbariyat, staleTime: 0 });
  const tarix = useQuery<Tarix[], Error>({ queryKey: ["tolov", "tarix"], queryFn: () => tolovApi("/tarix"), staleTime: 0 });
  const soni = sinf ? bolalar.length : (royxat.data ?? []).filter((s) => sinflar.includes(s.sinf)).reduce((a, s) => a + s.jami - s.tolangan, 0);
  const tayyor = async () => { setSinflar([]); setBolalar([]); await yangila(); };
  if (!m.rahbariyat && !m.sinf) return <p className="rounded-2xl border bg-card p-4 text-muted-foreground">Sizga sinf biriktirilmagan.</p>;
  return (
    <>
      {sinf ? <Sinf key={sinf} nom={sinf} tanlangan={bolalar} ozgartir={setBolalar} orqaga={m.rahbariyat ? () => { setSinf(null); setBolalar([]); } : undefined} />
        : royxat.error ? <Xato e={royxat.error} /> : !royxat.data ? <Kutish /> : (
          <Sinflar q={royxat.data} tanlangan={sinflar} ozgartir={setSinflar} och={(s) => { setSinf(s); setSinflar([]); }} />
        )}
      {!!tarix.data?.length && (
        <section className="rounded-2xl border bg-card p-4">
          <h2 className="font-semibold">To'lovlar tarixi</h2>
          <ul className="mt-1 divide-y">
            {tarix.data.map((t) => (
              <li key={t.id} className="flex items-start justify-between gap-3 py-3">
                <span className="min-w-0"><b className="block break-words font-medium leading-snug">{t.sinflar ?? "Ketgan o'quvchi"}, {t.soni} ta o'quvchi</b><span className="block break-words text-sm text-muted-foreground">{t.kim}, {OY_NOMI[t.oy]}, {kun(t.sana)}</span></span>
                <b className="shrink-0 tabular-nums">{som(t.summa)}</b>
              </li>
            ))}
          </ul>
        </section>
      )}
      {soni > 0 && <div aria-hidden className="h-52" />}
      {soni > 0 && createPortal(
        <div className="fixed inset-x-0 bottom-[calc(4.5rem+env(safe-area-inset-bottom))] z-20 px-4 min-[600px]:bottom-4 min-[600px]:left-24 lg:left-64">
          <section aria-label="To'lash" className="mx-auto max-w-2xl space-y-2 rounded-2xl border bg-card p-3 shadow-2xl">
            <RejaTanlash narxlar={m.narxlar} oy={oy} tanla={setOy} />
            <TolashTugmasi m={m} oy={oy} soni={soni} kimga={sinf ? { loginlar: bolalar } : { sinflar }} tayyor={tayyor} />
          </section>
        </div>, document.body)}
    </>
  );
}

const Belgi = ({ on }: { on: boolean }) => <span aria-hidden className={`grid h-6 w-6 shrink-0 place-items-center rounded-md border-2 ${on ? "border-primary bg-primary text-primary-foreground" : "border-muted-foreground/50"}`}>{on && <Check className="h-4 w-4" />}</span>;
const almashtir = (l: string[], v: string) => (l.includes(v) ? l.filter((x) => x !== v) : [...l, v]);

function Sinflar({ q, tanlangan, ozgartir, och }: { q: SinfQator[]; tanlangan: string[]; ozgartir: (v: string[]) => void; och: (s: string) => void }) {
  if (!q.length) return <p className="rounded-2xl border bg-card p-4 text-muted-foreground">Maktabda o'quvchi yo'q.</p>;
  return (
    <section className="rounded-2xl border bg-card p-4">
      <h2 className="font-semibold">Sinflar</h2>
      <p className="mt-1 text-sm text-muted-foreground">Butun sinf uchun belgilang yoki sinf nomini bosib, o'quvchini tanlang. To'laganlar qayta hisoblanmaydi.</p>
      <ul className="mt-2 divide-y">
        {q.map((s) => {
          const tola = s.tolangan >= s.jami, on = tanlangan.includes(s.sinf);
          return (
            <li key={s.sinf} className="flex items-center">
              <button type="button" role="checkbox" aria-checked={on} aria-label={`${s.sinf} butun sinf`} disabled={tola} onClick={() => ozgartir(almashtir(tanlangan, s.sinf))} className="grid h-14 w-11 shrink-0 place-items-start content-center disabled:opacity-30"><Belgi on={on} /></button>
              <button type="button" onClick={() => och(s.sinf)} className="flex min-h-14 min-w-0 flex-1 items-center gap-3 text-left">
                <b className="w-14 shrink-0 text-lg">{s.sinf}</b>
                <span className={`min-w-0 flex-1 text-sm tabular-nums ${tola ? "font-semibold text-emerald-700 dark:text-emerald-300" : "text-muted-foreground"}`}>{tola ? "Hammasi to'langan" : `${s.tolangan} / ${s.jami} to'langan`}</span>
                <ChevronRight className="h-5 w-5 shrink-0 text-muted-foreground" />
              </button>
            </li>
          );
        })}
      </ul>
    </section>
  );
}

function Sinf({ nom, tanlangan, ozgartir, orqaga }: { nom: string; tanlangan: string[]; ozgartir: (v: string[]) => void; orqaga?: () => void }) {
  useOrqaga(orqaga);
  const { data, error } = useQuery<Oquvchi[], Error>({ queryKey: ["tolov", "sinf", nom], queryFn: () => tolovApi(`/sinf?nom=${encodeURIComponent(nom)}`), staleTime: 0 });
  const bugun = uzToday(), tolanmagan = (data ?? []).filter((o) => !o.oxiri || o.oxiri < bugun).map((o) => o.login);
  const hammasi = tolanmagan.length > 0 && tolanmagan.every((l) => tanlangan.includes(l));
  return (
    <section className="rounded-2xl border bg-card p-4">
      {orqaga && <button type="button" onClick={orqaga} className="orqaga-havola -ml-1 inline-flex min-h-11 items-center gap-1 pr-3 text-sm font-medium text-primary"><ChevronLeft className="h-5 w-5" /> Sinflar</button>}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 className="text-lg font-bold">{nom}</h2>
        {tolanmagan.length > 0 && <Button variant="outline" className="h-11" onClick={() => ozgartir(hammasi ? [] : tolanmagan)}>{hammasi ? "Bekor qilish" : `To'lanmaganlar, ${tolanmagan.length} ta`}</Button>}
      </div>
      {error ? <p role="alert" className="mt-2 text-destructive">{error.message}</p> : !data ? <Kutish /> : !data.length ? <p className="mt-2 text-muted-foreground">Bu sinfda o'quvchi yo'q.</p> : (
        <ul className="mt-2 divide-y">
          {data.map((o) => {
            const on = tanlangan.includes(o.login), ochiq = !!o.oxiri && o.oxiri >= bugun;
            return (
              <li key={o.login}>
                <button type="button" role="checkbox" aria-checked={on} onClick={() => ozgartir(almashtir(tanlangan, o.login))} className="flex min-h-14 w-full items-center gap-3 py-2 text-left">
                  <Belgi on={on} />
                  <span className="min-w-0 flex-1 break-words font-medium leading-snug">{o.ism}</span>
                  <span className={`shrink-0 text-right text-sm tabular-nums ${ochiq ? "text-emerald-700 dark:text-emerald-300" : "text-muted-foreground"}`}>{ochiq ? `${kun(o.oxiri!)} gacha` : "To'lanmagan"}</span>
                </button>
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
}
