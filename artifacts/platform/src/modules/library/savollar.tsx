// Kitob testi: savollar kerak bo'lganda bittalab qo'shiladi (10 tagacha)
import { Check, Plus, Trash2 } from "lucide-react";
import { Input } from "@/components/ui/input";
import { ODDIY } from "./library-shared";

export interface QDraft { q: string; options: string[]; correct: number }
const ENG_KOP = 10;

/** Yarim to'ldirilgan savol jimgina tashlab yuborilmaydi: raqamlari qaytadi */
export const chala = (qs: QDraft[]) => qs.flatMap((q, i) => (!q.q.trim() || q.options.some((o) => !o.trim()) ? [i + 1] : []));

export function Savollar({ qs, setQs }: { qs: QDraft[]; setQs: (qs: QDraft[]) => void }) {
  const yoz = (i: number, patch: Partial<QDraft>) => setQs(qs.map((q, n) => (n === i ? { ...q, ...patch } : q)));
  return (
    <section className="space-y-2">
      <h3 className="font-bold">Test savollari</h3>
      <p className="text-sm text-muted-foreground">Testdan o'tgan o'quvchi tanga oladi. To'g'ri javobni doirachani bosib belgilang.</p>
      {qs.map((q, i) => (
        <div key={i} className="space-y-2 rounded-2xl border p-2.5">
          <div className="flex items-center gap-2">
            <Input placeholder={`${i + 1}-savol`} value={q.q} onChange={(e) => yoz(i, { q: e.target.value })} />
            <button onClick={() => setQs(qs.filter((_, n) => n !== i))} aria-label={`${i + 1}-savolni olib tashlash`} className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl text-muted-foreground hover:bg-muted"><Trash2 className="h-4 w-4" /></button>
          </div>
          {q.options.map((o, oi) => {
            const togri = q.correct === oi;
            return (
              <div key={oi} className="flex items-center gap-2">
                <button onClick={() => yoz(i, { correct: oi })} aria-label={`${i + 1}-savol: ${oi + 1}-variant to'g'ri`} aria-pressed={togri}
                  className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-full border-2 ${togri ? "border-emerald-600 bg-emerald-600 text-white" : "text-transparent"}`}><Check className="h-4 w-4" /></button>
                <Input placeholder={`${oi + 1}-variant${togri ? " (to'g'ri)" : ""}`} value={o} onChange={(e) => yoz(i, { options: q.options.map((x, k) => (k === oi ? e.target.value : x)) })} />
              </div>
            );
          })}
        </div>
      ))}
      {qs.length < ENG_KOP && <button onClick={() => setQs([...qs, { q: "", options: ["", "", "", ""], correct: 0 }])} className={`${ODDIY} w-full border-dashed`}><Plus className="h-4 w-4 text-primary" /> Savol qo'shish</button>}
    </section>
  );
}
