import { BolimSarlavha } from "@/components/bolim-sarlavha";
import { useState } from "react";
import { CalendarDays, Medal, Swords, BarChart3, School, Megaphone, LayoutGrid } from "lucide-react";
import { useAuth } from "@/lib/use-auth";
import EventsTab from "./events-tab";
import GoliblarTab from "./winners-tab";
import ZakovatTab from "./zakovat-tab";
import StatsTab from "./stats-tab";
import TumanReyting from "./district-ranking-tab";
import ElonTab from "./announcements-tab";

type Section = "tanlovlar" | "reyting" | "boshqaruv";
type SubTab = "tanlovlar" | "zakovat" | "reyting" | "goliblar" | "statistika" | "elon";

interface SubTabDef { id: SubTab; label: string; icon: React.ReactNode; }
interface SectionDef { id: Section; label: string; icon: React.ReactNode; adminOnly?: boolean; subs: SubTabDef[]; }

const SECTIONS: SectionDef[] = [
  {
    id: "tanlovlar", label: "Tanlovlar", icon: <CalendarDays className="w-4 h-4" />,
    subs: [
      { id: "tanlovlar", label: "Tanlovlar", icon: <CalendarDays className="w-3.5 h-3.5" /> },
      { id: "zakovat", label: "Zakovat", icon: <Swords className="w-3.5 h-3.5" /> },
    ],
  },
  {
    id: "reyting", label: "Reyting", icon: <School className="w-4 h-4" />,
    subs: [
      { id: "reyting", label: "Tuman reytingi", icon: <School className="w-3.5 h-3.5" /> },
      { id: "goliblar", label: "G'oliblar zali", icon: <Medal className="w-3.5 h-3.5" /> },
    ],
  },
  {
    id: "boshqaruv", label: "Boshqaruv", icon: <LayoutGrid className="w-4 h-4" />, adminOnly: true,
    subs: [
      { id: "statistika", label: "Statistika", icon: <BarChart3 className="w-3.5 h-3.5" /> },
      { id: "elon", label: "E'lonlar", icon: <Megaphone className="w-3.5 h-3.5" /> },
    ],
  },
];

const DEFAULT_SUB: Record<Section, SubTab> = {
  tanlovlar: "tanlovlar",
  reyting: "reyting",
  boshqaruv: "statistika",
};

export default function OlimpiyadaPage() {
  const { user } = useAuth();
  const isAdmin = user?.role === "admin" || user?.role === "mudir";
  const [section, setSection] = useState<Section>("tanlovlar");
  const [sub, setSub] = useState<SubTab>("tanlovlar");

  const visibleSections = SECTIONS.filter(s => !s.adminOnly || isAdmin);
  const current = visibleSections.find(s => s.id === section) ?? visibleSections[0]!;

  function pickSection(id: Section) {
    setSection(id);
    setSub(DEFAULT_SUB[id]);
  }

  return (
    <div className="space-y-5 animate-fade-in-up">
      {/* Header */}
      <BolimSarlavha rasm="olimpiada" nom="Olimpiada" izoh="Tuman olimpiadasi va tanlovlar" />

      {/* Section switcher */}
      <div className="grid gap-2" style={{ gridTemplateColumns: `repeat(${visibleSections.length}, minmax(0, 1fr))` }}>
        {visibleSections.map(s => {
          const active = s.id === current.id;
          return (
            <button
              key={s.id}
              onClick={() => pickSection(s.id)}
              className={`flex items-center justify-center gap-2 rounded-xl border px-3 py-2.5 text-sm font-semibold transition-colors ${
                active
                  ? "bg-primary text-primary-foreground border-primary shadow-sm"
                  : "bg-card text-muted-foreground hover:text-foreground hover:bg-muted/50"
              }`}
            >
              {s.icon}
              <span className="truncate">{s.label}</span>
            </button>
          );
        })}
      </div>

      {/* Sub-tabs (only when section has more than one) */}
      {current.subs.length > 1 && (
        <div className="flex gap-1.5 overflow-x-auto pb-1">
          {current.subs.map(t => (
            <button
              key={t.id}
              onClick={() => setSub(t.id)}
              className={`flex items-center gap-1.5 whitespace-nowrap rounded-full px-3.5 py-1.5 text-xs font-medium transition-colors ${
                sub === t.id
                  ? "bg-foreground text-background"
                  : "bg-muted text-muted-foreground hover:text-foreground"
              }`}
            >
              {t.icon}
              {t.label}
            </button>
          ))}
        </div>
      )}

      {/* Content */}
      {sub === "tanlovlar" && <EventsTab />}
      {sub === "zakovat" && <ZakovatTab />}
      {sub === "reyting" && <TumanReyting />}
      {sub === "goliblar" && <GoliblarTab />}
      {sub === "statistika" && isAdmin && <StatsTab />}
      {sub === "elon" && isAdmin && <ElonTab />}
    </div>
  );
}
