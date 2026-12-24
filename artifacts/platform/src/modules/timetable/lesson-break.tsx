// Ikki dars orasidagi tanaffus qatori. Vaqtlar "HH:MM–HH:MM" ko'rinishida.
import { Coffee } from "lucide-react";

const minutes = (t: string) => Number(t.slice(0, 2)) * 60 + Number(t.slice(3, 5));

export function LessonBreak({ before, after }: { before?: string; after?: string }) {
  const from = before?.split("–")[1], to = after?.split("–")[0];
  if (!from || !to || to <= from) return null;
  return (
    <div className="flex items-center gap-2 px-4 text-xs text-muted-foreground">
      <Coffee className="h-3.5 w-3.5 shrink-0" />
      <span>Tanaffus · {minutes(to) - minutes(from)} daqiqa</span>
      <span className="ml-auto tabular-nums">{from}–{to}</span>
    </div>
  );
}
