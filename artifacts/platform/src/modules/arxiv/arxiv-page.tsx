// Arxiv: bitirgan va ketgan o'quvchilar, ishdan ketgan xodimlar. Varaqasi va hujjatlari shu yerdan ochiladi.
import { useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { IdCard, RotateCcw, Search } from "lucide-react";
import { useListClasses } from "@workspace/api-client-react";
import { BolimSarlavha } from "@/components/bolim-sarlavha";
import { AmalMenyu, Harflar, Karta, Royxat, Yorliq } from "@/components/royxat";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { toast } from "@/hooks/use-toast";
import { api } from "@/lib/face";
import { useRasmlar } from "@/lib/rasmlar";
import { tasdiqla } from "@/lib/tasdiq";
import { LAVOZIM } from "@/modules/varaqa/lavozim";

interface Yozuv { id: string; tur: "oquvchi" | "xodim"; holat: "ketgan" | "bitirgan"; full_name: string; sinf: string; oquv_yili: number; sana: string; izoh: string; lavozim: string; maktab: string; hujjat: number }
type Tab = "bitirgan" | "ketgan" | "xodim";
const TABLAR: { id: Tab; nom: string }[] = [{ id: "bitirgan", nom: "Bitiruvchilar" }, { id: "ketgan", nom: "Ketgan o'quvchilar" }, { id: "xodim", nom: "Xodimlar" }];
const tabi = (y: Yozuv): Tab => (y.tur === "xodim" ? "xodim" : y.holat);
const kun = (s: string) => s.slice(0, 10).split("-").reverse().join(".");
const QADAM = 60;

function SinfTanlash({ y, tanla, yop }: { y: Yozuv; tanla: (sinf: string) => void; yop: () => void }) {
  const { data = [] } = useListClasses();
  const nomlar = [...new Set(data.map((c) => c.name).filter(Boolean))].sort((a, b) => a.localeCompare(b, "uz", { numeric: true }));
  const [sinf, setSinf] = useState("");
  const joriy = sinf || (nomlar.includes(y.sinf) ? y.sinf : "");
  return (
    <Dialog open onOpenChange={(o) => !o && yop()}>
      <DialogContent className="max-w-sm p-5">
        <DialogHeader className="pr-6 text-left"><DialogTitle className="break-words">{y.full_name}</DialogTitle><DialogDescription>Qaysi sinfga qaytariladi?</DialogDescription></DialogHeader>
        <Select value={joriy} onValueChange={setSinf}><SelectTrigger className="h-11" aria-label="Sinf"><SelectValue placeholder="Sinfni tanlang" /></SelectTrigger>
          <SelectContent>{nomlar.map((n) => <SelectItem key={n} value={n}>{n}</SelectItem>)}</SelectContent></Select>
        <Button className="h-11" disabled={!joriy} onClick={() => tanla(joriy)}>Qaytarish</Button>
      </DialogContent>
    </Dialog>
  );
}

export default function ArxivSahifa() {
  const qc = useQueryClient();
  const rasmlar = useRasmlar();
  const { data = [], isPending, isError } = useQuery<Yozuv[]>({ queryKey: ["arxiv"], queryFn: () => api("/arxiv") });
  const [tanlangan, setTab] = useState<Tab | null>(null);
  const [yil, setYil] = useState("all");
  const [izla, setIzla] = useState("");
  const [limit, setLimit] = useState(QADAM);
  const [qaytar, setQaytar] = useState<Yozuv | null>(null);

  const soni = (t: Tab) => data.filter((y) => tabi(y) === t).length;
  const tab = tanlangan ?? TABLAR.find((t) => soni(t.id) > 0)?.id ?? "bitirgan";
  const shu = data.filter((y) => tabi(y) === tab);
  const yillar = [...new Set(shu.map((y) => y.oquv_yili))].sort((a, b) => b - a);
  const matn = izla.trim().toLowerCase();
  const royxat = shu.filter((y) => (yil === "all" || y.oquv_yili === Number(yil)) && (!matn || `${y.full_name} ${y.sinf}`.toLowerCase().includes(matn)));

  const tikla = async (y: Yozuv, sinf?: string) => {
    setQaytar(null);
    try {
      const r = await api<{ yangi_id: boolean }>(`/arxiv/${y.id}/tikla`, { method: "POST", body: JSON.stringify({ sinf }) });
      toast({ title: "Ro'yxatga qaytarildi", description: r.yangi_id ? `${y.full_name}. Eski ID band, yangisi berildi.` : y.full_name });
      await qc.invalidateQueries();
    } catch (e) { toast({ variant: "destructive", title: "Qaytarilmadi", description: (e as Error).message }); }
  };
  const boshla = async (y: Yozuv) => {
    if (y.tur === "oquvchi") { setQaytar(y); return; }
    if (await tasdiqla({ savol: "Xodim ishga qaytdimi?", matn: `${y.full_name} yana xodimlar ro'yxatida turadi va o'z paroli bilan kiradi.`, tugma: "Qaytarish", xavfsiz: true })) await tikla(y);
  };

  return (
    <div className="space-y-4">
      <BolimSarlavha rasm={tab === "xodim" ? "xodim" : "oquvchi"} nom="Arxiv" izoh="Bitiruvchilar va ketganlar, hujjatlari bilan" />
      <div role="tablist" aria-label="Arxiv bo'limlari" className="grid grid-cols-3 gap-1 rounded-2xl border bg-card p-1">
        {TABLAR.map((t) => (
          <button key={t.id} type="button" role="tab" aria-selected={tab === t.id} onClick={() => { setTab(t.id); setYil("all"); setLimit(QADAM); }}
            className={`min-h-12 rounded-xl px-1 text-sm font-medium leading-tight ${tab === t.id ? "bg-primary text-primary-foreground" : "text-muted-foreground"}`}>{t.nom} <span className="tabular-nums">{soni(t.id) || ""}</span></button>
        ))}
      </div>
      {shu.length > 0 && (
        <div className="flex gap-2">
          <div className="relative min-w-0 flex-1"><Search className="absolute left-3 top-3.5 h-4 w-4 text-muted-foreground" /><Input aria-label="Izlash" placeholder={tab === "xodim" ? "Ism" : "Ism yoki sinf"} value={izla} onChange={(e) => setIzla(e.target.value)} className="h-11 pl-9" /></div>
          {yillar.length > 1 && <Select value={yil} onValueChange={setYil}><SelectTrigger className="h-11 w-36 shrink-0" aria-label="O'quv yili"><SelectValue /></SelectTrigger>
            <SelectContent><SelectItem value="all">Hamma yillar</SelectItem>{yillar.map((y) => <SelectItem key={y} value={String(y)}>{y}–{y + 1}</SelectItem>)}</SelectContent></Select>}
        </div>
      )}
      <Royxat rasm={tab === "xodim" ? "xodim" : "oquvchi"} yuklanmoqda={isPending}
        bosh={royxat.length === 0 && (isError ? "Arxivni yuklab bo'lmadi. Sahifani yangilang." : shu.length ? "Topilmadi" : tab === "bitirgan" ? "O'quv yili tugagach bitiruvchilar shu yerda saqlanadi" : tab === "ketgan" ? "Maktabdan ketgan o'quvchi yo'q" : "Ishdan ketgan xodim yo'q")}>
        {royxat.slice(0, limit).map((y) => (
          <Karta key={y.id} belgi={<Harflar ism={y.full_name} rasm={y.tur === "xodim" ? rasmlar.xodim(y.id) : undefined} />}
            menyu={<AmalMenyu kim={y.full_name} amallar={[{ nom: "Varaqa va hujjatlar", icon: IdCard, href: `/varaqa?a=${y.id}` }, { nom: y.tur === "xodim" ? "Ishga qaytarish" : "Maktabga qaytarish", icon: RotateCcw, bajar: () => void boshla(y) }]} />}>
            <p className="break-words font-semibold leading-snug">{y.full_name}</p>
            <div className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-1 text-sm text-muted-foreground">
              {y.tur === "xodim" ? LAVOZIM[y.lavozim] ?? y.lavozim : y.sinf && <Yorliq>{y.sinf}</Yorliq>}
              <span>{y.holat === "bitirgan" ? `${y.oquv_yili}–${y.oquv_yili + 1} o'quv yili` : kun(y.sana)}</span>
              {y.hujjat > 0 && <span>{y.hujjat} ta hujjat</span>}
            </div>
            {(y.izoh || y.maktab) && <p className="mt-1 break-words text-sm">{[y.izoh, y.maktab].filter(Boolean).join(", ")}</p>}
          </Karta>
        ))}
      </Royxat>
      {royxat.length > limit && <Button variant="outline" className="h-11 w-full" onClick={() => setLimit(limit + QADAM)}>Yana ko'rsatish ({royxat.length - limit} ta qoldi)</Button>}
      {qaytar && <SinfTanlash y={qaytar} yop={() => setQaytar(null)} tanla={(s) => void tikla(qaytar, s)} />}
    </div>
  );
}
