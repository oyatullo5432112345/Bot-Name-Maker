// Shaxsiy varaqa: o'quvchi va xodimning o'z ma'lumoti, hujjatlari va (o'quvchida) ID kartasi.
// ?o=<o'quvchi> yoki ?x=<xodim> bo'lsa boshqaniki: sinf rahbari o'z sinfini, rahbariyat o'z maktabini ochadi.
import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { ChevronLeft, IdCard, Loader2, Pencil } from "lucide-react";
import { Link, useSearch } from "wouter";
import { Fold } from "@/components/fold";
import { ProfilRasmi } from "@/components/profil-rasmi";
import { Harflar } from "@/components/royxat";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { toast } from "@/hooks/use-toast";
import { api } from "@/lib/face";
import { useRasmlar } from "@/lib/rasmlar";
import { Yashirin, YashirinId } from "@/modules/students/yashirin-id";
import { OilaBolimi } from "@/modules/oila/oila-bolimi";
import { Hujjatlar } from "./hujjatlar";
import { IdKarta } from "./id-karta";
import { LAVOZIM } from "./lavozim";

export interface Varaqa {
  egasi: "oquvchi" | "xodim"; id: string; ozi: boolean; login?: string; full_name: string; class_name: string; role: string; telefonlar: { nom: string; raqam: string }[];
  birthday: string | null; jins: string; ish_boshladi: string | null; toifa: string; telegram_id: number | null;
  maktab: string; tuman: string; hujjat_soni: number; usul: "yuz" | "parol" | "yoq"; yuz_qoshadi: boolean; turlar: string[];
  arxiv?: { holat: string; sana: string; oquv_yili: number; izoh: string };
}

const TOIFALAR = ["Mutaxassis", "Ikkinchi toifa", "Birinchi toifa", "Oliy toifa"];
const kun = (s: string | null) => (s ? s.slice(0, 10).split("-").reverse().join(".") : "");

/** Ish boshlagandan beri (ketgan bo'lsa o'sha kungacha) necha yil */
function staj(s: string, gacha?: string): string {
  const oy = Math.max(0, Math.floor(((gacha ? Date.parse(gacha) : Date.now()) - Date.parse(s)) / 2_629_746_000));
  return oy < 1 ? "yangi" : oy < 12 ? `${oy} oy` : `${Math.floor(oy / 12)} yil`;
}

function IshOynasi({ v, sorov, yop }: { v: Varaqa; sorov: string; yop: () => void }) {
  const qc = useQueryClient();
  const [sana, setSana] = useState(v.ish_boshladi?.slice(0, 10) ?? "");
  const [toifa, setToifa] = useState(v.toifa || "yoq");
  const saqla = useMutation({
    mutationFn: () => api(`/varaqa/ish${sorov}`, { method: "PUT", body: JSON.stringify({ ish_boshladi: sana, toifa: toifa === "yoq" ? "" : toifa }) }),
    onSuccess: async () => { await qc.invalidateQueries({ queryKey: ["varaqa"] }); toast({ title: "Saqlandi" }); yop(); },
    onError: (e: Error) => toast({ variant: "destructive", title: "Saqlanmadi", description: e.message }),
  });
  return (
    <Dialog open onOpenChange={(o) => !o && yop()}>
      <DialogContent className="max-w-sm p-5">
        <DialogHeader className="pr-6 text-left"><DialogTitle>Ish ma'lumoti</DialogTitle><DialogDescription>Shu maktabda ish boshlagan sana va toifa.</DialogDescription></DialogHeader>
        <form className="space-y-4" onSubmit={(e) => { e.preventDefault(); saqla.mutate(); }}>
          <div className="space-y-1.5"><Label htmlFor="ish">Ish boshlagan sana</Label><Input id="ish" type="date" min="1950-01-01" max={new Date().toLocaleDateString("en-CA")} value={sana} onChange={(e) => setSana(e.target.value)} className="h-11" /></div>
          <div className="space-y-1.5"><Label>Toifa</Label>
            <Select value={toifa} onValueChange={setToifa}>
              <SelectTrigger className="h-11" aria-label="Toifa"><SelectValue /></SelectTrigger>
              <SelectContent><SelectItem value="yoq">Toifasi yo'q</SelectItem>{TOIFALAR.map((t) => <SelectItem key={t} value={t}>{t}</SelectItem>)}</SelectContent>
            </Select>
          </div>
          <Button className="h-11 w-full" disabled={saqla.isPending}>{saqla.isPending && <Loader2 className="h-4 w-4 animate-spin" />}Saqlash</Button>
        </form>
      </DialogContent>
    </Dialog>
  );
}

