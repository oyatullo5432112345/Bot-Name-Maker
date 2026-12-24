import { BolimSarlavha } from "@/components/bolim-sarlavha";
import { useState } from "react";
import { CalendarDays, Medal, Swords, BarChart3, School, Megaphone, Library, type LucideIcon } from "lucide-react";
import { useAuth } from "@/lib/use-auth";
import EventsTab from "./events-tab";
import GoliblarTab from "./winners-tab";
import ZakovatTab from "./zakovat-tab";
import StatsTab from "./stats-tab";
import TumanReyting from "./district-ranking-tab";
import ElonTab from "./announcements-tab";
import SavollarTab from "./savollar-tab";

type Oyna = "tanlovlar" | "zakovat" | "reyting" | "goliblar" | "savollar" | "statistika" | "elon";

const OYNALAR: { id: Oyna; nom: string; icon: LucideIcon; admin?: boolean; xodim?: boolean }[] = [
  { id: "tanlovlar", nom: "Tanlovlar", icon: CalendarDays },
  { id: "zakovat", nom: "Zakovat", icon: Swords },
  { id: "reyting", nom: "Tuman reytingi", icon: School },
  { id: "goliblar", nom: "G'oliblar", icon: Medal },
  { id: "savollar", nom: "Savollar", icon: Library, xodim: true },
  { id: "statistika", nom: "Statistika", icon: BarChart3, admin: true },
  { id: "elon", nom: "E'lonlar", icon: Megaphone, admin: true },
];

export default function OlimpiyadaPage() {
  const { user } = useAuth();
  const isAdmin = user?.role === "admin" || user?.role === "mudir";
  const isXodim = isAdmin || ["director", "zam_direktor", "zavuch", "teacher", "sinf_rahbari", "boshlangich_oqituvchi"].includes(user?.role ?? "");
  const [oyna, setOyna] = useState<Oyna>("tanlovlar");
  const oynalar = OYNALAR.filter((o) => (!o.admin || isAdmin) && (!o.xodim || isXodim));

  return (
    <div className="space-y-5 animate-fade-in-up">
      <BolimSarlavha rasm="olimpiada" nom="Olimpiada" izoh="Tuman olimpiadasi va tanlovlar" />

      <nav aria-label="Olimpiada bo'limlari" className={`grid gap-2 ${isAdmin ? "grid-cols-3 sm:grid-cols-4 lg:grid-cols-7" : isXodim ? "grid-cols-3 sm:grid-cols-5" : "grid-cols-2 sm:grid-cols-4"}`}>
        {oynalar.map(({ id, nom, icon: Icon }) => (
          <button key={id} onClick={() => setOyna(id)} aria-current={oyna === id ? "page" : undefined}
            className={`flex min-h-[68px] min-w-0 flex-col items-center justify-center gap-1 rounded-2xl border px-1 py-2 text-center text-[13px] font-semibold leading-tight transition-colors ${
              oyna === id ? "border-primary bg-primary text-primary-foreground shadow-sm" : "bg-card hover:bg-muted/50"}`}>
            <Icon className={`h-5 w-5 ${oyna === id ? "" : "text-primary"}`} />
            {nom}
          </button>
        ))}
      </nav>

      {oyna === "tanlovlar" && <EventsTab />}
      {oyna === "zakovat" && <ZakovatTab />}
      {oyna === "reyting" && <TumanReyting />}
      {oyna === "goliblar" && <GoliblarTab />}
      {oyna === "savollar" && isXodim && <SavollarTab />}
      {oyna === "statistika" && isAdmin && <StatsTab />}
      {oyna === "elon" && isAdmin && <ElonTab />}
    </div>
  );
}
