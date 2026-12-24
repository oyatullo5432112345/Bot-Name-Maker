// Kioskdagi natija kartalari: keldi, kechikdi, ketdi, tanilmadi.
import { CheckCircle2, Clock, DoorOpen, ScanFace, UserX } from "lucide-react";
import type { Toast, ToastKind } from "./kiosk-model";

function toastStyle(k: ToastKind): { card: string; head: string; title: (t: Toast) => string } {
  switch (k) {
    case "in":
      return { card: "bg-emerald-500/25 border-emerald-400/60", head: "text-emerald-300", title: () => "KELDI · Xush kelibsiz!" };
    case "late":
      return { card: "bg-amber-500/25 border-amber-400/60", head: "text-amber-200", title: () => "KELDI · Kechikdingiz" };
    case "out":
      return { card: "bg-sky-500/25 border-sky-400/60", head: "text-sky-300", title: () => "KETDI · Yaxshi boring!" };
    case "early":
      return {
        card: "bg-amber-500/25 border-amber-400/60",
        head: "text-amber-200",
        title: (t) => `KETDI · Erta${t.end ? ` (darslar ${t.end} da tugaydi)` : ""}`,
      };
    case "already_in":
      return { card: "bg-[#0D1430]/80 border-white/15", head: "text-slate-300", title: (t) => `Bugun keldi · ${t.time}` };
    case "already_out":
      return { card: "bg-[#0D1430]/80 border-white/15", head: "text-slate-300", title: (t) => `Ketgan · ${t.time}` };
    default:
      return { card: "bg-red-500/20 border-red-400/50", head: "text-red-200", title: () => "Tanilmadi" };
  }
}

function ToastIcon({ k, className }: { k: ToastKind; className: string }) {
  if (k === "in") return <CheckCircle2 className={className} />;
  if (k === "late") return <Clock className={className} />;
  if (k === "out" || k === "early") return <DoorOpen className={className} />;
  if (k === "unknown") return <UserX className={className} />;
  return <ScanFace className={className} />;
}

export function ToastCard({ t, compact }: { t: Toast; compact: boolean }) {
  const s = toastStyle(t.kind);
  const already = t.kind === "already_in" || t.kind === "already_out";
  if (compact) {
    return (
      <div className={`rounded-2xl border px-4 py-3 backdrop-blur flex items-center gap-3 animate-in fade-in slide-in-from-bottom-2 duration-150 ${s.card}`}>
        <ToastIcon k={t.kind} className={`w-7 h-7 shrink-0 ${s.head}`} />
        <div className="min-w-0 flex-1">
          <div className="text-xl sm:text-2xl font-bold truncate">{t.kind === "unknown" ? "Tanilmadi" : t.name}</div>
          <div className={`text-sm sm:text-base truncate ${s.head}`}>
            {t.kind === "unknown" ? "To'g'ri qarang yoki navbatchiga murojaat qiling" : already ? `${t.cls} · ${s.title(t)}` : `${s.title(t)} · ${t.cls} · ${t.time}${t.pct != null ? ` · ${t.pct}%` : ""}`}
          </div>
        </div>
      </div>
    );
  }
  return (
    <div className={`rounded-3xl border px-6 py-5 sm:py-7 text-center backdrop-blur animate-in fade-in zoom-in-95 duration-150 ${s.card}`}>
      {t.kind === "unknown" ? (
        <>
          <div className="text-2xl sm:text-3xl font-bold text-red-200">Tanilmadi</div>
          <div className="mt-1 text-sm sm:text-lg text-slate-300">To'g'ri qarang yoki navbatchi o'qituvchiga murojaat qiling</div>
        </>
      ) : already ? (
        <>
          <div className="text-2xl sm:text-4xl font-bold">{t.name}</div>
          <div className="mt-1 text-base sm:text-xl text-slate-300">{t.cls} · {s.title(t)}</div>
        </>
      ) : (
        <>
          <div className={`flex items-center justify-center gap-3 ${s.head}`}>
            <ToastIcon k={t.kind} className="w-8 h-8" />
            <span className="text-lg sm:text-2xl font-semibold">{s.title(t)}</span>
          </div>
          <div className="mt-2 text-3xl sm:text-5xl font-bold">{t.name}</div>
          <div className="mt-2 text-lg sm:text-2xl text-slate-200">{t.cls} · {t.time}{t.pct != null ? ` · Ishonch: ${t.pct}%` : ""}</div>
        </>
      )}
    </div>
  );
}

