// O'qituvchi: uy vazifasi berish, tahrirlash va kim bajarganini ko'rish
import { useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { Check, Loader2, Pencil, Plus } from "lucide-react";
import { Tanlov } from "@/components/forma";
import { AmalMenyu, Royxat } from "@/components/royxat";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { useToast } from "@/hooks/use-toast";
import { api } from "@/lib/face";
import { useAuth } from "@/lib/use-auth";
import { useBandlik } from "@/lib/yangilanish";
import { addDays, uzToday } from "@/lib/uz-date";
import { COMMON_SUBJECTS } from "@/modules/staff/staff-common";
import { ClassPick } from "@/modules/students/class-pick";
import { muddatMatni, type UstozVazifa } from "./shared";

const KEY = ["uy-vazifa"];
interface Dars { sinf: string; fan: string; keyingi: string | null }
interface Forma { id?: string; class_name: string; fan: string; matn: string; muddat: string }

export function UstozVazifalar({ rahbariyat }: { rahbariyat: boolean }) {
  const qc = useQueryClient();
  const { toast } = useToast();
  const { user } = useAuth();
  const [forma, setForma] = useState<Forma | null>(null);
  const [korish, setKorish] = useState<UstozVazifa | null>(null);
  const { data, isLoading, error } = useQuery<{ vazifalar: UstozVazifa[] }, Error>({ queryKey: KEY, queryFn: () => api("/uy-vazifa") });
  const vazifalar = data?.vazifalar ?? [];
  const bugun = uzToday();
  const joriy = vazifalar.filter((v) => v.muddat >= bugun).reverse(), otgan = vazifalar.filter((v) => v.muddat < bugun);

  async function ochir(v: UstozVazifa) {
    try { await api(`/uy-vazifa/${v.id}`, { method: "DELETE" }); await qc.invalidateQueries({ queryKey: KEY }); toast({ title: "Vazifa o'chirildi" }); }
    catch (e) { toast({ variant: "destructive", title: "O'chirilmadi", description: (e as Error).message }); }
  }
  const royxat = (list: UstozVazifa[]) => (
    <ul className="grid items-start gap-2.5 md:grid-cols-2 2xl:grid-cols-3">
      {list.map((v) => (
        <li key={v.id} className="rounded-2xl border bg-card p-3 pl-4">
          <div className="flex items-start gap-2">
            <div className="min-w-0 flex-1">
              <h3 className="break-words font-semibold leading-snug">{v.class_name}, {v.fan}</h3>
              <p className="text-sm text-muted-foreground">Muddat: {muddatMatni(v.muddat, bugun)}{rahbariyat && v.ustoz && v.ustoz !== user?.full_name && `. ${v.ustoz}`}</p>
            </div>
            <AmalMenyu kim={`${v.class_name}, ${v.fan}`} amallar={v.muddat >= bugun ? [{ nom: "Tahrirlash", icon: Pencil, bajar: () => setForma({ id: v.id, class_name: v.class_name, fan: v.fan, matn: v.matn, muddat: v.muddat }) }] : []}
              ochirish={{ matn: "Vazifa o'quvchilar va ota-onalarda ham ko'rinmay qoladi.", bajar: () => void ochir(v) }} />
          </div>
          <p className="mt-1 whitespace-pre-line break-words leading-relaxed">{v.matn}</p>
          <Button variant="secondary" className="mt-3 h-11 w-full justify-between" onClick={() => setKorish(v)}><span>Bajardim degan</span><b className="tabular-nums">{v.bajardi} / {v.jami}</b></Button>
        </li>
      ))}
    </ul>
  );

  return (
    <div className="space-y-6">
      <Button className="h-12 w-full text-base min-[600px]:w-auto min-[600px]:px-8" onClick={() => setForma({ class_name: "", fan: "", matn: "", muddat: "" })}><Plus className="h-5 w-5" /> Vazifa berish</Button>
      {error && <p role="alert" className="text-destructive">{error.message}</p>}
      {(isLoading || (!error && !vazifalar.length)) && <Royxat rasm="baho" yuklanmoqda={isLoading} bosh="Hali vazifa berilmagan">{null}</Royxat>}
      {joriy.length > 0 && royxat(joriy)}
      {otgan.length > 0 && <section className="space-y-3"><h2 className="text-lg font-bold">Muddati o'tganlar</h2>{royxat(otgan)}</section>}
      {forma && <VazifaOyna boshlangich={forma} yop={() => setForma(null)} />}
      {korish && <Bajarganlar v={korish} yop={() => setKorish(null)} />}
    </div>
  );
}

function VazifaOyna({ boshlangich, yop }: { boshlangich: Forma; yop: () => void }) {
  const qc = useQueryClient();
  const { toast } = useToast();
  const [f, setF] = useState(boshlangich);
  const [band, setBand] = useState(false);
  const [boshqa, setBoshqa] = useState(false);
  useBandlik(f.matn !== boshlangich.matn);
  const yangi = !f.id;
  const { data, isLoading } = useQuery<{ darslar: Dars[] }>({ queryKey: ["uy-vazifa-tanlov"], queryFn: () => api("/uy-vazifa/tanlov"), enabled: yangi });
  const darslar = data?.darslar ?? [];
  const qolda = boshqa || (!isLoading && !darslar.length);
  const keyingi = darslar.find((d) => d.sinf === f.class_name && d.fan === f.fan)?.keyingi;
  const bugun = uzToday(), ertaga = addDays(bugun, 1);
  const muddatlar = [...new Set([keyingi, ertaga, addDays(bugun, 2)].filter((d): d is string => !!d))].slice(0, 3).map((d) => [d, d === keyingi ? `Keyingi dars, ${muddatMatni(d, bugun)}` : muddatMatni(d, bugun)] as const);

  async function saqla() {
    setBand(true);
    try {
      await api(yangi ? "/uy-vazifa" : `/uy-vazifa/${f.id}`, { method: yangi ? "POST" : "PUT", body: JSON.stringify(f) });
      await qc.invalidateQueries({ queryKey: KEY });
      toast({ title: yangi ? `${f.class_name} sinfga vazifa berildi` : "Saqlandi" });
      yop();
    } catch (e) { toast({ variant: "destructive", title: "Saqlanmadi", description: (e as Error).message }); setBand(false); }
  }
  return (
    <Dialog open onOpenChange={(o) => { if (!o) yop(); }}>
      <DialogContent className="max-h-[92dvh] max-w-md overflow-y-auto">
        <DialogHeader><DialogTitle>{yangi ? "Vazifa berish" : `${f.class_name}, ${f.fan}`}</DialogTitle><DialogDescription>O'quvchilar va ota-onalar darrov ko'radi.</DialogDescription></DialogHeader>
        <form className="space-y-5" onSubmit={(e) => { e.preventDefault(); void saqla(); }}>
          {yangi && (isLoading ? <Loader2 className="mx-auto h-6 w-6 animate-spin" /> : (
            <div className="space-y-3">
              {darslar.length > 0 && <Tanlov nom="Qaysi darsingiz" qiymat={boshqa ? "boshqa" : f.class_name && `${f.class_name}|${f.fan}`}
                tanla={(q) => {
                  setBoshqa(q === "boshqa");
                  const d = darslar.find((x) => `${x.sinf}|${x.fan}` === q);
                  setF({ ...f, class_name: d?.sinf ?? "", fan: d?.fan ?? "", muddat: d ? d.keyingi ?? f.muddat : "" });
                }} variantlar={[...darslar.map((d) => [`${d.sinf}|${d.fan}`, `${d.sinf}, ${d.fan}`] as const), ["boshqa", "Boshqa sinf"] as const]} />}
              {qolda && (
                <div className="grid grid-cols-2 gap-3">
                  <div className="space-y-1.5"><Label htmlFor="uv-sinf">Sinf</Label><ClassPick id="uv-sinf" value={f.class_name} onChange={(class_name) => setF({ ...f, class_name })} /></div>
                  <div className="space-y-1.5"><Label htmlFor="uv-fan">Fan</Label>
                    <Select value={f.fan} onValueChange={(fan) => setF({ ...f, fan })}><SelectTrigger id="uv-fan" className="h-11"><SelectValue placeholder="Tanlang" /></SelectTrigger><SelectContent>{COMMON_SUBJECTS.map((s) => <SelectItem key={s} value={s}>{s}</SelectItem>)}</SelectContent></Select></div>
                </div>
              )}
            </div>
          ))}
          <div className="space-y-1.5"><Label htmlFor="uv-matn">Vazifa</Label><Textarea id="uv-matn" rows={4} maxLength={2000} className="text-base" placeholder="Masalan: 45-bet, 3 va 4-mashqlar" value={f.matn} onChange={(e) => setF({ ...f, matn: e.target.value })} /></div>
          <div className="space-y-2"><Label htmlFor="uv-muddat">Qachongacha</Label>
            <Tanlov nom="Qachongacha" qiymat={f.muddat} tanla={(muddat) => setF({ ...f, muddat })} variantlar={muddatlar} />
            <Input id="uv-muddat" type="date" className="h-11" min={bugun} max={addDays(bugun, 120)} value={f.muddat} onChange={(e) => setF({ ...f, muddat: e.target.value })} /></div>
          <Button type="submit" className="h-12 w-full text-base" disabled={band || !f.class_name || !f.fan || f.matn.trim().length < 3 || !f.muddat}>{band && <Loader2 className="h-5 w-5 animate-spin" />}{yangi ? "Berish" : "Saqlash"}</Button>
        </form>
      </DialogContent>
    </Dialog>
  );
}

function Bajarganlar({ v, yop }: { v: UstozVazifa; yop: () => void }) {
  const { data, isLoading, error } = useQuery<{ oquvchilar: { ism: string; bajardi: boolean }[] }, Error>({ queryKey: ["uy-vazifa-bajargan", v.id], queryFn: () => api(`/uy-vazifa/${v.id}/bajarganlar`), staleTime: 0 });
  return (
    <Dialog open onOpenChange={(o) => { if (!o) yop(); }}>
      <DialogContent className="max-h-[92dvh] max-w-md overflow-y-auto">
        <DialogHeader><DialogTitle>{v.class_name}, {v.fan}</DialogTitle><DialogDescription>Belgini o'quvchining o'zi qo'yadi, daftarini baribir tekshiring.</DialogDescription></DialogHeader>
        {isLoading && <Loader2 className="mx-auto h-6 w-6 animate-spin" />}
        {error && <p role="alert" className="text-destructive">{error.message}</p>}
        <ul className="divide-y">
          {data?.oquvchilar.map((o, i) => <li key={i} className="flex items-center justify-between gap-3 py-2.5"><span className="min-w-0 break-words">{o.ism}</span>{o.bajardi ? <span className="flex shrink-0 items-center gap-1 font-semibold text-emerald-700 dark:text-emerald-300"><Check className="h-4 w-4" /> Bajardi</span> : <span className="shrink-0 text-muted-foreground">Belgilamagan</span>}</li>)}
        </ul>
      </DialogContent>
    </Dialog>
  );
}
