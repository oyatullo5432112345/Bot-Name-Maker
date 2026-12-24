// Bosh sahifadagi dars jadvali: hafta kunlari bir qatorda, ostida tanlangan kunning darslari
import { useState, type ReactNode } from "react";
import { BoshRasm } from "@/components/bolim-sarlavha";
import { Card, CardContent } from "@/components/ui/card";
import { DAY_NAMES, type TimetableEntry } from "./dashboard-shared";

const QISQA: Record<number, string> = { 1: "Du", 2: "Se", 3: "Cho", 4: "Pay", 5: "Ju", 6: "Sha" };

export function KunJadvali({ nom, darslar, izoh, bosh }: {
  nom: string; darslar: TimetableEntry[]; izoh: (e: TimetableEntry) => ReactNode;
  /** Butun hafta bo'sh bo'lsa chiqadigan matn */
  bosh?: string;
}) {
  const bugun = new Date().getDay();
  const [kun, setKun] = useState(bugun || 1);
  const list = darslar.filter((e) => e.day_of_week === kun).sort((a, b) => a.smena - b.smena || a.period - b.period);

  return (
    <Card>
      <CardContent className="p-4">
        <div className="flex items-baseline justify-between gap-3">
          <h2 className="font-semibold">{nom}</h2>
          <span className="shrink-0 text-sm text-muted-foreground">{kun === bugun ? "Bugun" : DAY_NAMES[kun]}</span>
        </div>
        <div className="mt-3 grid grid-cols-6 gap-1.5">
          {Object.entries(DAY_NAMES).map(([id, name]) => {
            const on = kun === Number(id);
            return (
              <button key={id} type="button" aria-label={name} aria-pressed={on} onClick={() => setKun(Number(id))}
                className={`min-h-11 rounded-xl text-sm font-semibold transition-colors ${on ? "bg-blue-600 text-white shadow-[0_3px_0_#1e3a8a]" : "bg-muted text-muted-foreground hover:text-foreground"} ${Number(id) === bugun && !on ? "ring-1 ring-blue-500" : ""}`}>
                {QISQA[Number(id)]}
              </button>
            );
          })}
        </div>

        {list.length === 0 ? (
          <div className="py-4 text-center text-sm text-muted-foreground">
            <BoshRasm rasm="jadval" />
            {darslar.length === 0 && bosh ? bosh : "Bu kun dars yo'q"}
          </div>
        ) : (
          <ol className="mt-3 divide-y">
            {list.map((e) => (
              <li key={e.id} className="flex items-center gap-3 py-2.5">
                <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-blue-500/15 text-lg font-bold tabular-nums text-blue-700 dark:text-blue-300" aria-label={`${e.period}-dars`}>{e.period}</span>
                <span className="min-w-0">
                  <span className="block font-medium">{e.subject}</span>
                  <span className="block text-sm text-muted-foreground">{izoh(e)}</span>
                </span>
              </li>
            ))}
          </ol>
        )}
      </CardContent>
    </Card>
  );
}
