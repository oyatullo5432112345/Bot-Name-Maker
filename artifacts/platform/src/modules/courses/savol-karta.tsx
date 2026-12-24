// Bitta savol: xato bo'lsa sababi tushuntiriladi va qayta urinish mumkin
import { useState } from "react";
import { ArrowRight, CheckCircle2, Lightbulb, Loader2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { api } from "@/lib/face";
import { useToast } from "@/hooks/use-toast";
import type { Savol } from "./modul-turlari";

export function SavolKarta({ modul, savol, tr, keyingi }: { modul: string; savol: Savol; tr: (s: string) => string; keyingi: (bosqich: number) => void }) {
  const { toast } = useToast();
  const [xatolar, setXatolar] = useState<string[]>([]);
  const [javob, setJavob] = useState<{ matn: string; togri: boolean; izoh: string; bosqich: number } | null>(null);
  const [band, setBand] = useState("");

  async function tanla(matn: string) {
    setBand(matn);
    try {
      const r = await api<{ togri: boolean; izoh: string; bosqich: number }>(`/kurs/modullar/${modul}/javob`, { method: "POST", body: JSON.stringify({ savol: savol.id, javob: matn }) });
      setJavob({ matn, ...r });
      if (!r.togri) setXatolar((x) => [...x, matn]);
    } catch (e) {
      toast({ variant: "destructive", title: tr("Javob yuborilmadi"), description: (e as Error).message });
    }
    setBand("");
  }

  return (
    <div className="space-y-3">
      <h3 className="text-lg font-semibold leading-snug">{tr(savol.savol)}</h3>
      <div className="grid gap-2">
        {savol.variantlar.map((v) => {
          const togri = javob?.togri && javob.matn === v, xato = xatolar.includes(v);
          return (
            <button key={v} type="button" disabled={!!band || xato || !!javob?.togri} onClick={() => void tanla(v)}
              className={`flex min-h-14 items-center gap-3 rounded-2xl border-2 px-4 py-3 text-left font-medium leading-snug transition-colors ${
                togri ? "border-emerald-500 bg-emerald-500/15" : xato ? "border-rose-500/50 bg-rose-500/10 text-muted-foreground line-through decoration-1" : "bg-card enabled:cursor-pointer enabled:hover:border-primary"}`}>
              <span className="min-w-0 flex-1 break-words">{tr(v)}</span>
              {band === v && <Loader2 className="h-5 w-5 shrink-0 animate-spin" />}
              {togri && <CheckCircle2 className="h-6 w-6 shrink-0 text-emerald-600 dark:text-emerald-400" />}
            </button>
          );
        })}
      </div>
      <div aria-live="polite">
        {javob && (
          <div className={`flex gap-3 rounded-2xl p-4 leading-relaxed ${javob.togri ? "bg-emerald-500/15" : "bg-amber-500/15"}`}>
            {javob.togri ? <CheckCircle2 className="mt-0.5 h-5 w-5 shrink-0 text-emerald-600 dark:text-emerald-400" /> : <Lightbulb className="mt-0.5 h-5 w-5 shrink-0 text-amber-600 dark:text-amber-400" />}
            <p>{tr(javob.izoh)}{!javob.togri && <b className="mt-1 block font-semibold">{tr("Yana bir marta tanlab ko'ring.")}</b>}</p>
          </div>
        )}
      </div>
      {javob?.togri && <Button className="h-12 w-full text-base" onClick={() => keyingi(javob.bosqich)}>{tr("Keyingisi")} <ArrowRight className="h-5 w-5" /></Button>}
    </div>
  );
}
