// Vaqt yoki sana maydoni: qiymat o'zbekcha va 24 soatlik ko'rinadi, bosilganda qurilmaning o'z tanlagichi ochiladi.
import { Calendar, Clock } from "lucide-react";
import { uzDayText } from "@/lib/uz-date";

interface Props { tur: "time" | "date"; nom: string; qiymat: string; yoz: (v: string) => void; bosh?: string; className?: string }

export function TanlovMaydoni({ tur, nom, qiymat, yoz, bosh = "—", className = "" }: Props) {
  const Belgi = tur === "time" ? Clock : Calendar;
  const matn = !qiymat ? bosh : tur === "time" ? qiymat : uzDayText(qiymat).split(",")[0];
  return (
    <label className={`relative flex h-11 min-w-0 cursor-pointer items-center justify-center gap-2 rounded-xl border bg-background px-3 focus-within:ring-2 focus-within:ring-ring hover:border-primary/60 ${className}`}>
      <Belgi className="h-4 w-4 shrink-0 text-muted-foreground" />
      <span className={`truncate tabular-nums ${qiymat ? "text-base font-semibold" : "text-sm text-muted-foreground"}`}>{matn}</span>
      <input type={tur} aria-label={nom} value={qiymat} onChange={(e) => yoz(e.target.value)}
        onClick={(e) => { try { e.currentTarget.showPicker(); } catch { /* eski brauzer: o'zi ochadi */ } }}
        className="absolute inset-0 h-full w-full cursor-pointer opacity-0" />
    </label>
  );
}
