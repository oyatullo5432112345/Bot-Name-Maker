// Kioskdagi yagona holat matni: nima qilish kerak yoki natija (tanildi, tanilmadi).
import { CheckCircle2, Clock, DoorOpen, UserX, type LucideIcon } from "lucide-react";
import type { Toast, ToastKind } from "./kiosk-model";

export type Hint = "idle" | "closer" | "scan";
/** Kadrdagi hamma yuzning natijasi bir xil bo'lsa */
export type Settled = "ok" | "reject" | null;

const HINTS: Record<Hint, string> = { idle: "Yuzingizni kameraga qarating", closer: "Yaqinroq keling", scan: "Aniqlanmoqda…" };

const CARD = "rounded-2xl border-2 bg-[#0B1020]/90 px-5 text-center text-white backdrop-blur";

const LOOK: Record<ToastKind, { icon: LucideIcon; border: string; color: string; text: (t: Toast) => string }> = {
  in: { icon: CheckCircle2, border: "border-emerald-400", color: "text-emerald-300", text: (t) => `Keldi ${t.time}` },
  late: { icon: Clock, border: "border-amber-400", color: "text-amber-300", text: (t) => `Kech keldi ${t.time}` },
  out: { icon: DoorOpen, border: "border-sky-400", color: "text-sky-300", text: (t) => `Ketdi ${t.time}` },
  early: { icon: DoorOpen, border: "border-amber-400", color: "text-amber-300", text: (t) => `Erta ketdi ${t.time}${t.end ? ` (darslar ${t.end} gacha)` : ""}` },
  already_in: { icon: CheckCircle2, border: "border-white/20", color: "text-slate-200", text: (t) => `Bugun kelgan ${t.time}` },
  already_out: { icon: DoorOpen, border: "border-white/20", color: "text-slate-200", text: (t) => `Bugun ketgan ${t.time}` },
  unknown: { icon: UserX, border: "border-red-400", color: "text-red-200", text: () => "Navbatchiga murojaat qiling" },
};

function Result({ t, small, diag }: { t: Toast; small: boolean; diag: boolean }) {
  const { icon: Icon, border, color, text } = LOOK[t.kind];
  return (
    <div className={`${CARD} ${border} ${small ? "py-2.5" : "py-4 sm:py-6"}`}>
      <div className={`flex items-center justify-center gap-2 font-bold ${small ? "text-lg sm:text-2xl" : "text-2xl sm:text-4xl"}`}>
        <Icon className={`shrink-0 ${color} ${small ? "w-5 h-5" : "w-7 h-7 sm:w-9 sm:h-9"}`} />
        <span className="min-w-0 break-words">{t.kind === "unknown" ? "Tanilmadi" : t.name}</span>
      </div>
      <div className={`mt-1 ${color} ${small ? "text-sm sm:text-lg" : "text-lg sm:text-2xl"}`}>
        {t.cls && `${t.cls} · `}{text(t)}{diag && t.pct != null && ` · Ishonch: ${t.pct}%`}
      </div>
    </div>
  );
}

export function KioskStatus({ toasts, hint, settled, diag }: { toasts: Toast[]; hint: Hint; settled: Settled; diag: boolean }) {
  const text = hint !== "scan" || !settled ? HINTS[hint] : settled === "ok" ? "Tanildi" : "Tanilmadi";
  const border = hint !== "scan" || !settled ? "border-white/20" : settled === "ok" ? "border-emerald-400" : "border-red-400";
  return (
    <div role="status" aria-live="polite">
      {toasts.length === 0
        ? <div className={`${CARD} ${border} py-4 text-xl font-semibold sm:py-6 sm:text-3xl`}>{text}</div>
        : <div className={toasts.length > 1 ? "grid gap-2 sm:grid-cols-2" : ""}>
            {toasts.map((t) => <Result key={t.id} t={t} small={toasts.length > 1} diag={diag} />)}
          </div>}
    </div>
  );
}
