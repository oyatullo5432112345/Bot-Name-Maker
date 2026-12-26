// Kuzatuv jurnali: admin hammasini, maktab o'zinikini ko'radi
import { useQuery } from "@tanstack/react-query";
import { Loader2 } from "lucide-react";
import { api } from "@/lib/face";
import type { Answer } from "./link";

interface Row { id: string; maktab: string; kim: string; manba: string; boshlandi: string; soniya: number; navbatchi: string; chaqirildi: boolean; javob: Answer | "" }
const ANSWER: Record<Answer | "", string> = {
  ovoz: "gaplashildi", tugma: "ovozsiz javob berildi", rad: "navbatchi band edi", javobsiz: "javob bo'lmadi", "": "javob bo'lmadi",
};
const TASHKENT = 5 * 3_600_000;
/** "24.12 14:05" — qurilma soat mintaqasidan qat'i nazar Toshkent vaqti */
const when = (iso: string) => {
  const s = new Date(Date.parse(iso) + TASHKENT).toISOString();
  return `${s.slice(8, 10)}.${s.slice(5, 7)} ${s.slice(11, 16)}`;
};
const long = (sec: number) => (sec < 60 ? "1 daqiqadan kam" : `${Math.round(sec / 60)} daqiqa`);

export function WatchLog({ withSchool }: { withSchool?: boolean }) {
  const log = useQuery<Row[]>({ queryKey: ["kuzatuv-jurnal"], queryFn: () => api<Row[]>("/kuzatuv/jurnal") });
  if (log.isLoading) return <Loader2 className="mx-auto my-6 h-5 w-5 animate-spin text-muted-foreground" />;
  if (log.isError) return <p className="py-4 text-sm text-destructive">{(log.error as Error).message}</p>;
  if (!log.data?.length) return <p className="py-4 text-sm text-muted-foreground">Hali hech kim kuzatmagan</p>;
  return (
    <ul className="divide-y">
      {log.data.map((r) => (
        <li key={r.id} className="flex items-start justify-between gap-3 py-3 text-sm">
          <div className="min-w-0">
            <p className="break-words font-medium">{withSchool ? r.maktab : r.kim}</p>
            {withSchool && <p className="text-muted-foreground">{r.kim}</p>}
            {r.manba && <p className="break-words text-muted-foreground"><span>Kamera</span>: {r.manba}</p>}
            {r.chaqirildi && <p className="text-muted-foreground">Chaqiruv{r.navbatchi && ` (${r.navbatchi})`}: {ANSWER[r.javob]}</p>}
          </div>
          <div className="shrink-0 text-right tabular-nums"><p>{when(r.boshlandi)}</p><p className="text-muted-foreground">{long(r.soniya)}</p></div>
        </li>
      ))}
    </ul>
  );
}
