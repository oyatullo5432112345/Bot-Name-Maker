import { useEffect, useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { ChevronDown, Loader2, Trash2 } from "lucide-react";
import { toast } from "@/hooks/use-toast";
import { API_BASE, authHeaders } from "@/lib/face";
import { addDays } from "@/lib/uz-date";

interface Tatil {
  id: string; sana: string; izoh: string;
  maktablar?: number; maktab?: string | null; // faqat "hamma maktab" ro'yxatida
}

/** Ro'yxatda bir xil ko'rinadigan kunlar kaliti */
const turi = (t: Tatil) => `${t.izoh}|${t.maktablar ?? ""}|${t.maktab ?? ""}`;

const kun = (sana: string) => sana.split("-").reverse().join(".");

/** Ketma-ket va izohi bir xil kunlar bitta guruhda, sanasi bo'yicha tartiblangan */
function guruhla(items: Tatil[]): Tatil[][] {
  const out: Tatil[][] = [];
  const ochiq = new Map<string, Tatil[]>(); // har bir turning oxirgi guruhi
  for (const t of [...items].sort((a, b) => a.sana.localeCompare(b.sana))) {
    const g = ochiq.get(turi(t));
    if (g && addDays(g.at(-1)!.sana, 1) === t.sana) { g.push(t); continue; }
    const yangi = [t];
    ochiq.set(turi(t), yangi);
    out.push(yangi);
  }
  return out;
}

const qayerda = (t: Tatil) => t.maktab ?? `${t.maktablar} ta maktab`;

// Maktab bayram kunlari. Admin va maktab rahbariyati belgilaydi; Face ID kechikish va
// sababsiz soat hisobida bu kunlar e'tiborga olinmaydi.
// hamma: bosh admin bir marta kiritadi, kunlar hamma maktabga yoziladi.
export function HolidayManager({ hamma = false, onChange }: { hamma?: boolean; onChange?: () => void }) {
  const manzil = `${API_BASE}/kurs/tatillar${hamma ? "/hamma" : ""}`;
  const [items, setItems] = useState<Tatil[]>([]);
  const [dan, setDan] = useState("");
  const [gacha, setGacha] = useState("");
  const [izoh, setIzoh] = useState("");
  const [band, setBand] = useState(false);

  const xato = (description: string) =>
    toast({ variant: "destructive", title: "Xatolik", description });

  const yuklash = async () => {
    try {
      const res = await fetch(manzil, { headers: authHeaders() });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error ?? "Bayram kunlari yuklanmadi");
      setItems(data);
    } catch (e) {
      xato(e instanceof Error ? e.message : "Xatolik");
    }
  };

  useEffect(() => { void yuklash(); }, [manzil]);

  const qoshish = async () => {
    if (!dan) { xato("Boshlanish sanasini tanlang"); return; }
    if (hamma && !confirm(`${kun(dan)}${gacha && gacha !== dan ? ` – ${kun(gacha)}` : ""} HAMMA maktab uchun ta'til bo'lsinmi?`)) return;
    setBand(true);
    try {
      const res = await fetch(manzil, {
        method: "POST",
        headers: { ...authHeaders(), "Content-Type": "application/json" },
        body: JSON.stringify({ dan, gacha: gacha || dan, izoh }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error ?? "Saqlanmadi");
      toast(hamma
        ? { title: `${data.yozildi} ta maktabga yozildi (${data.kunlar} kun)`,
            description: data.yozildi < data.jami ? `${data.jami - data.yozildi} ta maktabda bu kunlar avvaldan bor edi.` : undefined }
        : { title: `Bayram saqlandi (${data.kunlar} kun)` });
      setDan(""); setGacha(""); setIzoh("");
      await yuklash();
      onChange?.();
    } catch (e) {
      xato(e instanceof Error ? e.message : "Xatolik");
    } finally {
      setBand(false);
    }
  };

  const ochirish = async (kunlar: Tatil[]) => {
    const oraliq = kunlar.length > 1 ? `${kun(kunlar[0]!.sana)} – ${kun(kunlar.at(-1)!.sana)} (${kunlar.length} kun)` : kun(kunlar[0]!.sana);
    const qayerdan = hamma ? `${qayerda(kunlar[0]!)} bayram ro'yxatidan` : "bayram ro'yxatidan";
    if (!confirm(`${oraliq} ${qayerdan} o'chirilsinmi?`)) return;
    setBand(true);
    try {
      if (hamma) {
        const q = new URLSearchParams({ dan: kunlar[0]!.sana, gacha: kunlar.at(-1)!.sana, izoh: kunlar[0]!.izoh });
        const res = await fetch(`${manzil}?${q}`, { method: "DELETE", headers: authHeaders() });
        if (!res.ok) throw new Error((await res.json()).error ?? "O'chmadi");
      } else for (const t of kunlar) {
        const res = await fetch(`${API_BASE}/kurs/tatillar/${t.id}`, { method: "DELETE", headers: authHeaders() });
        if (!res.ok) throw new Error("Hammasi o'chmadi. Qayta urinib ko'ring.");
      }
    } catch (e) {
      xato(e instanceof Error ? e.message : "Xatolik");
    } finally {
      await yuklash(); // yarmida to'xtasa ham haqiqiy holat ko'rinsin
      onChange?.();
      setBand(false);
    }
  };

  const ochirishTugmasi = (kunlar: Tatil[]) => (
    <Button variant="ghost" size="icon" disabled={band} onClick={() => void ochirish(kunlar)} aria-label={`${kun(kunlar[0]!.sana)} o'chirish`}>
      {band ? <Loader2 className="w-4 h-4 animate-spin" /> : <Trash2 className="w-4 h-4" />}
    </Button>
  );

  return (
    <div className="space-y-3">
      <p className="text-xs text-muted-foreground">
        {hamma && "Bir marta kiritasiz, hamma maktabga yoziladi. Maktab o'zi kiritgan kunlar o'zgarmaydi. "}
        Bayram va tatil kunlarida Face ID kechikish va sababsiz qoldirilgan soatni hisoblamaydi.
      </p>
      <div className="grid items-end gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <label className="space-y-1 text-sm text-muted-foreground"><span className="block">Boshlanishi</span><Input type="date" value={dan} onChange={(e) => setDan(e.target.value)} aria-label="Boshlanish" /></label>
        <label className="space-y-1 text-sm text-muted-foreground"><span className="block">Tugashi (bir kun bo'lsa shart emas)</span><Input type="date" value={gacha} onChange={(e) => setGacha(e.target.value)} aria-label="Tugash (ixtiyoriy)" /></label>
        <label className="space-y-1 text-sm text-muted-foreground"><span className="block">Nomi</span><Input placeholder="Masalan: Yangi yil" value={izoh} onChange={(e) => setIzoh(e.target.value)} aria-label="Izoh" /></label>
        <Button onClick={qoshish} disabled={band}>Saqlash</Button>
      </div>
      {items.length > 0 && (
        <ul className="divide-y rounded-md border">
          {guruhla(items).map((g) => {
            const [bosh, oxir] = [g[0]!, g.at(-1)!];
            const nomi = bosh.izoh || "Dars yo'q";
            if (g.length === 1) return (
              <li key={bosh.id} className="flex items-center justify-between gap-2 py-1.5 pl-3 pr-1.5 text-sm">
                <span className="min-w-0 break-words"><b className="font-medium">{nomi}</b><span className="block text-muted-foreground">{kun(bosh.sana)}{hamma && ` · ${qayerda(bosh)}`}</span></span>
                {ochirishTugmasi(g)}
              </li>
            );
            return (
              <li key={bosh.id} className="relative text-sm">
                <details className="group/kun">
                  <summary className="flex cursor-pointer list-none items-center gap-2 py-2.5 pl-3 pr-14 [&::-webkit-details-marker]:hidden">
                    <span className="min-w-0 flex-1 break-words">
                      <b className="font-medium">{nomi}</b>
                      <span className="block text-muted-foreground">{kun(bosh.sana)} – {kun(oxir.sana)} · {g.length} kun{hamma && <span className="block">{qayerda(bosh)}</span>}</span>
                    </span>
                    <ChevronDown className="h-4 w-4 shrink-0 text-muted-foreground transition-transform group-open/kun:rotate-180" />
                  </summary>
                  <ul className="border-t bg-muted/30">
                    {g.map((t) => (
                      <li key={t.id} className="flex items-center justify-between py-0.5 pl-6 pr-1.5">{kun(t.sana)}{ochirishTugmasi([t])}</li>
                    ))}
                  </ul>
                </details>
                <div className="absolute right-1.5 top-2.5">{ochirishTugmasi(g)}</div>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
