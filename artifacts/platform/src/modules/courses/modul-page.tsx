// Bitta modul: 5 bosqich ketma-ket ochiladi (maqsad, ovozli dars, misol, savollar, yakuniy tekshiruv va sertifikat)
import { useEffect, useRef, useState, type ReactNode } from "react";
import { Link, useParams } from "wouter";
import { useQueryClient } from "@tanstack/react-query";
import { ArrowLeft, ArrowRight, Award, Check, CheckCircle2, Loader2, Lock, RotateCcw, ThumbsDown, ThumbsUp, XCircle } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useToast } from "@/hooks/use-toast";
import { api } from "@/lib/face";
import { uzVaqt } from "@/lib/uz-date";
import { DarsPleer } from "./dars-pleer";
import { BOSQICHLAR, type ModulToliq } from "./modul-turlari";
import { SavolKarta } from "./savol-karta";
import { SertifikatOyna } from "./sertifikat-oyna";
import { useYozuv } from "./yozuv";
import { useBandlik } from "@/lib/yangilanish";

interface Natija { ball: number; jami: number; otdi: boolean; qulflandi: boolean; sertifikat: string | null; natijalar: { id: string; savol: string; togri: boolean; izoh: string }[] }
type Tr = (s: string) => string;

export default function ModulPage() {
  const { id = "" } = useParams<{ id: string }>();
  return <ModulIchi key={id} id={id} />;
}

function ModulIchi({ id }: { id: string }) {
  const { toast } = useToast();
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

  return (
    <div className="mx-auto max-w-2xl space-y-4">
      <div ref={bosh} className="flex scroll-mt-24 items-center justify-between gap-2">
        <Button asChild variant="ghost" className="-ml-2 h-11"><Link href="/kurs"><ArrowLeft className="h-5 w-5" /> {tr("Onlayn kurs")}</Link></Button>
        <Button variant="outline" className="h-11" onClick={almashtir}>{yozuv === "lat" ? "Кирилл" : "Lotin"}</Button>
      </div>
      <h1 className="text-2xl font-extrabold leading-tight tracking-tight">{tr(m.nom)}</h1>

      <ol className="grid grid-cols-5 gap-1.5">
        {BOSQICHLAR.map((nom, i) => {
          const n = i + 1, tugagan = m.bosqich >= n, yopiq = n > m.bosqich + 1;
          return (
            <li key={nom}>
              <button type="button" disabled={yopiq} onClick={() => kor(n)} aria-current={ochiq === n ? "step" : undefined}
                className={`flex min-h-16 w-full flex-col items-center justify-center gap-1 rounded-2xl border-2 px-0.5 py-1.5 text-xs font-medium ${
                  ochiq === n ? "border-primary bg-primary/10 text-foreground" : "border-transparent bg-muted text-muted-foreground"} ${yopiq ? "opacity-55" : "cursor-pointer"}`}>
                <span className={`grid h-7 w-7 place-items-center rounded-full text-sm font-bold ${tugagan ? "bg-emerald-600 text-white" : ochiq === n ? "bg-primary text-primary-foreground" : "bg-background"}`}>
                  {tugagan ? <Check className="h-4 w-4" /> : yopiq ? <Lock className="h-3.5 w-3.5" /> : n}
                </span>
                {tr(nom)}
              </button>
            </li>
          );
        })}
      </ol>

      {m.qulf && ochiq !== 5 && (
        <p className="flex gap-3 rounded-2xl bg-amber-500/15 p-4 text-amber-900 dark:text-amber-200"><Lock className="mt-0.5 h-5 w-5 shrink-0" />{tr(`Yakuniy tekshiruv ${uzVaqt(m.qulf)} da ochiladi. Shu vaqtgacha darslarni qaytadan o'ting.`)}</p>
      )}

      {ochiq === 1 && (
        <Bosqich nom={tr("Bu modulda")}>
          <ul className="space-y-3">
            {m.maqsad.map((x) => <li key={x} className="flex gap-3 text-lg leading-snug"><CheckCircle2 className="mt-0.5 h-6 w-6 shrink-0 text-primary" />{tr(x)}</li>)}
          </ul>
          <p className="text-muted-foreground">{tr(`Taxminan ${m.daqiqa} daqiqa. Bosqichlar birin-ketin ochiladi, oxirida sertifikat beriladi.`)}</p>
          {davom(1, "Darsni boshlash")}
        </Bosqich>
      )}

      {ochiq === 2 && m.dars && (
        <>
          <DarsPleer video={m.dars.video} slaydlar={m.dars.slaydlar} tr={tr} korildi={() => setKorildi(true)} />
          {!korildi && m.bosqich < 2 && <p className="text-center text-sm text-muted-foreground">{tr("Oxirgi qismgacha eshiting, keyin misol ochiladi.")}</p>}
          {davom(2, "Misolga o'tish", !korildi && m.bosqich < 2)}
        </>
      )}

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
        <Yakun m={m} tr={tr} darsga={() => kor(2)} boshidan={() => { setKorildi(false); kor(1); }} yangila={yukla} sertifikatOch={() => setSertifikat(true)}
          berildi={() => { void qc.invalidateQueries({ queryKey: ["kurs-modullar"] }); setSertifikat(true); }} />
      )}

      {sertifikat && m.sertifikat && <SertifikatOyna kod={m.sertifikat} nom={m.nom} tr={tr} yop={() => setSertifikat(false)} />}
    </div>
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

function Yakun({ m, tr, darsga, boshidan, yangila, berildi, sertifikatOch }: { m: ModulToliq; tr: Tr; darsga: () => void; boshidan: () => void; yangila: () => Promise<unknown>; berildi: () => void; sertifikatOch: () => void }) {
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

  if (m.sertifikat && (!natija || natija.otdi)) {
    return (
      <section className="space-y-4 rounded-3xl border bg-card p-6 text-center">
        <Award className="mx-auto h-16 w-16 text-amber-500" />
        <h2 className="text-2xl font-bold">{tr("Modul tugadi")}</h2>
        {natija && <p className="text-lg">{tr("Natija")}: <b>{natija.ball}/{natija.jami}</b></p>}
        <div className="grid gap-2">
          <Button className="h-12 text-base" onClick={sertifikatOch}>{tr("Sertifikatni ochish")}</Button>
          <Button asChild variant="outline" className="h-12"><Link href="/kurs">{tr("Boshqa modullar")}</Link></Button>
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
  return (
    <Bosqich nom={tr("Yakuniy tekshiruv")}>
      <p className="text-muted-foreground">{tr(`${savollar.length} ta savol. Kamida ${m.otish} tasi to'g'ri bo'lsa, sertifikat olasiz. Urinishlar: ${m.qolgan_urinish} ta.`)}</p>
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
