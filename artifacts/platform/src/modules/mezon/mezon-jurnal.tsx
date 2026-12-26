// O'qituvchi jurnali: sinf va fan tanlanadi, ish (kundalik, BSB, loyiha, CHSB) qo'shiladi va ball qo'yiladi
import { useEffect, useRef, useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { ChevronRight, Loader2, Pencil, Plus } from "lucide-react";
import { Tanlov } from "@/components/forma";
import { AmalMenyu, Royxat } from "@/components/royxat";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { useToast } from "@/hooks/use-toast";
import { api } from "@/lib/face";
import { uzKun, uzToday } from "@/lib/uz-date";
import { useBandlik } from "@/lib/yangilanish";
import { Belgi, QOIDA, Shkala, TUR, qoldirganMatni, type Natija, type Tur } from "./fan-natija";
import { QOTGAN } from "./sinf-jadvali";

interface Ish { id: string; tur: Tur; max: number; sana: string; ustoz: string; tahrir: boolean }
interface Oquvchi { id: string; ism: string; ballar: Record<string, number>; natija: Natija | null }
interface Jurnal { ishlar: Ish[]; oquvchilar: Oquvchi[] }
interface Dars { sinf: string; fan: string }
interface Joy extends Dars { chorak: string }

/** "BSB 1", "BSB 2"; bitta bo'lsa raqamsiz. Kundalik baho sanasi bilan ajraladi */
function ishNomi(i: Ish, hammasi: Ish[]): string {
  if (i.tur === "fb") return "Kundalik baho";
  const shu = hammasi.filter((x) => x.tur === i.tur);
  return shu.length > 1 ? `${TUR[i.tur]} ${shu.indexOf(i) + 1}` : TUR[i.tur];
}

export function MezonJurnal({ joy }: { joy: Joy }) {
  return <Varaq key={`${joy.sinf}|${joy.fan}|${joy.chorak}`} joy={joy} />;
}

function Varaq({ joy }: { joy: Joy }) {
  const qc = useQueryClient();
  const { toast } = useToast();
  const kalit = ["mezon-jurnal", joy.sinf, joy.fan, joy.chorak];
  const { data, isLoading, error } = useQuery<Jurnal, Error>({ queryKey: kalit, queryFn: () => api(`/mezon/jurnal?${new URLSearchParams({ ...joy })}`) });
  const [forma, setForma] = useState<Ish | "yangi" | null>(null);
  const [ochiq, setOchiq] = useState("");
  const [hammasi, setHammasi] = useState(false), surish = useRef<HTMLDivElement>(null);
  // Jurnal oxirgi kunlardan ochiladi, yakuniy ustunlar (ball, baho, qoldirgan) o'ngda turadi
  useEffect(() => { const e = surish.current; const yakun = e?.querySelector<HTMLElement>("th[data-yakun]"); if (e && yakun) e.scrollLeft = yakun.offsetLeft - e.clientWidth; }, [data?.ishlar.length]);
  if (error) return <p role="alert" className="text-destructive">{error.message}</p>;
  if (!data) return <Royxat rasm="baho" yuklanmoqda={isLoading}>{null}</Royxat>;
  const { ishlar, oquvchilar } = data, yangila = () => qc.invalidateQueries({ queryKey: kalit });
  const nomi = (i: Ish) => ishNomi(i, ishlar), qoyilgan = (i: Ish) => oquvchilar.filter((o) => o.ballar[i.id] !== undefined).length;
  // Yangi ish tepada; kundalik baholar ko'p bo'ladi, oxirgi uchtasi chiqadi
  const kundalik = ishlar.filter((i) => i.tur === "fb").reverse(), korinadi = [...ishlar.filter((i) => i.tur !== "fb").reverse(), ...(hammasi ? kundalik : kundalik.slice(0, 3))];
  const ustoz = [...new Set(ishlar.map((i) => i.ustoz).filter(Boolean))].slice(0, 2).join(", ");
  const ochilgan = ishlar.find((i) => i.id === ochiq);

  async function ochir(i: Ish) {
    try { await api(`/mezon/ish/${i.id}`, { method: "DELETE" }); await yangila(); toast({ title: "Ish o'chirildi" }); }
    catch (e) { toast({ variant: "destructive", title: "O'chirilmadi", description: (e as Error).message }); }
  }
  return (
    <>
      <section className="space-y-2">
        <div className="flex items-center justify-between gap-3"><p className="min-w-0 truncate text-sm text-muted-foreground">{ustoz}</p><Button className="h-11 shrink-0" onClick={() => setForma("yangi")}><Plus className="h-5 w-5" /> Ball qo'yish</Button></div>
        {!oquvchilar.length ? <p className="text-muted-foreground">Bu sinfda o'quvchi yo'q</p> : (
          <div className="overflow-hidden rounded-2xl border bg-card">
            <div ref={surish} className="relative overflow-x-auto" tabIndex={0} role="region" aria-label="Jurnal">
              <table className="w-full border-separate border-spacing-0 text-center [&_td]:border-b [&_th]:border-b [&_tr:last-child>*]:border-b-0">
                <thead><tr className="text-xs"><th scope="col" className={`${QOTGAN} h-14 font-semibold`}>O'quvchi</th>
                  {ishlar.map((i) => <th key={i.id} scope="col" className="min-w-11 p-0"><button type="button" title={nomi(i)} className={`h-14 w-full px-1 leading-tight ${i.tur === "fb" ? "text-muted-foreground" : "bg-primary/15 font-bold"}`} onClick={() => setOchiq(i.id)}><span className="block tabular-nums">{i.sana.slice(8)}.{i.sana.slice(5, 7)}</span>{i.tur !== "fb" && <span className="block">{TUR[i.tur].split(" ")[0]}</span>}</button></th>)}
                  <th data-yakun scope="col" className="min-w-14 border-l px-1 font-semibold">Ball</th><th scope="col" className="min-w-16 px-1 font-semibold">Foiz</th><th scope="col" className="min-w-16 px-1 font-semibold">Qoldirgan</th></tr></thead>
                <tbody>{oquvchilar.map((o) => (
                  <tr key={o.id}><th scope="row" className={`${QOTGAN} break-words py-1.5 text-sm font-medium leading-snug`}>{o.ism}</th>
                    {ishlar.map((i) => <td key={i.id} className={`tabular-nums ${i.tur === "fb" ? "" : "bg-primary/10 font-semibold"}`}>{o.ballar[i.id] !== undefined && <Belgi foiz={(o.ballar[i.id]! / i.max) * 100} matn={o.ballar[i.id]} />}</td>)}
                    <td className="border-l font-bold tabular-nums">{o.natija && o.natija.mumkin > 0 && <>{o.natija.bsb === null && o.natija.chsb === null ? o.natija.fb : o.natija.jami}<span className="text-xs font-normal text-muted-foreground">/{o.natija.mumkin}</span></>}</td>
                    <td className="p-1 font-bold tabular-nums">{o.natija?.foiz != null && <Belgi foiz={o.natija.foiz} />}</td>
                    <td className="tabular-nums" title={o.natija?.qoldirgan ? qoldirganMatni(o.natija.qoldirgan) : undefined}>{o.natija?.qoldirgan && <span className={o.natija.qoldirgan.sababsiz ? "font-semibold text-rose-700 dark:text-rose-300" : ""}>{o.natija.qoldirgan.sababsiz + o.natija.qoldirgan.sababli + o.natija.qoldirgan.boshqa}</span>}</td></tr>
                ))}</tbody>
              </table>
            </div>
          </div>
        )}
        <Shkala />
        <p className="text-sm text-muted-foreground"><span>Ball qo'yish yoki tuzatish uchun sanani bosing.</span> <span>{QOIDA}</span></p>
      </section>
      {ishlar.length > 0 && <section className="space-y-3"><h2 className="text-lg font-bold">Qo'yilgan ishlar</h2>
        {korinadi.length > 0 && (
          <ul className="divide-y rounded-2xl border bg-card">
            {korinadi.map((i) => (
              <li key={i.id} className="flex items-center gap-1 pr-2">
                <button type="button" className="flex min-h-14 min-w-0 flex-1 items-center gap-3 py-2 pl-4 text-left" onClick={() => setOchiq(i.id)}>
                  <span className="min-w-0 flex-1"><span className="block font-semibold leading-snug">{nomi(i)}</span><span className="block text-sm text-muted-foreground">{uzKun(i.sana)}, <span>{`${i.max} ballik`}</span></span></span>
                  <span className={`shrink-0 text-sm tabular-nums ${qoyilgan(i) < oquvchilar.length ? "font-semibold text-amber-700 dark:text-amber-300" : "text-muted-foreground"}`} title="Ball qo'yilgan o'quvchilar">{`${qoyilgan(i)} / ${oquvchilar.length}`}</span>
                  <ChevronRight className="h-5 w-5 shrink-0 text-muted-foreground" />
                </button>
                {i.tahrir && <AmalMenyu kim={nomi(i)} amallar={[{ nom: "Tahrirlash", icon: Pencil, bajar: () => setForma(i) }]} ochirish={{ matn: "Shu ish uchun qo'yilgan ballar hisobga olinmaydi.", bajar: () => void ochir(i) }} />}
              </li>
            ))}
          </ul>
        )}
        {kundalik.length > 3 && <Button variant="outline" className="h-11 w-full" onClick={() => setHammasi(!hammasi)}>{hammasi ? "Yig'ish" : `Hamma kundalik baholar (${kundalik.length})`}</Button>}
      </section>}

      {forma && <IshOyna joy={joy} ish={forma === "yangi" ? null : forma} ishlar={ishlar} yop={() => setForma(null)} tayyor={async (id) => { await yangila(); setForma(null); if (id) setOchiq(id); }} />}
      {ochilgan && <BallOyna key={ochilgan.id} ish={ochilgan} nom={nomi(ochilgan)} oquvchilar={oquvchilar} yop={() => setOchiq("")} tayyor={async () => { await yangila(); setOchiq(""); }} />}
    </>
  );
}

function IshOyna({ joy, ish, ishlar, yop, tayyor }: { joy: Joy; ish: Ish | null; ishlar: Ish[]; yop: () => void; tayyor: (id?: string) => Promise<void> }) {
  const { toast } = useToast();
  const qolgan = 50 - ishlar.filter((i) => i !== ish && (i.tur === "bsb" || i.tur === "loyiha")).reduce((a, b) => a + b.max, 0);
  const boshMax = (t: Tur) => (t === "fb" ? 10 : t === "chsb" ? 40 : Math.min(qolgan, t === "bsb" ? 25 : 10));
  const [f, setF] = useState(ish ? { tur: ish.tur, max: String(ish.max), sana: ish.sana } : { tur: "fb" as Tur, max: "10", sana: uzToday() });
  const [band, setBand] = useState(false);
  const yigindi = f.tur === "bsb" || f.tur === "loyiha", toldi = yigindi && qolgan <= 0, chsbBor = !ish && f.tur === "chsb" && ishlar.some((i) => i.tur === "chsb");

  async function saqla() {
    setBand(true);
    try {
      const body = JSON.stringify({ sinf: joy.sinf, fan: joy.fan, chorak: Number(joy.chorak), tur: f.tur, max: Number(f.max), sana: f.sana });
      const r = await api<{ id?: string }>(ish ? `/mezon/ish/${ish.id}` : "/mezon/ish", { method: ish ? "PUT" : "POST", body });
      await tayyor(r.id);
    } catch (e) { toast({ variant: "destructive", title: "Saqlanmadi", description: (e as Error).message }); setBand(false); }
  }
  return (
    <Dialog open onOpenChange={(o) => { if (!o) yop(); }}>
      <DialogContent className="max-h-[92dvh] max-w-md overflow-y-auto">
        <DialogHeader><DialogTitle>{ish ? ishNomi(ish, ishlar) : "Nima uchun ball qo'yasiz?"}</DialogTitle><DialogDescription>{`${joy.sinf}, ${joy.fan}`}</DialogDescription></DialogHeader>
        <form className="space-y-5" onSubmit={(e) => { e.preventDefault(); void saqla(); }}>
          {!ish && <div className="[&>div]:grid [&>div]:grid-cols-2"><Tanlov nom="Ish turi" qiymat={f.tur} tanla={(tur) => setF({ ...f, tur, max: String(Math.max(0, boshMax(tur))) })} variantlar={(["fb", "bsb", "loyiha", "chsb"] as const).map((t) => [t, t === "fb" ? "Kundalik baho" : TUR[t]] as const)} /></div>}
          {yigindi && !toldi && <div className="space-y-1.5"><Label htmlFor="mz-max">Eng yuqori ball</Label><Input id="mz-max" type="number" inputMode="numeric" min={1} max={qolgan} className="h-11" value={f.max} onChange={(e) => setF({ ...f, max: e.target.value })} /><p className="text-sm text-muted-foreground">{`BSB va loyiha ishlariga jami 50 ball beriladi, ${qolgan} ball qoldi.`}</p></div>}
          {toldi && <p role="alert" className="rounded-xl bg-amber-500/15 p-3 text-sm">Bu chorakda BSB va loyiha ishlarining 50 balli taqsimlab bo'lingan.</p>}
          {chsbBor && <p role="alert" className="rounded-xl bg-amber-500/15 p-3 text-sm">Bu chorakda CHSB bor. Ro'yxatdan o'shani oching.</p>}
          {!yigindi && !chsbBor && <p className="text-sm text-muted-foreground">{f.tur === "fb" ? "Har o'quvchiga 1 dan 10 gacha: darsdagi ish 6 ballgacha, uy vazifasi 4 ballgacha." : "Chorak oxirida bir marta o'tkaziladi, 40 ballik."}</p>}
          <div className="space-y-1.5"><Label htmlFor="mz-sana">Sana</Label><Input id="mz-sana" type="date" className="h-11" max={uzToday()} value={f.sana} onChange={(e) => setF({ ...f, sana: e.target.value })} /></div>
          <Button type="submit" className="h-12 w-full text-base" disabled={band || toldi || chsbBor || !f.sana || !Number(f.max)}>{band && <Loader2 className="h-5 w-5 animate-spin" />} {ish ? "Saqlash" : "Davom etish"}</Button>
        </form>
      </DialogContent>
    </Dialog>
  );
}

function BallOyna({ ish, nom, oquvchilar, yop, tayyor }: { ish: Ish; nom: string; oquvchilar: Oquvchi[]; yop: () => void; tayyor: () => Promise<void> }) {
  const { toast } = useToast();
  const bosh = Object.fromEntries(oquvchilar.map((o) => [o.id, String(o.ballar[ish.id] ?? "")]));
  const [q, setQ] = useState(bosh);
  const [band, setBand] = useState(false);
  const eng = ish.tur === "fb" ? 1 : 0, yomon = (v: string) => v !== "" && (Number(v) > ish.max || Number(v) < eng);
  const ozgargan = oquvchilar.filter((o) => q[o.id] !== bosh[o.id]), xato = oquvchilar.some((o) => yomon(q[o.id]!));
  useBandlik(ozgargan.length > 0);

  async function saqla() {
    setBand(true);
    try {
      await api(`/mezon/ish/${ish.id}/ballar`, { method: "PUT", body: JSON.stringify({ ballar: Object.fromEntries(ozgargan.map((o) => [o.id, q[o.id] === "" ? null : Number(q[o.id])])) }) });
      toast({ title: "Ballar saqlandi" });
      await tayyor();
    } catch (e) { toast({ variant: "destructive", title: "Saqlanmadi", description: (e as Error).message }); setBand(false); }
  }
  return (
    <Dialog open onOpenChange={(o) => { if (!o && (!ozgargan.length || window.confirm("Ballar saqlanmagan. Yopilsinmi?"))) yop(); }}>
      <DialogContent className="flex max-h-[92dvh] max-w-md flex-col gap-3 overflow-hidden">
        <DialogHeader><DialogTitle>{nom}</DialogTitle><DialogDescription>{`${uzKun(ish.sana)}. ${eng} dan ${ish.max} gacha, kelmagan o'quvchini bo'sh qoldiring.`}</DialogDescription></DialogHeader>
        <form className="flex min-h-0 flex-col gap-3" onSubmit={(e) => { e.preventDefault(); void saqla(); }}>
          <ul className="-mx-2 min-h-0 flex-1 divide-y overflow-y-auto px-2">
            {oquvchilar.map((o, n) => (
              <li key={o.id} className="flex items-center gap-3 py-2">
                <label htmlFor={`b-${o.id}`} className="min-w-0 flex-1 break-words leading-snug"><span className="tabular-nums text-muted-foreground">{n + 1}.</span> <span>{o.ism}</span></label>
                <Input id={`b-${o.id}`} inputMode="numeric" autoComplete="off" disabled={!ish.tahrir} aria-invalid={yomon(q[o.id]!)} value={q[o.id]}
                  className={`h-11 w-16 shrink-0 text-center text-lg font-semibold tabular-nums ${yomon(q[o.id]!) ? "border-destructive text-destructive focus-visible:ring-destructive" : ""}`}
                  onChange={(e) => setQ({ ...q, [o.id]: e.target.value.replace(/\D/g, "").slice(0, 2) })}
                  onKeyDown={(e) => { if (e.key !== "Enter") return; e.preventDefault(); (e.currentTarget.closest("li")?.nextElementSibling?.querySelector("input") as HTMLInputElement | null)?.focus(); }} />
              </li>
            ))}
          </ul>
          {xato && <p role="alert" className="text-sm text-destructive">{`Ball ${eng} dan ${ish.max} gacha bo'ladi`}</p>}
          {ish.tahrir && <Button type="submit" className="h-12 w-full text-base" disabled={band || xato || !ozgargan.length}>{band && <Loader2 className="h-5 w-5 animate-spin" />} Saqlash</Button>}
        </form>
      </DialogContent>
    </Dialog>
  );
}
