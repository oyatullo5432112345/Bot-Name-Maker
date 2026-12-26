// Bitta modul: 5 bosqich ketma-ket ochiladi (maqsad, ovozli dars, misol, savollar, yakuniy tekshiruv). Sertifikat hamma modul tugagach beriladi
import { useEffect, useRef, useState, type ReactNode } from "react";
import { Link, useParams } from "wouter";
import { useQueryClient } from "@tanstack/react-query";
import { ArrowLeft, ArrowRight, Award, Check, CheckCircle2, Clock, Loader2, Pause, Lock, RotateCcw, ThumbsDown, ThumbsUp, XCircle } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useToast } from "@/hooks/use-toast";
import { api } from "@/lib/face";
import { uzVaqt } from "@/lib/uz-date";
import { DarsPleer } from "./dars-pleer";
import { GuruhUlash } from "./guruh-ulash";
import { BOSQICHLAR, bosqichNomi, type ModulToliq } from "./modul-turlari";
import { SavolKarta } from "./savol-karta";
import { SertifikatOyna } from "./sertifikat-oyna";
import { Takrorlash } from "./takrorlash";
import { daqiqa, useDarsVaqti } from "./dars-vaqti";
import { useAuth } from "@/lib/use-auth";
import { useYozuv } from "./yozuv";
import { useBandlik } from "@/lib/yangilanish";

interface Natija { ball: number; jami: number; otdi: boolean; qulflandi: boolean; natijalar: { id: string; savol: string; togri: boolean; izoh: string }[] }
type Tr = (s: string) => string;
type Vaqt = ReturnType<typeof useDarsVaqti>;

export default function ModulPage() {
  const { id = "" } = useParams<{ id: string }>();
  return <ModulIchi key={id} id={id} />;
}

