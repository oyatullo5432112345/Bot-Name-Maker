import type { ReactNode } from "react";
import { ChevronDown } from "lucide-react";

/** Kam ishlatiladigan bo'lim: bosilganda ochiladi */
export function Fold({ icon, title, hint, danger, children }: { icon: ReactNode; title: string; hint: string; danger?: boolean; children: ReactNode }) {
  return (
    <details className={`group rounded-xl border bg-card ${danger ? "border-destructive/30" : ""}`}>
      <summary className="flex cursor-pointer list-none items-center gap-3 p-4 [&::-webkit-details-marker]:hidden">
        <span className={danger ? "text-destructive" : "text-primary"}>{icon}</span>
        <span className="min-w-0 flex-1">
          <span className="block font-semibold">{title}</span>
          <span className="block text-sm text-muted-foreground">{hint}</span>
        </span>
        <ChevronDown className="h-5 w-5 shrink-0 text-muted-foreground transition-transform group-open:rotate-180" />
      </summary>
      <div className="border-t p-4">{children}</div>
    </details>
  );
}
