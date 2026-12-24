// Zakovat boshlovchisi uchun savollar: katta matn, vaqt, javobni ochish. Hech narsa bazaga yozilmaydi.
import { useEffect, useMemo, useState } from "react";
import { ChevronLeft, ChevronRight, Eye, Library, Loader2, Play, RotateCcw } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Fold } from "@/components/fold";
import { TekshirishKerak, useBank } from "@/modules/savollar/savol-tanlash";

interface ZSavol { id: string; mavzu: string; savol: string; javob: string; izoh?: string; holat: string }
const VAQT = 60;

/** Bir o'yinda tartib doim bir xil: sahifa yangilansa ham savollar almashmaydi */
function tartibla<T extends { id: string }>(a: T[], urug: string): T[] {
  const son = (s: string) => { let h = 2166136261; for (const c of urug + s) h = Math.imul(h ^ c.charCodeAt(0), 16777619); h ^= h >>> 15; h = Math.imul(h, 2246822507); return (h ^ (h >>> 13)) >>> 0; };
  return [...a].sort((x, y) => son(x.id) - son(y.id));
}

function Savollar({ oyin, raundlar, soni }: { oyin: string; raundlar: number; soni: number }) {
  const { data, error, refetch } = useBank<ZSavol>("zakovat");
  const kalit = `zakovat-savol:${oyin}`;
  const [i, setI] = useState(() => Number(localStorage.getItem(kalit)) || 0);
  const [javob, setJavob] = useState(false);
  const [qoldi, setQoldi] = useState<number | null>(null);
  const savollar = useMemo(() => {
    const tart = tartibla(data ?? [], oyin);
    return [...tart.filter((s) => s.holat === "tekshirilgan"), ...tart.filter((s) => s.holat !== "tekshirilgan")].slice(0, raundlar * soni);
  }, [data, oyin, raundlar, soni]);

  useEffect(() => {
    if (qoldi === null || qoldi <= 0) return;
    const t = setTimeout(() => setQoldi(qoldi - 1), 1000);
    return () => clearTimeout(t);
  }, [qoldi]);

  if (error) return <div className="space-y-2 text-center"><p role="alert" className="text-sm text-destructive">{error.message}</p><Button variant="outline" onClick={() => void refetch()}>Qayta urinish</Button></div>;
  if (!data) return <Loader2 className="mx-auto h-6 w-6 animate-spin text-muted-foreground" />;
  const n = Math.min(i, savollar.length - 1), s = savollar[n]!;
  const ot = (k: number) => { setI(k); localStorage.setItem(kalit, String(k)); setJavob(false); setQoldi(null); };

  return (
    <div className="space-y-4">
      <p className="text-sm text-muted-foreground">{Math.floor(n / soni) + 1}-raund, {(n % soni) + 1}-savol. Mavzu: {s.mavzu}</p>
      <p className="break-words text-2xl font-bold leading-snug">{s.savol}</p>
      {s.holat !== "tekshirilgan" && <TekshirishKerak />}
      {javob && <div className="rounded-2xl bg-emerald-500/15 p-4"><p className="text-xl font-bold text-emerald-800 dark:text-emerald-200">{s.javob}</p>{s.izoh && <p className="mt-1">{s.izoh}</p>}</div>}
      <div className="grid grid-cols-2 gap-2">
        <Button variant="outline" className="h-12 text-base tabular-nums" onClick={() => setQoldi(VAQT)}>
          {qoldi === null ? <><Play className="h-4 w-4" /> {VAQT} soniya</> : qoldi === 0 ? <><RotateCcw className="h-4 w-4" /> Vaqt tugadi</> : <span role="timer">{qoldi} soniya</span>}
        </Button>
        <Button className="h-12 text-base" disabled={javob} onClick={() => { setJavob(true); setQoldi(null); }}><Eye className="h-4 w-4" /> Javob</Button>
        <Button variant="outline" className="h-12" disabled={n === 0} onClick={() => ot(n - 1)}><ChevronLeft className="h-4 w-4" /> Oldingi</Button>
        <Button variant="outline" className="h-12" disabled={n >= savollar.length - 1} onClick={() => ot(n + 1)}>Keyingi <ChevronRight className="h-4 w-4" /></Button>
      </div>
      {savollar.length < raundlar * soni && <p className="text-sm text-muted-foreground">Bankda {savollar.length} ta savol bor, bu o'yinga {raundlar * soni} ta kerak. Qolganini o'zingiz tayyorlang.</p>}
    </div>
  );
}

export default function ZakovatSavollar(p: { oyin: string; raundlar: number; soni: number }) {
  return (
    <Fold icon={<Library className="h-5 w-5" />} title="Boshlovchi uchun savollar" hint="Javobi bilan, jamoalarga ko'rsatmang">
      <Savollar {...p} />
    </Fold>
  );
}
