// Dars jadvalining umumiy qismlari: hafta kunlari qatori va bitta dars
import type { ReactNode } from "react";
import { DAYS } from "./timetable-shared";

const QISQA: Record<number, string> = { 1: "Du", 2: "Se", 3: "Cho", 4: "Pay", 5: "Ju", 6: "Sha" };

export function KunTanlash({ kun, tanla }: { kun: number; tanla: (kun: number) => void }) {
  const bugun = new Date().getDay();
  return (
    <div className="grid grid-cols-6 gap-1.5">
      {DAYS.map(({ id, name }) => (
        <button key={id} type="button" aria-label={name} aria-pressed={kun === id} onClick={() => tanla(id)}
          className={`min-h-11 rounded-xl text-sm font-semibold transition-colors ${kun === id ? "bg-blue-600 text-white shadow-[0_3px_0_#1e3a8a]" : "bg-muted text-muted-foreground hover:text-foreground"} ${id === bugun && kun !== id ? "ring-1 ring-blue-500" : ""}`}>
          <span className="lg:hidden">{QISQA[id]}</span><span className="hidden lg:inline">{name}</span>
        </button>
      ))}
    </div>
  );
}

export function DarsQatori({ raqam, fan, izoh, hozir, children }: {
  raqam: number; fan: string; izoh: ReactNode;
  /** Shu dars hozir ketyapti */
  hozir?: boolean; children?: ReactNode;
}) {
  return (
    <div className={`flex items-center gap-3 rounded-2xl p-2 ${hozir ? "bg-blue-500/10 ring-2 ring-blue-500" : ""}`}>
      <span aria-label={`${raqam}-dars`} className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-blue-500/15 text-lg font-bold tabular-nums text-blue-700 dark:text-blue-300">{raqam}</span>
      <div className="min-w-0 flex-1">
        <p className="break-words font-medium">{fan}{hozir && <span className="ml-2 rounded-full bg-blue-600 px-2 py-0.5 text-xs font-semibold text-white">hozir</span>}</p>
        <p className="text-sm text-muted-foreground">{izoh}</p>
      </div>
      {children}
    </div>
  );
}
