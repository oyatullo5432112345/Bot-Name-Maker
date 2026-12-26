// Ota-ona sahifasi: bolaning bugungi davomati, baholari va dars jadvali. Hisob ochish shart emas, sinf rahbari bergan havola bilan ochiladi.
import { TilTanlash } from "@/components/til-tanlash";
import { KorishQatori } from "@/components/korish-qatori";
import { namunaOtaOna } from "@/lib/korish";
import { useEffect, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { CalendarCheck, Clock3, DoorOpen, Loader2, LogOut, QrCode, SearchX, WifiOff } from "lucide-react";
import { Link } from "wouter";
import { Sorov, Tanlov } from "@/components/forma";
import { Button } from "@/components/ui/button";
import { API_BASE } from "@/lib/face";
import { FanNatijalar, QOIDA, RIM, UmumiyNatija, type FanNatija } from "@/modules/mezon/fan-natija";
import { addDays, uzDayText, uzKun, uzWeekday } from "@/lib/uz-date";
import { muddatMatni, type OquvchiVazifa } from "@/modules/uy-vazifa/shared";
import { OtaOnaAriza } from "@/modules/ariza/ota-ona-ariza";
import type { Ariza } from "@/modules/ariza/shared";
import { DmedKarta, useDmedNatija, type DmedHolat } from "./dmed-karta";
import { OtaOnaTolov } from "@/modules/tolov/ota-ona-tolov";
import type { OziHolati } from "@/modules/tolov/shared";
import { OtaOnaKurslar } from "@/modules/markaz/ota-ona-kurslar";
import { useBolalar, type SaqlanganBola } from "./bolalar";

interface Kun { sana: string; holat: string; keldi: string | null; ketdi: string | null }
interface Baho { fan: string; baho: number; izoh: string; ustoz: string; sana: string }
interface Dars { kun: number; dars: number; fan: string; ustoz: string; vaqt: string }
interface Mezon { chorak: number; fanlar: FanNatija[] }
interface Malumot { mezon?: Mezon | null; ism: string; sinf: string; maktab: string; bugun: string; davomat: Kun[]; baholar: Baho[]; vazifalar: Omit<OquvchiVazifa, "id">[]; arizalar: Ariza[]; oila?: SaqlanganBola[]; bot: string | null; dmed?: DmedHolat | null; tolov?: OziHolati; jadval: Dars[] }

const KUNLAR = ["Dushanba", "Seshanba", "Chorshanba", "Payshanba", "Juma", "Shanba"];
const birinchiIsm = (ism: string) => ism.trim().split(/\s+/)[1] ?? ism.trim();
const haftaKuni = (sana: string) => new Date(sana).getUTCDay();

const HOLAT: Record<string, { nom: string; rang: string }> = {
  kelgan: { nom: "Vaqtida keldi", rang: "text-emerald-700 dark:text-emerald-300" },
  kech: { nom: "Kech keldi", rang: "text-amber-700 dark:text-amber-300" },
  sababli: { nom: "Sababli kelmadi", rang: "text-blue-700 dark:text-blue-300" },
  kelmagan: { nom: "Kelmadi", rang: "text-rose-700 dark:text-rose-300" },
};
const BUGUN: Record<string, { matn: string; fon: string }> = {
  kelgan: { matn: "Maktabda", fon: "from-emerald-700 to-emerald-600" },
  kech: { matn: "Maktabda, kech keldi", fon: "from-amber-700 to-amber-600" },
  sababli: { matn: "Bugun sababli kelmadi", fon: "from-blue-800 to-blue-600" },
  kelmagan: { matn: "Hali maktabga kelmagan", fon: "from-rose-800 to-rose-600" },
  "darsi boshlanmagan": { matn: "Darsi hali boshlanmagan", fon: "from-blue-800 to-blue-600" },
  "ta'til": { matn: "Bugun ta'til", fon: "from-blue-800 to-blue-600" },
  belgilanmagan: { matn: "Bugun davomat hali belgilanmagan", fon: "from-slate-700 to-slate-600" },
};
const bahoRang = (b: number) => (b >= 5 ? "bg-emerald-600" : b === 4 ? "bg-blue-600" : b === 3 ? "bg-amber-600" : "bg-rose-600");

class Yaroqsiz extends Error {}

export default function OtaOnaSahifa() {
  useDmedNatija();
  const { bolalar, tanlangan, tanla, ismla, qosh, olibTashla } = useBolalar();
  const [chiqish, setChiqish] = useState(false);
  const { data, error, isLoading, refetch } = useQuery<Malumot, Error>({
    queryKey: ["ota-ona", tanlangan], enabled: !!tanlangan, refetchInterval: 2 * 60_000,
    retry: (n, e) => !(e instanceof Yaroqsiz) && n < 2,
    queryFn: async () => {
      const r = await fetch(`${API_BASE}/ota-ona`, { headers: { "X-Ota-Ona": tanlangan! }, cache: "no-store" });
      if (r.ok) return r.json();
      const matn = ((await r.json().catch(() => null)) as { error?: string } | null)?.error ?? "";
      if (r.status < 500) throw new Yaroqsiz(matn);
      throw new Error(matn);
    },
  });
  const ism = data?.ism;
  const oila = data?.oila;
  useEffect(() => { if (oila?.length) qosh(oila); }, [oila]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { if (tanlangan && ism && bolalar.find((b) => b.kalit === tanlangan)?.ism !== ism) ismla(tanlangan, ism); }, [ism, tanlangan]); // eslint-disable-line react-hooks/exhaustive-deps

  return (
    <main className="min-h-dvh bg-background pb-12 text-foreground">
      {namunaOtaOna() && <KorishQatori ism="" />}
      <div className="mx-auto max-w-xl space-y-4 p-4">
        {bolalar.length > 1 && <Tanlov nom="Farzandlaringiz" qiymat={tanlangan ?? ""} tanla={tanla} variantlar={bolalar.map((b) => [b.kalit, b.ism ? birinchiIsm(b.ism) : "Yangi"] as const)} />}
        {!tanlangan ? <Kirish />
          : isLoading ? <div className="flex justify-center py-32"><Loader2 className="h-8 w-8 animate-spin text-primary" /></div>
            : data ? <Bola d={data} eskirgan={!!error}><OtaOnaAriza key={tanlangan} kalit={tanlangan} ism={data.ism} arizalar={data.arizalar} bot={data.bot} yangila={refetch} /><OtaOnaKurslar key={`k${tanlangan}`} kalit={tanlangan} />{data.tolov?.ishlayapti && <OtaOnaTolov key={`t${tanlangan}`} kalit={tanlangan} holat={data.tolov} yangila={refetch} />}{data.dmed && <DmedKarta key={`d${tanlangan}`} kalit={tanlangan} holat={data.dmed} yangila={refetch} />}</Bola>
              : error instanceof Yaroqsiz ? (
                <Xabar Belgi={SearchX} nom="Havola ishlamaydi" matn={error.message || "Sinf rahbaridan yangi havola so'rang."}>
                  <Button className="h-12 w-full" onClick={() => olibTashla(tanlangan)}>Bu havolani olib tashlash</Button>
                </Xabar>
              ) : (
                <Xabar Belgi={WifiOff} nom="Ma'lumot kelmadi" matn="Internetni tekshirib, qayta urinib ko'ring."><Button className="h-12 w-full" onClick={() => void refetch()}>Qayta urinish</Button></Xabar>
              )}
        {data && !namunaOtaOna() && (
          <Button variant="ghost" className="h-12 w-full text-muted-foreground" onClick={() => setChiqish(true)}><LogOut className="h-4 w-4" /> Bu telefondan olib tashlash</Button>
        )}
        <TilTanlash />
      </div>
      <Sorov savol={chiqish ? "Bu telefondan olib tashlansinmi?" : null} matn="Qayta ochish uchun sinf rahbari bergan havola yoki QR kod kerak bo'ladi." tugma="Olib tashlash"
        yop={() => setChiqish(false)} bajar={() => { if (tanlangan) olibTashla(tanlangan); }} />
    </main>
  );
}

function Xabar({ Belgi, nom, matn, children }: { Belgi: typeof QrCode; nom: string; matn: string; children: React.ReactNode }) {
  return (
    <section className="mt-10 space-y-4 rounded-3xl border bg-card p-6 text-center">
      <Belgi className="mx-auto h-14 w-14 text-primary" />
      <h1 className="text-2xl font-extrabold tracking-tight">{nom}</h1>
      <p className="text-muted-foreground">{matn}</p>
      {children}
    </section>
  );
}

function Kirish() {
  return (
    <Xabar Belgi={QrCode} nom="Ota-onalar uchun" matn="Farzandingizning davomati, baholari va dars jadvali shu yerda ko'rinadi.">
      <ol className="space-y-3 text-left">
        {["Sinf rahbaridan ota-ona havolasini yoki QR kodni so'rang.", "Havolani bosing yoki QR kodni telefon kamerasi bilan o'qing.", "Keyingi safar shu sahifani ochsangiz bas, telefon eslab qoladi."].map((t, i) => (
          <li key={t} className="flex gap-3"><b className="grid h-7 w-7 shrink-0 place-items-center rounded-full bg-primary text-sm text-primary-foreground">{i + 1}</b><span className="leading-snug">{t}</span></li>
        ))}
      </ol>
      <Button asChild variant="outline" className="h-12 w-full"><Link href="/login">Kirish sahifasiga qaytish</Link></Button>
    </Xabar>
  );
}

function Bola({ d, eskirgan, children }: { d: Malumot; eskirgan: boolean; children: React.ReactNode }) {
  const bugun = d.davomat.find((k) => k.sana === d.bugun);
  const yakshanba = haftaKuni(d.bugun) === 0;
  const holat = bugun && BUGUN[bugun.holat] ? BUGUN[bugun.holat]! : { matn: yakshanba ? "Bugun dam olish kuni" : "Bugun davomat yo'q", fon: "from-slate-700 to-slate-600" };
  const yopiq = !!d.tolov?.yopiq;
  const matn = bugun?.ketdi ? "Maktabdan ketdi" : holat.matn;
  return (
    <>
      <header className={`rounded-3xl bg-gradient-to-br ${holat.fon} p-5 text-white shadow-lg`}>
        <p className="text-sm text-white/85">{uzDayText(d.bugun)}</p>
        <h1 className="mt-1 break-words text-2xl font-extrabold leading-tight tracking-tight">{d.ism}</h1>
        <p className="text-white/85">{[d.sinf && `${d.sinf} sinf`, d.maktab].filter(Boolean).join(", ")}</p>
        <p className="mt-5 text-xl font-bold leading-snug">{matn}</p>
        {(bugun?.keldi || bugun?.ketdi) && (
          <div className="mt-2 flex flex-wrap gap-x-5 gap-y-1 text-lg tabular-nums">
            {bugun.keldi && <span className="flex items-center gap-2"><Clock3 className="h-5 w-5" /> Keldi {bugun.keldi}</span>}
            {bugun.ketdi && <span className="flex items-center gap-2"><DoorOpen className="h-5 w-5" /> Ketdi {bugun.ketdi}</span>}
          </div>
        )}
      </header>
      {eskirgan && <p role="status" className="rounded-xl bg-amber-500/15 p-3 text-sm">Internet yo'q, oxirgi olingan ma'lumot turibdi.</p>}
      {!yopiq && <Vazifalar vazifalar={d.vazifalar} bugun={d.bugun} />}
      <Davomat kunlar={d.davomat} />
      {children}
      {!yopiq && d.mezon && <Bolim nom="Ballar" izoh={`${RIM[d.mezon.chorak]} chorak`}>{d.mezon.fanlar.length ? <><UmumiyNatija ichki fanlar={d.mezon.fanlar} /><FanNatijalar fanlar={d.mezon.fanlar} /><p className="mt-2 text-sm text-muted-foreground">{QOIDA}</p></> : <Yoq>Bu chorakda hali ball qo'yilmagan.</Yoq>}</Bolim>}
      {!yopiq && (!d.mezon || d.baholar.length > 0) && <Baholar baholar={d.baholar} />}
      {!yopiq && <Jadval jadval={d.jadval} bugun={d.bugun} />}
    </>
  );
}

const Bolim = ({ nom, izoh, children }: { nom: string; izoh?: string; children: React.ReactNode }) => (
  <section className="rounded-3xl border bg-card p-4">
    <div className="mb-3 flex flex-wrap items-baseline justify-between gap-x-3"><h2 className="text-lg font-bold">{nom}</h2>{izoh && <span className="text-sm text-muted-foreground">{izoh}</span>}</div>
    {children}
  </section>
);
const Yoq = ({ children }: { children: React.ReactNode }) => <p className="py-3 text-muted-foreground">{children}</p>;
const Hammasi = ({ bos, children }: { bos: () => void; children: React.ReactNode }) => <Button variant="outline" className="mt-3 h-11 w-full" onClick={bos}>{children}</Button>;

function Vazifalar({ vazifalar, bugun }: { vazifalar: Malumot["vazifalar"]; bugun: string }) {
  const korinadi = vazifalar.filter((v) => v.muddat >= bugun || !v.bajardi);
  return (
    <Bolim nom="Uy vazifasi">
      {!korinadi.length ? <Yoq>{vazifalar.length ? "Hammasi bajarilgan." : "Hozircha vazifa berilmagan."}</Yoq> : (
        <ul className="divide-y">
          {korinadi.map((v, i) => (
            <li key={i} className="py-2.5">
              <div className="flex items-baseline justify-between gap-3"><h3 className="min-w-0 break-words font-semibold">{v.fan}</h3>
                <span className={`shrink-0 text-sm font-semibold ${v.bajardi ? HOLAT["kelgan"]!.rang : v.muddat < bugun ? HOLAT["kelmagan"]!.rang : "text-muted-foreground"}`}>{v.bajardi ? "Bajardi" : v.muddat < bugun ? "Belgilamagan" : muddatMatni(v.muddat, bugun)}</span></div>
              <p className="mt-0.5 whitespace-pre-line break-words">{v.matn}</p>
            </li>
          ))}
        </ul>
      )}
    </Bolim>
  );
}

function Davomat({ kunlar }: { kunlar: Kun[] }) {
  const [hammasi, setHammasi] = useState(false);
  const dars = kunlar.filter((k) => HOLAT[k.holat]);
  const soni = (h: string) => dars.filter((k) => k.holat === h).length;
  // Muammosiz kunlar ro'yxatni to'ldirmasin: avval faqat diqqat talab qiladiganlari
  const korinadi = hammasi ? dars : dars.filter((k) => k.holat !== "kelgan").slice(0, 5);
  return (
    <Bolim nom="Davomat" izoh="oxirgi 30 kun">
      {!dars.length ? <Yoq>Bu davrda davomat belgilanmagan.</Yoq> : (
        <>
          <dl className="grid grid-cols-4 gap-1 text-center">
            {([["kelgan", "vaqtida"], ["kech", "kech"], ["sababli", "sababli"], ["kelmagan", "kelmadi"]] as const).map(([h, n]) => (
              <div key={h} className="flex flex-col-reverse"><dt className="text-sm text-muted-foreground">{n}</dt><dd className={`text-3xl font-extrabold tabular-nums ${soni(h) ? HOLAT[h]!.rang : "text-muted-foreground"}`}>{soni(h)}</dd></div>
            ))}
          </dl>
          {korinadi.length > 0 ? (
            <ul className="mt-3 divide-y border-t">
              {korinadi.map((k) => (
                <li key={k.sana} className="flex items-center justify-between gap-3 py-2.5">
                  <span>{uzKun(k.sana)}<span className="block text-sm text-muted-foreground">{uzWeekday(k.sana)}</span></span>
                  <span className={`text-right font-semibold ${HOLAT[k.holat]!.rang}`}>{HOLAT[k.holat]!.nom}{k.keldi && <span className="block text-sm font-normal tabular-nums text-muted-foreground">{k.keldi}{k.ketdi && ` – ${k.ketdi}`}</span>}</span>
                </li>
              ))}
            </ul>
          ) : <p className="mt-3 flex items-center gap-2 border-t pt-3 text-emerald-700 dark:text-emerald-300"><CalendarCheck className="h-5 w-5" /> Dars qoldirmagan va kechikmagan</p>}
          {dars.length > korinadi.length && <Hammasi bos={() => setHammasi(true)}>Hamma kunlar ({dars.length})</Hammasi>}
          {hammasi && <Hammasi bos={() => setHammasi(false)}>Yig'ish</Hammasi>}
          <p className="mt-3 text-sm text-muted-foreground">Farzandingiz maktabdagi Face ID'dan o'tganda yoziladi. Xato bo'lsa, sinf rahbariga ayting.</p>
        </>
      )}
    </Bolim>
  );
}

function Baholar({ baholar }: { baholar: Baho[] }) {
  const [hammasi, setHammasi] = useState(false);
  const fanlar = [...new Set(baholar.map((b) => b.fan))].map((fan) => {
    const q = baholar.filter((b) => b.fan === fan);
    return { fan, soni: q.length, ortacha: q.reduce((s, b) => s + b.baho, 0) / q.length };
  }).sort((a, b) => a.ortacha - b.ortacha);
  const korinadi = hammasi ? baholar : baholar.slice(0, 5);
  return (
    <Bolim nom="Baholar" izoh="oxirgi 3 oy">
      {!baholar.length ? <Yoq>Hozircha baho qo'yilmagan.</Yoq> : (
        <>
          <ul className="divide-y">
            {korinadi.map((b, i) => (
              <li key={i} className="flex items-start gap-3 py-2.5">
                <b className={`grid h-11 w-11 shrink-0 place-items-center rounded-xl text-xl text-white ${bahoRang(b.baho)}`}>{b.baho}</b>
                <span className="min-w-0 flex-1"><span className="block break-words font-semibold leading-snug">{b.fan}</span>
                  <span className="block text-sm text-muted-foreground">{[uzKun(b.sana), b.ustoz].filter(Boolean).join(", ")}</span>
                  {b.izoh && <span className="mt-0.5 block break-words text-sm">{b.izoh}</span>}</span>
              </li>
            ))}
          </ul>
          {baholar.length > 5 && <Hammasi bos={() => setHammasi(!hammasi)}>{hammasi ? "Yig'ish" : `Hamma baholar (${baholar.length})`}</Hammasi>}
          <h3 className="mb-1 mt-5 font-semibold">Fanlar bo'yicha o'rtacha</h3>
          <ul className="divide-y">
            {fanlar.map((f) => <li key={f.fan} className="flex items-baseline justify-between gap-3 py-2"><span className="min-w-0 break-words">{f.fan}</span><span className="shrink-0 tabular-nums"><b className="text-lg">{f.ortacha.toFixed(1)}</b> <span className="text-sm text-muted-foreground">{f.soni} ta baho</span></span></li>)}
          </ul>
        </>
      )}
    </Bolim>
  );
}

function Jadval({ jadval, bugun }: { jadval: Dars[]; bugun: string }) {
  const hafta = haftaKuni(bugun);
  const [kun, setKun] = useState(hafta || 1);
  const darslar = jadval.filter((d) => d.kun === kun);
  const ertaga = haftaKuni(addDays(bugun, 1));
  return (
    <Bolim nom="Dars jadvali">
      {!jadval.length ? <Yoq>Bu sinfning jadvali hali kiritilmagan.</Yoq> : (
        <>
          <div role="group" aria-label="Hafta kuni" className="grid grid-cols-6 gap-1">
            {KUNLAR.map((n, i) => (
              <button key={n} type="button" aria-pressed={kun === i + 1} aria-label={n} onClick={() => setKun(i + 1)}
                className={`h-11 rounded-xl text-sm font-semibold ${kun === i + 1 ? "bg-primary text-primary-foreground" : "bg-muted"}`}>{n.slice(0, 2)}</button>
            ))}
          </div>
          <p className="mb-1 mt-3 font-semibold">{KUNLAR[kun - 1]}{kun === hafta ? ", bugun" : kun === ertaga ? ", ertaga" : ""}</p>
          {darslar.length ? (
            <ul className="divide-y">
              {darslar.map((x) => (
                <li key={x.dars} className="flex items-start gap-3 py-2.5"><b className="w-5 shrink-0 text-right tabular-nums text-muted-foreground">{x.dars}</b>
                  <span className="min-w-0 flex-1"><span className="block break-words font-medium leading-snug">{x.fan}</span>{x.ustoz && <span className="block text-sm text-muted-foreground">{x.ustoz}</span>}</span>
                  <span className="shrink-0 text-sm tabular-nums text-muted-foreground">{x.vaqt}</span></li>
              ))}
            </ul>
          ) : <Yoq>Bu kunda dars yo'q.</Yoq>}
        </>
      )}
    </Bolim>
  );
}
