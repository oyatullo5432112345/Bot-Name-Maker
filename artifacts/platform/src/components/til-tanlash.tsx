import { useEffect } from "react";
import { useQuery } from "@tanstack/react-query";
import { api } from "@/lib/face";
import { useAuth } from "@/lib/use-auth";
import { tasdiqla } from "@/lib/tasdiq";
import { ruscha, tanlanganTil, tilniTanla } from "@/lib/til";
import { cn } from "@/lib/utils";

/** O'zbekcha yoki ruscha */
export function TilTanlash({ className, oq }: { className?: string; /** To'q fonda */ oq?: boolean }) {
  const hozir = ruscha() ? "ru" : "uz";
  return (
    <div role="group" aria-label="Til" translate="no" className={cn("flex rounded-xl p-1 text-sm font-semibold", oq ? "bg-white/10 text-white" : "bg-muted text-muted-foreground", className)}>
      {([["uz", "O'zbekcha"], ["ru", "Русский"]] as const).map(([t, nom]) => (
        <button key={t} type="button" lang={t} aria-pressed={hozir === t} onClick={() => tilniTanla(t)}
          className={cn("min-h-10 flex-1 rounded-lg px-3 transition-colors", hozir === t && (oq ? "bg-white text-slate-900" : "bg-background text-foreground shadow-sm"))}>{nom}</button>
      ))}
    </div>
  );
}

/** Rus sinf o'quvchisi va rus sinfi bor maktab xodimlariga menyuda ko'rinadi. Birinchi marta o'zi so'raydi */
export function MenyuTili() {
  const { user } = useAuth();
  const { data } = useQuery<{ rus: boolean }>({ queryKey: ["til", user?.login], queryFn: () => api("/til"), enabled: !!user, staleTime: Infinity });
  useEffect(() => {
    if (!data?.rus || user?.role !== "student" || tanlanganTil()) return;
    void tasdiqla({ savol: "Перейти на русский язык?", matn: "Приложение будет на русском. Язык можно поменять в меню.", tugma: "Да, на русском", xavfsiz: true }).then((ha) => tilniTanla(ha ? "ru" : "uz"));
  }, [data?.rus, user?.role]);
  return data?.rus || ruscha() ? <TilTanlash /> : null;
}
