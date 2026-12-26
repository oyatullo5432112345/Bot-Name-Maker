// Telefonda ekran pastidagi qator: har rol eng ko'p ochadigan bo'limlar.
// Bu yerdagi bo'limlar bosh sahifa tugmalarida (modules/dashboard/bolim-tugmalar.tsx) takrorlanmaydi.
import { Link } from "wouter";
import { Activity, BookOpen, CalendarDays, ClipboardCheck, ClipboardList, Gamepad2, GraduationCap, Megaphone, NotebookPen, Trophy, type LucideIcon } from "lucide-react";

type Tugma = [href: string, icon: LucideIcon, nom: string];

const T = {
  jadval: ["/dars-jadvali", CalendarDays, "Jadval"],
  baho: ["/baholash", ClipboardList, "Kundalik"],
  vazifa: ["/uy-vazifa", NotebookPen, "Vazifa"],
  oyin: ["/intellektual", Gamepad2, "O'yinlar"],
  elon: ["/announcements", Megaphone, "E'lonlar"],
  oquvchi: ["/students", GraduationCap, "O'quvchilar"],
  monitoring: ["/monitoring", ClipboardCheck, "Monitoring"],
  faollik: ["/analytics", Activity, "Faollik"],
  olimpiada: ["/olimpiada", Trophy, "Olimpiada"],
  kutubxona: ["/kutubxona", BookOpen, "Kutubxona"],
} satisfies Record<string, Tugma>;

// Tor joyga sig'adigan ruscha nomlar, qolganlari lug'atdan
const QISQA_RU: Record<string, string> = { "Jadval": "Уроки", "E'lonlar": "Новости", "Monitoring": "Тесты", "Faollik": "Актив", "Kundalik": "Kundalik" };

function tugmalar(role: string): Tugma[] {
  switch (role) {
    case "student": return [T.jadval, T.baho, T.vazifa, T.oyin, T.elon];
    case "teacher": return [T.jadval, T.baho, T.vazifa, T.elon];
    case "sinf_rahbari":
    case "boshlangich_oqituvchi": return [T.oquvchi, T.jadval, T.baho, T.vazifa, T.elon];
    case "director":
    case "zam_direktor":
    case "zavuch": return [T.jadval, T.baho, T.monitoring, T.faollik, T.elon];
    case "admin": return [T.baho, T.monitoring, T.faollik, T.olimpiada, T.elon];
    case "mudir": return [T.olimpiada];
    default: return [T.kutubxona, T.jadval, T.elon];
  }
}

export function PastkiQator({ role, faol, elon }: { role: string; faol: (href: string) => boolean; /** O'qilmagan e'lonlar soni */ elon: number }) {
  if (role === "tuman_rahbari") return null; // hamma narsasi bosh sahifada
  return (
    <nav aria-label="Asosiy bo'limlar" className="fixed inset-x-0 bottom-0 z-30 border-t bg-background pb-[env(safe-area-inset-bottom)] shadow-[0_-6px_20px_-10px_rgba(0,0,0,.5)] min-[600px]:hidden">
      <ul className="mx-auto grid max-w-xl auto-cols-fr grid-flow-col px-1 py-1.5">
        {tugmalar(role).map(([href, Icon, nom]) => {
          const tanlangan = faol(href);
          return (
            <li key={href} className="min-w-0">
              <Link href={href} aria-current={tanlangan ? "page" : undefined}
                onClick={() => { if (href === "/announcements") localStorage.setItem("announcements_last_seen", String(Date.now())); }}
                className={`flex h-[3.25rem] flex-col items-center justify-center gap-0.5 rounded-xl transition active:scale-95 ${tanlangan ? "text-primary" : "text-muted-foreground"}`}>
                <span className={`relative grid h-7 w-12 place-items-center rounded-full ${tanlangan ? "bg-primary/20" : ""}`}>
                  <Icon className="h-[1.375rem] w-[1.375rem]" />
                  {href === "/announcements" && elon > 0 && (
                    <span className="absolute -top-0.5 right-0.5 grid h-4 min-w-4 place-items-center rounded-full bg-red-600 px-1 text-[10px] font-bold text-white">{elon > 9 ? "9+" : elon}</span>
                  )}
                </span>
                <span data-ru={QISQA_RU[nom]} className={`max-w-full truncate text-[11px] leading-tight min-[360px]:text-xs ${tanlangan ? "font-bold" : "font-medium"}`}>{nom}</span>
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