function ModulIchi({ id }: { id: string }) {
  const { toast } = useToast();
  const { user } = useAuth();
  const qc = useQueryClient();
  const { yozuv, almashtir, tr } = useYozuv();
  const [m, setM] = useState<ModulToliq | null>(null);
  const [xato, setXato] = useState("");
  const [ochiq, setOchiq] = useState(1); // ko'rilayotgan bosqich, 1-5
  const [band, setBand] = useState(false);
  const [korildi, setKorildi] = useState(false);
  const [sertifikat, setSertifikat] = useState(false);
  const bosh = useRef<HTMLDivElement>(null);

  async function yukla() {
    const d = await api<ModulToliq>(`/kurs/modullar/${id}`);
    setM(d);
    return d;
  }
  useEffect(() => {
    yukla().then((d) => setOchiq(Math.min(5, d.bosqich + 1))).catch((e: Error) => setXato(e.message));
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  const vaqt = useDarsVaqti(id, m && !m.tugadi ? m.soniya : null, m?.kerak_soniya ?? 600, () => void yukla().catch(() => {}));

  const kor = (n: number) => { setOchiq(n); bosh.current?.scrollIntoView({ block: "start" }); };
  /** Holatni serverdan qayta oladi, keyin keyingi bosqichni ochadi */
  async function ot(n: number) {
    setBand(true);
    try {
      if (n <= 3) await api(`/kurs/modullar/${id}/bosqich`, { method: "POST", body: JSON.stringify({ bosqich: n }) });
      await yukla();
      kor(n + 1);
    } catch (e) {
      toast({ variant: "destructive", title: tr("Saqlanmadi"), description: (e as Error).message });
    }
    setBand(false);
  }

  if (xato) return <div className="mx-auto max-w-md space-y-4 rounded-2xl border bg-card p-6 text-center"><p>{xato}</p><Button asChild className="h-11"><Link href="/kurs">Kursga qaytish</Link></Button></div>;
  if (!m) return <div className="flex justify-center py-16"><Loader2 className="h-8 w-8 animate-spin text-primary" /></div>;

  const davom = (n: number, matn: string, yopiq = false) => (
    <Button className="h-12 w-full text-base" disabled={band || yopiq} onClick={() => void ot(n)}>
      {band && <Loader2 className="h-5 w-5 animate-spin" />}{tr(matn)} <ArrowRight className="h-5 w-5" />
    </Button>
  );
  const holat = (n: number) => (m.bosqich >= n ? "tugagan" : n > m.bosqich + 1 ? "yopiq" : "ochiq");

  return (
    <div ref={bosh} className="mx-auto max-w-5xl scroll-mt-24 space-y-4">
      <div className="flex items-center justify-end gap-2">
        <Button asChild variant="ghost" className="-ml-3 mr-auto h-11 px-3"><Link className="orqaga-havola" href="/kurs"><ArrowLeft className="h-5 w-5" /> {tr("Kurs")}</Link></Button>
        {!m.tugadi && <VaqtBelgi vaqt={vaqt} kerak={m.kerak_soniya} tr={tr} />}
        <Button variant="outline" className="h-11 shrink-0 px-3" onClick={almashtir}>{yozuv === "lat" ? "Кирилл" : "Lotin"}</Button>
      </div>
      <h1 className="text-2xl font-extrabold leading-tight tracking-tight">{tr(m.nom)}</h1>

      <div className="grid gap-4 lg:grid-cols-[17rem_minmax(0,1fr)] lg:items-start">
        <nav aria-label={tr("Bosqichlar")} className="lg:rounded-3xl lg:border lg:bg-card lg:p-3">
          <ol className="grid grid-cols-5 lg:grid-cols-1 lg:gap-1">
            {BOSQICHLAR.map((nom, i) => {
              const n = i + 1, h = holat(n);
              return (
                <li key={nom} className="relative">
                  {/* Bosqichlarni bog'lovchi chiziq, faqat telefonda */}
                  {i > 0 && <span aria-hidden className={`absolute right-1/2 top-[1.375rem] h-0.5 w-full lg:hidden ${m.bosqich >= i ? "bg-emerald-600" : "bg-muted"}`} />}
                  <button type="button" disabled={h === "yopiq"} onClick={() => kor(n)} aria-current={ochiq === n ? "step" : undefined}
                    className={`relative flex w-full flex-col items-center gap-1 rounded-2xl py-1 text-xs enabled:cursor-pointer lg:min-h-14 lg:flex-row lg:gap-3 lg:px-3 lg:text-left lg:text-base ${ochiq === n ? "font-bold text-foreground lg:bg-primary/10" : "font-medium text-muted-foreground lg:enabled:hover:bg-muted"}`}>
                    <span className={`relative z-10 grid h-9 w-9 shrink-0 place-items-center rounded-full text-sm font-bold ${h === "tugagan" ? "bg-emerald-600 text-white" : ochiq === n ? "bg-primary text-primary-foreground" : "bg-muted"} ${ochiq === n ? "ring-2 ring-primary ring-offset-2 ring-offset-background" : ""}`}>
                      {h === "tugagan" ? <Check className="h-5 w-5" /> : h === "yopiq" ? <Lock className="h-4 w-4" /> : n}
                    </span>
                    {tr(bosqichNomi(i, m.amal))}
                  </button>
                </li>
              );
            })}
          </ol>
        </nav>

        <div className="min-w-0 space-y-4">
      {m.qulf && ochiq !== 5 && (
        <p className="flex gap-3 rounded-2xl bg-amber-500/15 p-4 text-amber-900 dark:text-amber-200"><Lock className="mt-0.5 h-5 w-5 shrink-0" />{tr(`Yakuniy tekshiruv ${uzVaqt(m.qulf)} da ochiladi. Shu vaqtgacha darslarni qaytadan o'ting.`)}</p>
      )}

      {ochiq === 1 && (
        <Bosqich nom={tr("Bu modulda")}>
          <ul className="space-y-3">
            {m.maqsad.map((x) => <li key={x} className="flex gap-3 text-lg leading-snug"><CheckCircle2 className="mt-0.5 h-6 w-6 shrink-0 text-primary" />{tr(x)}</li>)}
          </ul>
          <p className="flex gap-3 rounded-2xl bg-muted p-4 leading-snug"><Clock className="mt-0.5 h-5 w-5 shrink-0 text-primary" />{tr(`Yakuniy tekshiruv uchun modulda kamida ${m.kerak_soniya / 60} daqiqa qatnashasiz. Vaqt sahifa ochiq turganda sanaladi, bo'lib-bo'lib o'tsangiz ham qo'shilib boradi.`)}</p>
          {davom(1, "Darsni boshlash")}
        </Bosqich>
      )}

      {ochiq === 2 && m.dars && (
        <>
          <DarsPleer video={m.dars.video} slaydlar={m.dars.slaydlar} tr={tr} kalit={`talim_dars_${user?.login ?? ""}_${m.id}`} erkin={m.bosqich >= 2}
            korildi={() => setKorildi(true)} yangradi={(ha) => { vaqt.yangraydi.current = ha; }} />
          {!korildi && m.bosqich < 2 && <p className="text-center text-sm text-muted-foreground">{tr(`${m.dars.video ? "Videoni oxirigacha ko'ring yoki hamma qismni eshiting" : "Hamma qismni eshiting"}, keyin ${m.amal ? "ulash" : "misol"} ochiladi.`)}</p>}
          {davom(2, m.amal ? "Guruhni ulashga o'tish" : "Misolga o'tish", !korildi && m.bosqich < 2)}
        </>
      )}

      {ochiq === 3 && m.amal === "guruh" && m.bosqich >= 2 && <GuruhUlash tr={tr} davom={(tayyor) => davom(3, "Savollarga o'tish", !tayyor && m.bosqich < 3)} />}

      {ochiq === 3 && m.misol && (
        <Bosqich nom={tr("Hayotdan misol")}>
          <p className="text-lg leading-relaxed">{tr(m.misol.vaziyat)}</p>
          <ol className="space-y-3">
            {m.misol.qadamlar.map((q, i) => (
              <li key={q} className="flex gap-3 leading-relaxed"><span className="grid h-8 w-8 shrink-0 place-items-center rounded-full bg-primary/15 font-bold text-primary">{i + 1}</span><span className="pt-1">{tr(q)}</span></li>
            ))}
          </ol>
          <div className="grid gap-2 sm:grid-cols-2">
            <div className="flex gap-3 rounded-2xl bg-rose-500/10 p-4"><ThumbsDown className="mt-0.5 h-5 w-5 shrink-0 text-rose-600 dark:text-rose-400" /><p>{tr(m.misol.xato)}</p></div>
            <div className="flex gap-3 rounded-2xl bg-emerald-500/10 p-4"><ThumbsUp className="mt-0.5 h-5 w-5 shrink-0 text-emerald-600 dark:text-emerald-400" /><p>{tr(m.misol.togri)}</p></div>
          </div>
          {davom(3, "Savollarga o'tish")}
        </Bosqich>
      )}

      {ochiq === 4 && m.savollar && <Savollar m={m} q={m.savollar} tr={tr} tugadi={() => void ot(4)} band={band} />}

      {ochiq === 5 && (
        <Yakun m={m} tr={tr} vaqt={vaqt} darsga={() => kor(2)} boshidan={() => { setKorildi(false); kor(1); }} yangila={yukla} sertifikatOch={() => setSertifikat(true)}
          berildi={() => { void qc.invalidateQueries({ queryKey: ["kurs-modullar"] }); }} />
      )}

        </div>
      </div>

      {sertifikat && m.sertifikat && <SertifikatOyna kod={m.sertifikat} nom="Onlayn kurs" tr={tr} yop={() => setSertifikat(false)} />}
    </div>
  );
}

/** Yuqoridagi vaqt belgisi: qancha qatnashildi va hozir sanalyaptimi */
function VaqtBelgi({ vaqt, kerak, tr }: { vaqt: Vaqt; kerak: number; tr: Tr }) {
  const Belgi = vaqt.toldi ? Check : vaqt.faol ? Clock : Pause;
  return (
    <span role="timer" title={tr(vaqt.toldi ? "Vaqt to'ldi" : vaqt.faol ? "Qatnashish vaqti" : "Vaqt to'xtab turibdi")}
      className={`relative flex h-11 shrink-0 items-center gap-1.5 overflow-hidden rounded-full px-3 text-sm font-semibold tabular-nums ${vaqt.toldi ? "bg-emerald-600 text-white" : vaqt.faol ? "bg-muted" : "bg-amber-500/20 text-amber-900 dark:text-amber-200"}`}>
      {!vaqt.toldi && <span aria-hidden className="absolute inset-y-0 left-0 bg-primary/25 transition-[width] duration-1000" style={{ width: `${(vaqt.soniya / kerak) * 100}%` }} />}
      <Belgi className="relative h-4 w-4" /><span className="relative">{vaqt.toldi ? tr(`${kerak / 60} daqiqa`) : `${daqiqa(vaqt.soniya)} / ${daqiqa(kerak)}`}</span>
    </span>
  );
}

function Bosqich({ nom, children }: { nom: string; children: ReactNode }) {
  return <section className="space-y-5 rounded-3xl border bg-card p-5"><h2 className="text-xl font-bold">{nom}</h2>{children}</section>;
}

/** 4-bosqich: avval o'qitish savollari, keyin haqiqiy vaziyat */
function Savollar({ m, q, tr, tugadi, band }: { m: ModulToliq; q: NonNullable<ModulToliq["savollar"]>; tr: Tr; tugadi: () => void; band: boolean }) {
  const hammasi = [...q.oqitish, ...q.keys.bosqichlar];
  const birinchi = hammasi.findIndex((s) => !q.togrilar.includes(s.id));
  const [i, setI] = useState(birinchi < 0 ? hammasi.length : birinchi);
  if (i >= hammasi.length) {
    return (
      <Bosqich nom={tr("Savollar tugadi")}>
        <p>{tr("Hamma savolga to'g'ri javob berdingiz.")}</p>
        <div className="grid gap-2">
          <Button className="h-12 text-base" disabled={band} onClick={tugadi}>{tr("Yakuniy tekshiruv")} <ArrowRight className="h-5 w-5" /></Button>
          <Button variant="outline" className="h-12" onClick={() => setI(0)}><RotateCcw className="h-4 w-4" /> {tr("Yana mashq qilish")}</Button>
        </div>
      </Bosqich>
    );
  }
  const realistik = i >= q.oqitish.length;
  const n = realistik ? i - q.oqitish.length + 1 : i + 1, jami = realistik ? q.keys.bosqichlar.length : q.oqitish.length;
  return (
    <section className="space-y-4 rounded-3xl border bg-card p-5">
      <div className="flex items-center justify-between gap-3">
        <span className="rounded-full bg-primary/15 px-3 py-1 text-sm font-semibold text-primary">{tr(realistik ? "Realistik vaziyat" : "O'qitish")}</span>
        <span className="text-sm tabular-nums text-muted-foreground">{n} / {jami}</span>
      </div>
      {realistik && (
        <div className="space-y-2 rounded-2xl bg-muted p-4">
          <h2 className="text-lg font-bold">{tr(q.keys.nom)}</h2>
          <p>{tr(q.keys.holat)}</p>
          {/* Jurnal yozuvi kirillga o'girilmaydi */}
          <p className={`whitespace-pre-wrap break-words rounded-xl border bg-background p-3 leading-relaxed ${/POST/.test(q.keys.dalil) ? "font-mono text-sm" : ""}`}>{/POST/.test(q.keys.dalil) ? q.keys.dalil : tr(q.keys.dalil)}</p>
        </div>
      )}
      <SavolKarta key={hammasi[i]!.id} modul={m.id} savol={hammasi[i]!} tr={tr} keyingi={() => setI(i + 1)} />
    </section>
  );
}

function Yakun({ m, tr, vaqt, darsga, boshidan, yangila, berildi, sertifikatOch }: { m: ModulToliq; tr: Tr; vaqt: Vaqt; darsga: () => void; boshidan: () => void; yangila: () => Promise<unknown>; berildi: () => void; sertifikatOch: () => void }) {
  const { toast } = useToast();
  const [javoblar, setJavoblar] = useState<Record<string, string>>({});
  const [natija, setNatija] = useState<Natija | null>(null);
  const [band, setBand] = useState(false);
  const savollar = m.yakuniy ?? [];
  const soni = Object.keys(javoblar).length;
  useBandlik(soni > 0);

  async function topshir() {
    setBand(true);
    try {
      const r = await api<Natija>(`/kurs/modullar/${m.id}/yakun`, { method: "POST", body: JSON.stringify({ javoblar }) });
      await yangila();
      setNatija(r); setJavoblar({});
      if (r.otdi) berildi();
    } catch (e) {
      toast({ variant: "destructive", title: tr("Topshirilmadi"), description: (e as Error).message });
    }
    setBand(false);
  }

  if (m.tugadi && (!natija || natija.otdi)) {
    return (
      <section className="space-y-4 rounded-3xl border bg-card p-6 text-center">
        {m.sertifikat ? <Award className="mx-auto h-16 w-16 text-amber-500" /> : <CheckCircle2 className="mx-auto h-16 w-16 text-emerald-600 dark:text-emerald-400" />}
        <h2 className="text-2xl font-bold">{tr(m.sertifikat ? "Hamma modul tugadi, sertifikat tayyor" : "Modul tugadi")}</h2>
        {natija && <p className="text-lg">{tr("Natija")}: <b>{natija.ball}/{natija.jami}</b></p>}
        {!m.sertifikat && <p>{tr(`Sertifikatgacha yana ${m.qolgan_modul} ta modul qoldi.`)}</p>}
        <div className="grid gap-2">
          {m.sertifikat && <Button className="h-12 text-base" onClick={sertifikatOch}>{tr("Sertifikatni ochish")}</Button>}
          <Button asChild variant={m.sertifikat ? "outline" : "default"} className="h-12 text-base"><Link href="/kurs">{tr(m.sertifikat ? "Kursga qaytish" : "Keyingi modulga o'tish")}</Link></Button>
        </div>
      </section>
    );
  }
  if (natija) {
    return (
      <Bosqich nom={tr(`Natija: ${natija.ball}/${natija.jami}`)}>
        {natija.qulflandi && m.qulf && <p className="flex gap-3 rounded-2xl bg-rose-500/10 p-4"><Lock className="mt-0.5 h-5 w-5 shrink-0 text-rose-600 dark:text-rose-400" />{tr(`3 marta o'ta olmadingiz. Yakuniy tekshiruv 1 kunga yopildi va ${uzVaqt(m.qulf)} da ochiladi. Ungacha modulni qaytadan o'ting.`)}</p>}
        <p>{tr(`O'tish uchun kamida ${m.otish} ta to'g'ri javob kerak. Quyidagilarni ko'rib chiqing:`)}</p>
        <ul className="space-y-2">
          {natija.natijalar.filter((x) => !x.togri).map((x) => (
            <li key={x.id} className="flex gap-3 rounded-2xl bg-amber-500/15 p-4"><XCircle className="mt-0.5 h-5 w-5 shrink-0 text-amber-600 dark:text-amber-400" /><div><p className="font-semibold">{tr(x.savol)}</p><p>{tr(x.izoh)}</p></div></li>
          ))}
        </ul>
        {natija.qulflandi && m.qulf ? (
          <Button className="h-12 w-full text-base" onClick={boshidan}>{tr("Modulni boshidan o'tish")} <ArrowRight className="h-5 w-5" /></Button>
        ) : (<>
        <p className="font-medium">{tr(`Yana ${m.qolgan_urinish} ta urinish qoldi. Keyin tekshiruv 1 kunga yopiladi.`)}</p>
        <div className="grid gap-2">
          <Button className="h-12 text-base" onClick={() => setNatija(null)}><RotateCcw className="h-5 w-5" /> {tr("Qayta topshirish")}</Button>
          <Button variant="outline" className="h-12" onClick={darsga}>{tr("Darsni qayta eshitish")}</Button>
        </div>
        </>)}
      </Bosqich>
    );
  }
  if (m.qulf) {
    return (
      <Bosqich nom={tr("Yakuniy tekshiruv yopiq")}>
        <p className="flex gap-3 text-lg"><Lock className="mt-1 h-5 w-5 shrink-0 text-amber-600 dark:text-amber-400" />{tr(`${uzVaqt(m.qulf)} da ochiladi. Ungacha darsni takrorlang.`)}</p>
        <Button className="h-12 w-full text-base" onClick={darsga}>{tr("Darsni qayta eshitish")}</Button>
      </Bosqich>
    );
  }
  if (!vaqt.toldi) {
    const qoldi = m.kerak_soniya - vaqt.soniya;
    return (
      <Bosqich nom={tr("Yakuniy tekshiruv ozdan keyin ochiladi")}>
        <div className="flex flex-wrap items-center gap-x-5 gap-y-3">
          <b className="text-5xl font-extrabold tabular-nums tracking-tight">{daqiqa(qoldi)}</b>
          <p className="min-w-52 flex-1 leading-snug text-muted-foreground">{tr(vaqt.faol ? `Modulda ${m.kerak_soniya / 60} daqiqa qatnashish kerak. Qolgan vaqtda darsni takrorlang.` : "Vaqt to'xtab turibdi. Davom etish uchun ekranga teging.")}</p>
        </div>
        <Takrorlash slaydlar={m.dars?.slaydlar ?? []} tr={tr} />
        <Button variant="outline" className="h-12 w-full text-base" onClick={darsga}>{tr("Darsni qayta eshitish")}</Button>
      </Bosqich>
    );
  }
  if (!m.yakuniy) return <div className="space-y-4 rounded-3xl border bg-card p-6 text-center"><p>{tr("Vaqt to'ldi, savollarni oching.")}</p><Button className="h-12 w-full text-base" onClick={() => void yangila().catch((e: Error) => toast({ variant: "destructive", title: tr("Ochilmadi"), description: e.message }))}>{tr("Yakuniy tekshiruvni ochish")}</Button></div>;
  return (
    <Bosqich nom={tr("Yakuniy tekshiruv")}>
      <p className="text-muted-foreground">{tr(`${savollar.length} ta savol. Kamida ${m.otish} tasi to'g'ri bo'lsa, modul tugaydi. Urinishlar: ${m.qolgan_urinish} ta.`)}</p>
      {savollar.map((s, i) => (
        <fieldset key={s.id} className="space-y-2">
          <legend className="mb-2 text-lg font-semibold leading-snug">{i + 1}. {tr(s.savol)}</legend>
          {s.variantlar.map((v) => (
            <label key={v} className="flex min-h-12 cursor-pointer items-center gap-3 rounded-2xl border-2 px-4 py-2.5 leading-snug has-[:checked]:border-primary has-[:checked]:bg-primary/10 has-[:focus-visible]:ring-2 has-[:focus-visible]:ring-ring">
              <input type="radio" name={s.id} checked={javoblar[s.id] === v} onChange={() => setJavoblar({ ...javoblar, [s.id]: v })} className="h-5 w-5 shrink-0 accent-[hsl(var(--primary))]" />
              {tr(v)}
            </label>
          ))}
        </fieldset>
      ))}
      <Button className="h-12 w-full text-base" disabled={band || soni < savollar.length} onClick={() => void topshir()}>
        {band && <Loader2 className="h-5 w-5 animate-spin" />}{tr(soni < savollar.length ? `Javob berildi: ${soni}/${savollar.length}` : "Topshirish")}
      </Button>
    </Bosqich>
  );
}
