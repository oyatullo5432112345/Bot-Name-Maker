// Bitta maktab kartasi: holati, sonlari, ichiga kirish tugmalari va "Boshqarish" menyusi.
import {
  CalendarDays, CalendarOff, Camera, ChevronRight, DoorOpen, Loader2, MapPin, Cctv, Pencil, ScanFace, School as SchoolIcon,
  SlidersHorizontal, Tablet, TabletSmartphone, Trash2, UserRound, Users, type LucideIcon,
} from "lucide-react";
import type { ReactNode } from "react";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu, DropdownMenuCheckboxItem, DropdownMenuContent, DropdownMenuItem, DropdownMenuSeparator, DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { JonliQator, type JonliMaktab } from "@/modules/faceid/watch/jonli-qator";
import { son, type School } from "./school-types";

export interface SchoolActions {
  enter: (path: string) => void;
  edit: () => void; surat: () => void; director: () => void;
  toggleActive: () => void; toggleSmena: () => void; turniket: () => void; kamera: () => void; joy: () => void; remove: () => void;
}

const DOORS: [string, LucideIcon, string][] = [
  ["/classes", SchoolIcon, "Sinflar"],
  ["/staff", Users, "Xodimlar"],
  ["/faceid", ScanFace, "Face ID"],
  ["/dars-jadvali", CalendarDays, "Jadval"],
];

const TONE = {
  amber: "bg-amber-500/15 text-amber-700 dark:text-amber-300",
  green: "bg-emerald-500/15 text-emerald-700 dark:text-emerald-300",
  gray: "bg-muted text-muted-foreground",
};
export function Tag({ tone, icon: Icon, children }: { tone: keyof typeof TONE; icon?: LucideIcon; children: ReactNode }) {
  return <span className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-xs font-medium ${TONE[tone]}`}>{Icon && <Icon className="h-3 w-3" />}{children}</span>;
}

export function QurilmaBelgilari({ turniket_bor, planshet_bor }: { turniket_bor?: boolean; planshet_bor?: boolean }) {
  return (
    <>
      {turniket_bor && <Tag tone="green" icon={DoorOpen}>Turniket bor</Tag>}
      {planshet_bor && <Tag tone="green" icon={Tablet}>Planshet bor</Tag>}
      {!turniket_bor && !planshet_bor && <Tag tone="gray">Qurilma yo'q</Tag>}
    </>
  );
}

export function SchoolCard({ s, busy, on, kiosklar }: { s: School; busy: boolean; on: SchoolActions; kiosklar: JonliMaktab["kiosklar"] | undefined }) {
  return (
    <article className={`min-w-0 rounded-2xl border bg-card p-4 ${s.is_active ? "" : "border-dashed"}`}>
      <div className="flex items-start gap-3">
        <button type="button" onClick={() => on.enter("/dashboard")} disabled={busy} className="flex min-w-0 flex-1 items-start gap-3 text-left cursor-pointer">
          <span className="grid h-12 w-12 shrink-0 place-items-center rounded-xl bg-primary/15 text-lg font-bold text-primary">
            {busy ? <Loader2 className="h-5 w-5 animate-spin" /> : s.id}
          </span>
          <span className="min-w-0 flex-1">
            <span className="flex items-center gap-1 text-lg font-semibold leading-tight">
              <span className="truncate">{s.nom}</span><ChevronRight className="h-4 w-4 shrink-0 text-muted-foreground" />
            </span>
            <span className="block truncate text-sm text-muted-foreground">{s.direktor || s.manzil || `${s.tuman} tumani`}</span>
          </span>
        </button>
        <DropdownMenu modal={false}>
          <DropdownMenuTrigger asChild>
            <Button variant="outline" size="sm" disabled={busy} className="h-10 shrink-0" aria-label={`${s.nom}: boshqarish`}>
              <SlidersHorizontal className="h-4 w-4" /><span className="hidden min-[400px]:inline min-[600px]:hidden xl:inline">Boshqarish</span>
            </Button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end" className="w-60 [&>*]:min-h-11">
            <DropdownMenuItem onSelect={on.edit}><Pencil /> Ma'lumotini tahrirlash</DropdownMenuItem>
            <DropdownMenuItem onSelect={on.surat}><Camera /> Maktab surati</DropdownMenuItem>
            <DropdownMenuItem onSelect={on.director}><UserRound /> Direktor</DropdownMenuItem>
            <DropdownMenuItem onSelect={on.turniket}><TabletSmartphone /> Qurilmalar</DropdownMenuItem>
            <DropdownMenuItem onSelect={on.kamera}><Cctv /> Kuzatuv kameralari</DropdownMenuItem>
            <DropdownMenuItem onSelect={on.joy}><MapPin /> Joylashuvi</DropdownMenuItem>
            <DropdownMenuSeparator className="!min-h-0" />
            <DropdownMenuCheckboxItem checked={!!s.ikki_smena} onCheckedChange={on.toggleSmena}>Ikki smenali</DropdownMenuCheckboxItem>
            <DropdownMenuCheckboxItem checked={s.is_active} onCheckedChange={on.toggleActive}>Kirish sahifasida ko'rinadi</DropdownMenuCheckboxItem>
            {s.id !== 3 && (
              <>
                <DropdownMenuSeparator className="!min-h-0" />
                <DropdownMenuItem onSelect={on.remove} className="text-destructive focus:text-destructive"><Trash2 /> Arxivga o'tkazish</DropdownMenuItem>
              </>
            )}
          </DropdownMenuContent>
        </DropdownMenu>
      </div>

      <p className="mt-3 flex flex-wrap gap-x-4 gap-y-1 text-sm text-muted-foreground">
        {([["o'quvchi", s.counts.oquvchi], ["xodim", s.counts.xodim], ["sinf", s.counts.sinf], ["Face ID qurilma", s.faceid_soni], ["kamera", s.kamera_soni]] as const).map(([k, v]) => (
          <span key={k}><b className="text-lg font-bold tabular-nums text-foreground">{son(v)}</b> {k}</span>
        ))}
      </p>

      <div className="mt-2 flex flex-wrap gap-1.5">
        {!s.is_active && <Tag tone="gray">Kirish sahifasida yashirilgan</Tag>}
        {s.tatil && <Tag tone="amber" icon={CalendarOff}>Bugun ta'til</Tag>}
        <Tag tone="gray">{s.ikki_smena ? 2 : 1} smena</Tag>
        <QurilmaBelgilari {...s} />
      </div>

      <div className="mt-3 border-t pt-3"><JonliQator school={s} kiosklar={kiosklar} /></div>
      <div className="mt-3 grid grid-cols-4 gap-2">
        {DOORS.map(([path, Icon, label]) => (
          <button key={path} type="button" onClick={() => on.enter(path)} disabled={busy}
            className="flex min-h-14 min-w-0 flex-col items-center justify-center gap-1 rounded-xl bg-primary/10 text-xs font-medium text-primary transition-colors hover:bg-primary/20 cursor-pointer disabled:opacity-50">
            <Icon className="h-5 w-5" /> {label}
          </button>
        ))}
      </div>
    </article>
  );
}
