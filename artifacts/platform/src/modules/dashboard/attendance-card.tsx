// Davomat: tanlangan kunning foizi va oxirgi to'liq kunlar ustunlari. Ustun bosilsa, o'sha kun ko'rinadi.
import { useState } from "react";
import { Link } from "wouter";
import { ScanFace } from "lucide-react";
import { Card, CardContent } from "@/components/ui/card";
import { uzDayText } from "@/lib/uz-date";

export interface Attendance {
  today: string; holiday: boolean;
  days: { date: string; arrived: number; late: number }[];
  classes: { class_name: string; total: number; arrived: number }[];
}

const pct = (n: number, total: number) => (total ? Math.min(100, Math.round((n / total) * 100)) : 0);

export function AttendanceCard({ data, students, hisobot = true }: { data: Attendance; students: number; /** Hisobot sahifasiga havola */ hisobot?: boolean }) {
  const { days, today, holiday } = data;
  const [picked, setPicked] = useState<string | null>(null);
  const day = days.find((d) => d.date === picked) ?? days.at(-1);

  return (
    <Card>
      <CardContent className="space-y-4 p-4">
        <div className="flex items-start justify-between gap-3">
          <div>
            <h2 className="font-semibold">Davomat</h2>
            {day && <p className="text-sm text-muted-foreground">{day.date === today ? "Bugun, " : ""}{uzDayText(day.date)}</p>}
          </div>
          {holiday
            ? <span className="rounded-full bg-amber-500/15 px-3 py-1 text-sm font-medium text-amber-700 dark:text-amber-300">Bugun ta'til</span>
            : hisobot && <Link href="/faceid/hisobot" className="-my-2 inline-flex min-h-11 items-center px-1 text-sm font-medium text-primary hover:underline">Hisobot</Link>}
        </div>

        {!day ? (
          <div className="flex items-center gap-3 rounded-xl bg-muted/50 p-4 text-sm text-muted-foreground">
            <ScanFace className="h-6 w-6 shrink-0" /> Face ID to'liq ishlagan kundan keyin davomat shu yerda chiqadi.
          </div>
        ) : (
          <>
            <div className="flex flex-wrap items-end gap-x-6 gap-y-3">
              <div className="text-5xl font-bold leading-none">{pct(day.arrived, students)}%</div>
              <dl className="flex gap-5 text-sm">
                {([["Keldi", day.arrived], ["Kechikdi", day.late], ["Kelmadi", Math.max(0, students - day.arrived)]] as const).map(([k, v]) => (
                  <div key={k}><dt className="text-muted-foreground">{k}</dt><dd className="text-lg font-semibold tabular-nums">{v}</dd></div>
                ))}
              </dl>
            </div>

            {days.length > 1 && (
              <div>
                <div className="flex h-32 gap-2">
                  <div className="flex flex-col justify-between text-right text-xs tabular-nums text-muted-foreground" aria-hidden>
                    <span className="-mt-2">100%</span><span>50%</span><span className="-mb-2">0</span>
                  </div>
                  <div className="relative flex flex-1 items-stretch justify-around">
                    {["top-0", "top-1/2", "bottom-0"].map((p) => <i key={p} className={`absolute inset-x-0 h-px bg-border ${p}`} />)}
                    {days.map((d) => {
                      const p = pct(d.arrived, students), on = d.date === day.date;
                      return (
                        <button key={d.date} type="button" aria-pressed={on} onClick={() => setPicked(d.date)}
                          title={`${uzDayText(d.date)}: ${p}%`} aria-label={`${uzDayText(d.date)}: ${d.arrived} keldi, ${p}%`}
                          className="group relative flex flex-1 items-end justify-center focus-visible:outline-none">
                          <span style={{ height: `${p}%` }}
                            className={`w-3/5 max-w-6 rounded-t bg-[#2a78d6] transition-opacity group-focus-visible:ring-2 group-focus-visible:ring-ring dark:bg-[#3987e5] ${on ? "" : "opacity-45 group-hover:opacity-75"}`} />
                        </button>
                      );
                    })}
                  </div>
                </div>
                <div className="mt-3 flex justify-around pl-10 text-xs tabular-nums text-muted-foreground" aria-hidden>
                  {days.map((d, i) => (
                    <span key={d.date} className={`flex-1 text-center ${d.date === day.date ? "font-semibold text-foreground" : ""}`}>
                      {d.date === day.date || days.length <= 5 || (days.length - 1 - i) % 3 === 0 ? `${d.date.slice(8)}.${d.date.slice(5, 7)}` : ""}
                    </span>
                  ))}
                </div>
                <p className="mt-2 text-xs text-muted-foreground">Oxirgi {days.length} ta to'liq kun. Kunni ko'rish uchun ustunni bosing.</p>
              </div>
            )}
          </>
        )}
      </CardContent>
    </Card>
  );
}

function ClassBars({ title, rows }: { title: string; rows: { class_name: string; p: number }[] }) {
  return (
    <div className="space-y-2.5">
      <h3 className="text-sm text-muted-foreground">{title}</h3>
      {rows.map((r) => (
        <div key={r.class_name} className="flex items-center gap-3 text-sm">
          <span className="w-12 shrink-0 truncate font-medium">{r.class_name}</span>
          <span className="h-2 flex-1 overflow-hidden rounded-r bg-muted"><i className="block h-full rounded-r bg-[#2a78d6] dark:bg-[#3987e5]" style={{ width: `${r.p}%` }} /></span>
          <span className="w-10 text-right font-semibold tabular-nums">{r.p}%</span>
        </div>
      ))}
    </div>
  );
}

/** Oxirgi to'liq kunda eng ko'p va eng kam kelgan sinflar */
export function ClassRanking({ data }: { data: Attendance }) {
  const last = data.days.at(-1);
  const rows = data.classes.map((c) => ({ class_name: c.class_name, p: pct(c.arrived, c.total) }))
    .sort((a, b) => b.p - a.p || a.class_name.localeCompare(b.class_name, "uz", { numeric: true }));
  if (!last || rows.length < 6) return null;
  return (
    <Card>
      <CardContent className="space-y-4 p-4">
        <div>
          <h2 className="font-semibold">Sinflar davomati</h2>
          <p className="text-sm text-muted-foreground">{uzDayText(last.date)}</p>
        </div>
        <div className="grid gap-5 sm:grid-cols-2">
          <ClassBars title="Eng ko'p kelgan" rows={rows.slice(0, 3)} />
          <ClassBars title="Eng kam kelgan" rows={rows.slice(-3).reverse()} />
        </div>
      </CardContent>
    </Card>
  );
}
