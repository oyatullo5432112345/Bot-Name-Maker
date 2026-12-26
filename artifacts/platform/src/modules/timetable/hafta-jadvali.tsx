// Kompyuter uchun: butun hafta bitta jadvalda. Telefon va planshetda kun tanlab ko'riladi
import { DAYS, type TimetableEntry } from "./timetable-shared";

export function HaftaJadvali({ darslar, izoh, kun, tanla }: {
  darslar: TimetableEntry[]; /** Fan ostidagi qator: ustoz yoki sinf */ izoh: (e: TimetableEntry) => string | null;
  kun: number; /** Berilsa, kun nomi bosiladi */ tanla?: (kun: number) => void;
}) {
  const bugun = new Date().getDay();
  // Ikki smenali maktabda bir xil raqamli dars ikki marta bo'ladi, shuning uchun qator = smena + raqam
  const qatorlar = [...new Map(darslar.map((e) => [e.smena * 100 + e.period, e])).entries()].sort(([a], [b]) => a - b);
  if (!qatorlar.length) return null;
  return (
    <div className="hidden overflow-hidden rounded-2xl border bg-card lg:block">
      <table className="w-full table-fixed border-collapse text-left">
        <thead>
          <tr className="border-b">
            <th scope="col" className="w-32 px-3 py-2 text-sm font-medium text-muted-foreground">Dars</th>
            {DAYS.map((d) => (
              <th key={d.id} scope="col" className={`border-l p-1 text-sm font-semibold ${d.id === bugun ? "bg-blue-500/15 text-blue-700 dark:text-blue-300" : ""}`}>
                {tanla
                  ? <button type="button" aria-pressed={kun === d.id} onClick={() => tanla(d.id)} className={`h-10 w-full rounded-lg px-2 text-left transition-colors ${kun === d.id ? "bg-blue-600 text-white" : "hover:bg-accent"}`}>{d.name}</button>
                  : <span className="flex h-10 items-center px-2">{d.name}</span>}
              </th>
            ))}
          </tr>
        </thead>
        <tbody className="divide-y">
          {qatorlar.map(([kalit, q]) => (
            <tr key={kalit}>
              <th scope="row" className="px-3 py-2.5 align-top font-normal"><b className="block text-lg leading-tight tabular-nums">{q.period}</b><span className="block whitespace-nowrap text-xs tabular-nums text-muted-foreground">{q.period_time}</span></th>
              {DAYS.map((d) => {
                const shu = darslar.filter((e) => e.day_of_week === d.id && e.smena === q.smena && e.period === q.period);
                return (
                  <td key={d.id} className={`border-l px-3 py-2.5 align-top ${d.id === bugun ? "bg-blue-500/10" : ""}`}>
                    {shu.map((e) => <div key={e.id} className="min-w-0"><b className="block break-words text-sm font-semibold leading-snug">{e.subject}</b><span className="block break-words text-[13px] leading-snug text-muted-foreground">{izoh(e)}</span></div>)}
                  </td>
                );
              })}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
