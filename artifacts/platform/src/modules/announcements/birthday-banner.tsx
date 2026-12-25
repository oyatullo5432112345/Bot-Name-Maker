// Bugun tug'ilgan kuni bo'lgan o'quvchi va xodimlar: bosh sahifadagi ixcham karta. Yopilsa shu kuni qayta chiqmaydi.
import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { Cake, X } from "lucide-react";
import { Card } from "@/components/ui/card";
import { api } from "@/lib/face";
import { currentViewMaktab } from "@/lib/view-school";

interface BirthdayPerson { full_name: string; type: "staff" | "student"; info: string }

const YOPILGAN = "birthday_dismissed";
const KORINADI = 3;

export function BirthdayBanner() {
  const [yopiq, setYopiq] = useState(() => sessionStorage.getItem(YOPILGAN) === new Date().toDateString());
  const [hammasi, setHammasi] = useState(false);
  const { data: people = [] } = useQuery<BirthdayPerson[]>({ queryKey: ["birthdays-today", currentViewMaktab()], queryFn: () => api("/birthdays/today"), staleTime: 3_600_000, retry: false });
  if (yopiq || people.length === 0) return null;
  const qolgan = people.length - KORINADI;
  return (
    <Card className="flex items-start gap-3 p-4">
      <span className="grid h-10 w-10 shrink-0 place-items-center rounded-full bg-pink-500/15 text-pink-600 dark:text-pink-300"><Cake className="h-5 w-5" /></span>
      <div className="min-w-0 flex-1">
        <h2 className="font-semibold">Bugun tug'ilgan kun</h2>
        <ul className="mt-1 space-y-1 text-sm">
          {people.slice(0, hammasi ? undefined : KORINADI).map((p) => (
            <li key={p.type + p.info + p.full_name} className="break-words">{p.full_name} <span className="whitespace-nowrap text-muted-foreground">{p.type === "staff" ? "xodim" : p.info}</span></li>
          ))}
        </ul>
        {qolgan > 0 && !hammasi && <button type="button" onClick={() => setHammasi(true)} className="min-h-10 text-sm font-medium text-primary">Yana {qolgan} kishi</button>}
      </div>
      <button type="button" aria-label="Yopish" onClick={() => { sessionStorage.setItem(YOPILGAN, new Date().toDateString()); setYopiq(true); }}
        className="-mr-2 -mt-2 grid h-11 w-11 shrink-0 place-items-center rounded-full text-muted-foreground hover:text-foreground"><X className="h-4 w-4" /></button>
    </Card>
  );
}
