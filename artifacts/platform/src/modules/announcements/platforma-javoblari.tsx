// Admin uchun: platforma o'zi javob bergan savollar, javobsiz qolganlari va adminga o'tganlari
import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { Loader2 } from "lucide-react";
import { Tanlov } from "@/components/forma";
import { api } from "@/lib/face";
import { ROLE_LABELS, formatTime } from "./support-umumiy";

interface Savol { id: string; user_name: string; user_role: string; savol: string; javob: string; mavzu: string; adminga: boolean; vaqt: string }
type Holat = "" | "topilmadi" | "adminga";

export function PlatformaJavoblari() {
  const [holat, setHolat] = useState<Holat>("");
  const { data, error } = useQuery<{ savollar: Savol[]; soni: Record<"jami" | "topilmadi" | "adminga", number> }, Error>({
    queryKey: ["support-avto", holat], queryFn: () => api(`/support/avto?holat=${holat}`), refetchInterval: 30_000, retry: false, placeholderData: (o) => o,
  });
  if (error) return <p role="alert" className="text-destructive">{error.message}</p>;
  if (!data) return <Loader2 className="mx-auto my-16 h-7 w-7 animate-spin text-muted-foreground" />;
  return (
    <div className="space-y-4 pb-6">
      <Tanlov nom="Holati" qiymat={holat} tanla={(v: Holat) => setHolat(v)}
        variantlar={[["", `Hammasi (${data.soni.jami})`], ["topilmadi", `Javob topilmadi (${data.soni.topilmadi})`], ["adminga", `Adminga o'tdi (${data.soni.adminga})`]]} />
      {!data.savollar.length ? <p className="rounded-2xl border bg-card p-4 text-muted-foreground">Oxirgi 30 kunda bunday savol yo'q.</p> : (
        <ul className="divide-y rounded-2xl border bg-card px-4">
          {data.savollar.map((s) => (
            <li key={s.id} className="py-3">
              <div className="flex items-baseline justify-between gap-3 text-sm text-muted-foreground">
                <span className="min-w-0 break-words">{s.user_name}, <span>{ROLE_LABELS[s.user_role] ?? s.user_role}</span></span><span className="shrink-0 tabular-nums">{formatTime(s.vaqt)}</span>
              </div>
              <p className="mt-1 whitespace-pre-wrap break-words font-semibold">{s.savol}</p>
              {s.mavzu === "topilmadi" ? <p className="mt-1 text-sm font-medium text-amber-700 dark:text-amber-300">Javob topilmadi</p>
                : <p className="mt-1 whitespace-pre-wrap break-words text-sm text-muted-foreground">{s.javob}</p>}
              {s.adminga && <p className="mt-1 text-sm font-medium text-primary">Adminga o'tdi</p>}
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
