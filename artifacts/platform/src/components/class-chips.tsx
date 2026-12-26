// Sinf tanlash: teng katakli jadval. Har katakda sinf nomi, ostida nechtadan nechtasi bajarilgani.
import { useState } from "react";

export interface ClassOpt { class_name: string; /** bajarilgani, masalan bugun kelgani */ done?: number; total?: number }

const gradeNum = (c: string): number => { const m = c.match(/^\s*(\d{1,2})/); return m ? parseInt(m[1]!, 10) : 999; };
const boshlangich = (c: string) => gradeNum(c) <= 4;

export function ClassChips({ classes, value, onChange, hammasi }: { classes: ClassOpt[]; value: string; onChange: (v: string) => void; /** berilsa, birinchi katak "Jami" (qiymati bo'sh satr) */ hammasi?: Pick<ClassOpt, "done" | "total"> }) {
  const [tanlov, setTanlov] = useState<boolean | null>(null); // true: 1–4, false: 5–11
  const sorted = Array.from(new Map(classes.map((c) => [c.class_name, c])).values())
    .sort((a, b) => gradeNum(a.class_name) - gradeNum(b.class_name) || a.class_name.localeCompare(b.class_name, "uz", { numeric: true }));
  // Bo'lim tugmalari faqat maktabda ikkalasi ham bo'lsa kerak
  const ikkala = sorted.some((c) => boshlangich(c.class_name)) && sorted.some((c) => !boshlangich(c.class_name));
  const kichik = tanlov ?? boshlangich(value);
  const sinflar = ikkala ? sorted.filter((c) => boshlangich(c.class_name) === kichik) : sorted;
  const visible = hammasi ? [{ class_name: "", ...hammasi }, ...sinflar] : sinflar;

  if (sorted.length === 1) return null; // sinf rahbarida tanlaydigan narsa yo'q
  return (
    <div className="space-y-2.5">
      {ikkala && (
        <div className="grid grid-cols-2 gap-1 rounded-xl bg-muted p-1">
          {([[true, "1–4-sinflar"], [false, "5–11-sinflar"]] as const).map(([v, nom]) => (
            <button key={nom} type="button" aria-pressed={kichik === v} onClick={() => setTanlov(v)} className={`h-10 rounded-lg text-sm font-semibold transition-colors ${kichik === v ? "bg-background shadow-sm" : "text-muted-foreground"}`}>{nom}</button>
          ))}
        </div>
      )}
      <div className="grid grid-cols-4 gap-1.5 sm:grid-cols-6 lg:grid-cols-8">
        {visible.map((c) => {
          const on = value === c.class_name, sonli = c.done !== undefined && !!c.total, foiz = sonli ? Math.min(100, (c.done! / c.total!) * 100) : 0;
          return (
            <button key={c.class_name} type="button" aria-pressed={on} onClick={() => onChange(c.class_name)}
              className={`relative flex min-h-12 min-w-0 flex-col justify-center touch-manipulation overflow-hidden rounded-xl border px-1 pb-2.5 pt-2 text-center transition-colors ${c.class_name && gradeNum(c.class_name) === 999 ? "col-span-2" : ""} ${on ? "border-primary bg-primary text-primary-foreground" : "bg-background hover:border-primary/60"}`}>
              <span className="block break-words text-[15px] font-bold leading-tight">{c.class_name || "Jami"}</span>
              {sonli && <span className={`mt-0.5 block text-xs tabular-nums ${on ? "" : "text-muted-foreground"}`}>{c.done}/{c.total}</span>}
              {sonli && <span aria-hidden className={`absolute inset-x-0 bottom-0 h-1 ${on ? "bg-black/25" : "bg-muted"}`}><span className={`block h-full ${on ? "bg-white" : foiz === 100 ? "bg-emerald-500" : "bg-amber-500"}`} style={{ width: `${foiz}%` }} /></span>}
            </button>
          );
        })}
      </div>
      {visible.length === 0 && <p className="py-1.5 text-sm text-muted-foreground">Sinf topilmadi</p>}
    </div>
  );
}