export default function VaraqaSahifa() {
  const p = new URLSearchParams(useSearch());
  const o = p.get("o"), x = p.get("x"), a = p.get("a");
  const sorov = o ? `?o=${encodeURIComponent(o)}` : x ? `?x=${encodeURIComponent(x)}` : a ? `?a=${encodeURIComponent(a)}` : "";
  const rasmlar = useRasmlar();
  const [ish, setIsh] = useState(false);
  const { data: v, isPending, error } = useQuery<Varaqa>({ queryKey: ["varaqa", sorov], queryFn: () => api(`/varaqa${sorov}`), retry: false });

  const orqaga = (o || x || a) && <Link href={o ? "/students" : x ? "/staff" : "/arxiv"} className="orqaga-havola -ml-1 inline-flex min-h-11 items-center gap-1 pr-3 text-sm font-medium text-primary"><ChevronLeft className="h-5 w-5" /> {o ? "O'quvchilar" : x ? "Xodimlar" : "Arxiv"}</Link>;
  if (isPending) return <div className="flex justify-center py-16"><Loader2 className="h-7 w-7 animate-spin text-primary" /></div>;
  if (error || !v) return <div className="mx-auto max-w-2xl">{orqaga}<p className="rounded-2xl border bg-card p-6 text-center text-muted-foreground">{(error as Error | null)?.message ?? "Varaqa topilmadi"}</p></div>;

  const oquvchi = v.egasi === "oquvchi";
  const rasm = v.ozi ? rasmlar.men : oquvchi ? rasmlar.oquvchi(v.login ?? "") : rasmlar.xodim(v.id);
  const qatorlar: [string, React.ReactNode][] = [
    ["Maktab", v.maktab],
    oquvchi ? ["Sinf", v.class_name] : ["Lavozim", LAVOZIM[v.role] ?? v.role],
    ["Tug'ilgan sana", kun(v.birthday)],
    ...(oquvchi ? [["Jinsi", v.jins]] as [string, React.ReactNode][]
      : [["Ish boshlagan", v.ish_boshladi && `${kun(v.ish_boshladi)} (${staj(v.ish_boshladi, v.arxiv?.sana)})`], ["Toifa", v.toifa]] as [string, React.ReactNode][]),
    ...(v.telefonlar.length ? v.telefonlar.map((t) => [t.nom, <a key={t.raqam} href={`tel:${t.raqam}`} className="tabular-nums text-primary">{t.raqam}</a>] as [string, React.ReactNode]) : [["Telefon", ""] as [string, React.ReactNode]]),
    ...(v.arxiv ? [v.arxiv.holat === "bitirgan" ? ["Bitirgan", `${v.arxiv.oquv_yili}–${v.arxiv.oquv_yili + 1} o'quv yili`] : ["Ketgan sana", kun(v.arxiv.sana)], ["Izoh", v.arxiv.izoh]] as [string, React.ReactNode][] : []),
  ];

  return (
  <div className="space-y-4 pb-8">
      {orqaga}
      <header className="flex items-center gap-4 rounded-3xl bg-[linear-gradient(120deg,#0f2a66,#2b5fc0)] p-5 text-white shadow-lg shadow-blue-950/20">
        {v.ozi ? <ProfilRasmi className="h-16 w-16 rounded-full border-[3px] border-white/80 bg-[#2b77e0] text-2xl text-white" /> : <Harflar ism={v.full_name} rasm={rasm} />}
        <div className="min-w-0">
          <p className="text-sm text-blue-100">{v.ozi ? "Shaxsiy varaqam" : "Shaxsiy varaqa"}{v.arxiv && ", arxivda"}</p>
          <h1 className="break-words text-xl font-extrabold leading-tight sm:text-2xl">{v.full_name}</h1>
        </div>
      </header>

      <div className="grid items-start gap-4 lg:grid-cols-2">
      <section className="rounded-2xl border bg-card px-4 py-2">
        <dl className="divide-y text-sm">
          {qatorlar.map(([nom, q], i) => (
            <div key={i} className="flex min-h-11 items-center justify-between gap-4 py-2"><dt className="shrink-0 text-muted-foreground">{nom}</dt><dd className={`min-w-0 break-words text-right ${q ? "font-medium" : "text-muted-foreground"}`}>{q || "Kiritilmagan"}</dd></div>
          ))}
          {(v.ozi || oquvchi) && !v.arxiv && (
            <div className="flex min-h-11 items-center justify-between gap-4 py-2"><dt className="text-muted-foreground">Kirish ID</dt>
              <dd>{v.ozi ? <Yashirin ism={v.full_name} ol={async () => (await api<{ login_id?: string }>("/auth/my-id")).login_id ?? ""} /> : <YashirinId login={v.login ?? ""} sinf={v.class_name} ism={v.full_name} />}</dd></div>
          )}
        </dl>
        {!oquvchi && !v.arxiv && <Button variant="outline" className="my-2 h-11 w-full" onClick={() => setIsh(true)}><Pencil className="h-4 w-4" /> Ish boshlagan sana va toifa</Button>}
      </section>

      <div className="min-w-0 space-y-4">
      <Hujjatlar key={sorov} v={v} sorov={sorov} />
      <OilaBolimi sorov={sorov} />

      {oquvchi && !v.arxiv && (
        <Fold icon={<IdCard className="h-5 w-5" />} title="ID karta" hint="Chop etish uchun">
          <IdKarta full_name={v.full_name} class_name={v.class_name} id={String(v.telegram_id ?? "")} maktab={v.maktab} tuman={v.tuman || "Toshloq"} rasm={rasm} />
        </Fold>
      )}
      </div>
      </div>
      {ish && <IshOynasi v={v} sorov={sorov} yop={() => setIsh(false)} />}
    </div>
  );
}
