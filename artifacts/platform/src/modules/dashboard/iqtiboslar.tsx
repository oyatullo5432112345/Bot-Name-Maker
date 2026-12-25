// Bosh sahifada navbat bilan aylanadigan iqtiboslar va yil nomi. 10-yanvar (Toshkent) tugagach o'zi yo'qoladi.
import { useEffect, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { ChevronLeft, ChevronRight, Loader2, Plus, Quote, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { toast } from "@/hooks/use-toast";
import { api } from "@/lib/face";
import { tasdiqla } from "@/lib/tasdiq";
import { useAuth } from "@/lib/use-auth";
import { IQTIBOSLAR } from "./iqtiboslar-matni";

const TUGAYDI = Date.parse("2027-01-11T00:00:00+05:00");
const ALMASHISH_MS = 12_000;
const PREZIDENT = "Shavkat Mirziyoyev";

interface Iqtibos { id?: string; tur: "iqtibos" | "yil"; matn: string; muallif: string }
const TAYYOR: Iqtibos[] = IQTIBOSLAR.map((matn) => ({ tur: "iqtibos", matn, muallif: PREZIDENT }));

/** ** ichidagi so'zlar qalin, har xatboshi alohida qatorda */
const Matn = ({ q }: { q: Iqtibos }) => q.matn.split("\n").map((x, i) => (
  <span key={i} className="block [&+&]:mt-1.5">{x.split("**").map((b, j) => (j % 2 ? <b key={j}>{b}</b> : b))}</span>
));

function Qoshish({ yop }: { yop: () => void }) {
  const qc = useQueryClient();
  const [tur, setTur] = useState<Iqtibos["tur"]>("iqtibos");
  const [matn, setMatn] = useState("");
  const [muallif, setMuallif] = useState(PREZIDENT);
  const saqla = useMutation({
    mutationFn: () => api("/iqtiboslar", { method: "POST", body: JSON.stringify({ tur, matn, muallif: tur === "yil" ? "" : muallif }) }),
    onSuccess: async () => { await qc.invalidateQueries({ queryKey: ["iqtiboslar"] }); toast({ title: "Qo'shildi" }); yop(); },
    onError: (e: Error) => toast({ variant: "destructive", title: "Saqlanmadi", description: e.message }),
  });
  return (
    <Dialog open onOpenChange={(o) => !o && yop()}>
      <DialogContent className="max-w-md p-4 sm:p-6">
        <DialogHeader className="pr-6 text-left">
          <DialogTitle>{tur === "yil" ? "2027-yil nomi" : "Yangi iqtibos"}</DialogTitle>
          <DialogDescription>Bosh sahifada hammaga navbat bilan chiqadi.</DialogDescription>
        </DialogHeader>
        <form className="space-y-3" onSubmit={(e) => { e.preventDefault(); saqla.mutate(); }}>
          <div className="grid grid-cols-2 gap-2">
            {([["iqtibos", "Iqtibos"], ["yil", "2027-yil nomi"]] as const).map(([k, nom]) => (
              <Button key={k} type="button" variant={tur === k ? "default" : "outline"} aria-pressed={tur === k} onClick={() => setTur(k)}>{nom}</Button>
            ))}
          </div>
          <Textarea required minLength={5} maxLength={1000} rows={tur === "yil" ? 2 : 6} value={matn} onChange={(e) => setMatn(e.target.value)} aria-label="Matn" placeholder={tur === "yil" ? "Yilning rasmiy nomi" : "Iqtibos matni"} />
          {tur === "iqtibos" && <Input maxLength={100} value={muallif} onChange={(e) => setMuallif(e.target.value)} aria-label="Muallif" placeholder="Muallif" />}
          <Button className="w-full" disabled={saqla.isPending || matn.trim().length < 5}>{saqla.isPending && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}Qo'shish</Button>
        </form>
      </DialogContent>
    </Dialog>
  );
}

export function Iqtiboslar() {
  const { user } = useAuth();
  const qc = useQueryClient();
  const admin = user?.role === "admin";
  const faol = Date.now() < TUGAYDI;
  const { data, isPending } = useQuery<Iqtibos[]>({ queryKey: ["iqtiboslar"], queryFn: () => api("/iqtiboslar"), enabled: faol, staleTime: 300_000, retry: false });
  // Yil nomi birinchi turadi, qolganlari vaqtga qarab boshlanadi: har kirganda boshqasi ko'rinadi
  const [boshi] = useState(() => Math.floor(Date.now() / ALMASHISH_MS));
  const [qadam, setQadam] = useState(0);
  const [ochiq, setOchiq] = useState(false);
  const [yangi, setYangi] = useState(false);

  useEffect(() => {
    if (!faol || ochiq || yangi) return;
    const t = setInterval(() => { if (!document.hidden) setQadam((q) => q + 1); }, ALMASHISH_MS);
    return () => clearInterval(t);
  }, [faol, ochiq, yangi, qadam]);

  if (!faol || isPending) return null;
  const yil = (data ?? []).filter((q) => q.tur === "yil");
  const gaplar = [...(data ?? []).filter((q) => q.tur === "iqtibos"), ...TAYYOR];
  const s = boshi % gaplar.length;
  const hammasi = [...yil, ...gaplar.slice(s), ...gaplar.slice(0, s)];
  const n = ((qadam % hammasi.length) + hammasi.length) % hammasi.length;
  const q = hammasi[n]!;

  const ochir = async () => {
    if (!(await tasdiqla({ savol: "Shu yozuv olib tashlansinmi?", tugma: "Olib tashlash" }))) return;
    try { await api(`/iqtiboslar/${q.id}`, { method: "DELETE" }); await qc.invalidateQueries({ queryKey: ["iqtiboslar"] }); setOchiq(false); }
    catch (e) { toast({ variant: "destructive", title: "O'chirilmadi", description: (e as Error).message }); }
  };

  return (
    <section aria-label="Iqtiboslar" className="relative rounded-2xl border border-indigo-200 bg-[linear-gradient(150deg,#eaf2fb,#e9e6ee)] text-[#2b37a8] dark:border-indigo-400/20 dark:bg-[linear-gradient(150deg,#16224a,#1d1c38)] dark:text-indigo-100">
      <button type="button" onClick={() => setOchiq(true)} aria-label="Iqtibosni to'liq o'qish" className="flex w-full gap-3 rounded-2xl p-4 text-left">
        <Quote aria-hidden className="h-6 w-6 shrink-0 rotate-180 fill-current text-[#b3bef0] dark:text-indigo-400" />
        <span key={n} className="block min-w-0 flex-1 animate-in fade-in duration-700 motion-reduce:animate-none">
          <span className="flex min-h-[5.5rem] flex-col justify-center font-serif text-[15px] leading-[1.375rem]">
            {q.tur === "yil"
              ? <><span className="text-sm">2027-yil</span><b className="line-clamp-3 text-xl leading-snug">{q.matn}</b></>
              : <span className="line-clamp-4"><Matn q={q} /></span>}
          </span>
          <span className={`mt-2 block min-h-4 text-xs font-semibold ${admin ? "pr-9" : ""}`}>{q.muallif}</span>
        </span>
      </button>
      {admin && <button type="button" onClick={() => setYangi(true)} aria-label="Iqtibos qo'shish" title="Iqtibos qo'shish" className="absolute bottom-0.5 right-0.5 grid h-11 w-11 place-items-center rounded-full"><Plus className="h-5 w-5" /></button>}

      <Dialog open={ochiq} onOpenChange={setOchiq}>
        <DialogContent className="flex max-h-[88dvh] max-w-lg flex-col gap-4 p-5 sm:p-7">
          <DialogHeader className="pr-6 text-left">
            <DialogTitle className="text-base">{q.tur === "yil" ? "2027-yil nomi" : q.muallif || "Iqtibos"}</DialogTitle>
            <DialogDescription className={q.muallif === PREZIDENT ? "" : "sr-only"}>{q.muallif === PREZIDENT ? "O‘zbekiston Respublikasi Prezidenti" : "To'liq matn"}</DialogDescription>
          </DialogHeader>
          <div className={`min-h-0 overflow-y-auto font-serif leading-relaxed ${q.tur === "yil" ? "text-2xl font-bold" : "text-lg"}`}><Matn q={q} /></div>
          <div className="flex items-center justify-between">
            <Button variant="outline" size="icon" className="h-11 w-11" aria-label="Oldingisi" onClick={() => setQadam(n - 1)}><ChevronLeft className="h-5 w-5" /></Button>
            {admin && q.id ? <Button variant="ghost" onClick={() => void ochir()}><Trash2 className="mr-2 h-4 w-4" />Olib tashlash</Button> : <span className="text-sm tabular-nums text-muted-foreground">{n + 1} / {hammasi.length}</span>}
            <Button variant="outline" size="icon" className="h-11 w-11" aria-label="Keyingisi" onClick={() => setQadam(n + 1)}><ChevronRight className="h-5 w-5" /></Button>
          </div>
        </DialogContent>
      </Dialog>
      {yangi && <Qoshish yop={() => setYangi(false)} />}
    </section>
  );
}
