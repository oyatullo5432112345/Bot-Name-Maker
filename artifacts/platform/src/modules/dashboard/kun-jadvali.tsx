// Bosh sahifadagi dars jadvali: hafta kunlari bir qatorda, ostida tanlangan kunning darslari
import { useState, type ReactNode } from "react";
import { BoshRasm } from "@/components/bolim-sarlavha";
import { Card, CardContent } from "@/components/ui/card";
import { DarsQatori, KunTanlash } from "@/modules/timetable/dars-qatori";
import { DAY_NAMES, type TimetableEntry } from "./dashboard-shared";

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
        <div className="mt-3"><KunTanlash kun={kun} tanla={setKun} /></div>

        {list.length === 0 ? (
          <div className="py-4 text-center text-sm text-muted-foreground">
            <BoshRasm rasm="jadval" />
            {darslar.length === 0 && bosh ? bosh : "Bu kun dars yo'q"}
          </div>
        ) : (
          <ol className="mt-3 space-y-1">
            {list.map((e) => <li key={e.id}><DarsQatori raqam={e.period} fan={e.subject} izoh={izoh(e)} /></li>)}
          </ol>
        )}
      </CardContent>
    </Card>
  );
}
