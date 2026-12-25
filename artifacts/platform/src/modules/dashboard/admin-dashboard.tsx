// Rahbariyat bosh sahifasi: asosiy sonlar, e'tibor kerak bo'lgan ishlar, davomat, tezkor amallar.
import type { ReactNode } from "react";
import { Link } from "wouter";
import { useQuery } from "@tanstack/react-query";
import { getGetDashboardStatsQueryKey, useGetDashboardStats } from "@workspace/api-client-react";
import {
  CheckCircle2, ChevronRight, ClipboardCheck, DoorOpen, FileSpreadsheet, KeyRound, Loader2,
  Megaphone, ScanFace, UserPlus, UserX, type LucideIcon,
} from "lucide-react";
import { Card, CardContent } from "@/components/ui/card";
import { bolimRasmi } from "@/components/bolim-sarlavha";
import { api } from "@/lib/face";
import { AttendanceCard, ClassRanking, type Attendance } from "./attendance-card";

interface Overview {
  students: number; with_face: number; teachers: number; registered: number;
  classes_without_teacher: number; pending_exits: number; attendance: Attendance | null;
}

function Son({ href, rasm, label, value }: { href: string; rasm: string; label: string; value: number }) {
  return (
    <Link href={href} className="flex min-w-0 flex-col items-center py-1 text-center transition hover:opacity-80 sm:flex-row sm:justify-center sm:gap-3 sm:text-left">
      <img src={bolimRasmi(rasm)} alt="" width={48} height={48} className="h-12 w-12 object-contain" />
      <span className="min-w-0">
        <span className="block text-2xl font-extrabold leading-tight tabular-nums sm:text-3xl">{value.toLocaleString("ru-RU")}</span>
        <span className="block truncate text-[13px] text-muted-foreground">{label}</span>
      </span>
    </Link>
  );
}

/** Nechta odamdan nechtasi tayyor */
function Ulush({ href, nom, bor, jami }: { href: string; nom: string; bor: number; jami: number }) {
  return (
    <Link href={href} className="block py-1">
      <span className="flex justify-between gap-3 text-sm"><span className="text-muted-foreground">{nom}</span><b className="shrink-0 tabular-nums">{bor} / {jami}</b></span>
      <span className="mt-1.5 block h-2 overflow-hidden rounded-full bg-muted"><i className="block h-full rounded-full bg-primary" style={{ width: `${jami ? Math.min(100, (bor / jami) * 100) : 0}%` }} /></span>
    </Link>
  );
}

function Todo({ href, icon: Icon, count, children }: { href: string; icon: LucideIcon; count: number; children: ReactNode }) {
  return (
    <Link href={href} className="flex min-h-12 items-center gap-3 py-2.5">
      <Icon className="h-5 w-5 shrink-0 text-amber-600 dark:text-amber-400" />
      <span className="min-w-0 flex-1 text-sm"><b className="tabular-nums">{count}</b> {children}</span>
      <ChevronRight className="h-4 w-4 shrink-0 text-muted-foreground" />
    </Link>
  );
}

const ACTIONS: [string, LucideIcon, string][] = [
  ["/faceid/hisobot", FileSpreadsheet, "Kunlik hisobot"],
  ["/faceid/today", ClipboardCheck, "Davomatni to'g'rilash"],
  ["/announcements", Megaphone, "E'lon yozish"],
  ["/staff/new", UserPlus, "Xodim qo'shish"],
];

export function AdminDashboard() {
  const { data: stats, isLoading, isError, refetch } = useGetDashboardStats({
    query: { queryKey: getGetDashboardStatsQueryKey(), retry: 2 },
  });
  const { data: more } = useQuery<Overview>({
    queryKey: ["dashboard-overview"],
    queryFn: () => api<Overview>("/dashboard/overview"),
    staleTime: 60_000,
  });

  if (isLoading) return <div className="flex justify-center py-12"><Loader2 className="w-8 h-8 animate-spin text-primary" /></div>;
  if (isError || !stats) return (
    <div className="flex flex-col items-center py-12 gap-4 text-muted-foreground">
      <p>Statistikani yuklashda xatolik yuz berdi.</p>
      <button onClick={() => refetch()} className="text-primary underline text-sm">Qayta urinish</button>
    </div>
  );

  const noFace = more ? Math.max(0, more.students - more.with_face) : 0;
  const unregistered = more ? more.teachers - more.registered : 0;
  const calm = more && !noFace && !unregistered && !more.classes_without_teacher && !more.pending_exits;

  return (
    <div className="space-y-4">
      <Card>
        <CardContent className="p-4">
          <div className="grid grid-cols-3 divide-x">
            <Son href="/students" rasm="oquvchi" label="O'quvchi" value={stats.total_students} />
            <Son href="/classes" rasm="sinflar" label="Sinf" value={stats.total_classes} />
            <Son href="/staff" rasm="xodim" label="Xodim" value={stats.total_staff} />
          </div>
          {more && (
            <div className="mt-3 grid gap-x-8 gap-y-2 border-t pt-3 sm:grid-cols-2">
              <Ulush href="/faceid/enroll" nom="Yuzi olingan o'quvchilar" bor={more.with_face} jami={more.students} />
              <Ulush href="/staff" nom="Parol yaratgan xodimlar" bor={more.registered} jami={more.teachers} />
            </div>
          )}
        </CardContent>
      </Card>

      {more && (
        <Card>
          <CardContent className="p-4 pb-2">
            <h2 className="font-semibold">E'tibor kerak</h2>
            {calm ? (
              <p className="flex items-center gap-2 py-3 text-sm text-muted-foreground"><CheckCircle2 className="h-5 w-5 text-emerald-500" /> Hammasi joyida</p>
            ) : (
              <div className="mt-1 divide-y">
                {more.pending_exits > 0 && <Todo href="/faceid/sorov" icon={DoorOpen} count={more.pending_exits}>ta ketish so'rovi javob kutyapti</Todo>}
                {noFace > 0 && <Todo href="/faceid/enroll" icon={ScanFace} count={noFace}>o'quvchining yuzi hali olinmagan</Todo>}
                {unregistered > 0 && <Todo href="/staff" icon={KeyRound} count={unregistered}>xodim hali o'z parolini yaratmagan</Todo>}
                {more.classes_without_teacher > 0 && <Todo href="/classes" icon={UserX} count={more.classes_without_teacher}>ta sinfga rahbar biriktirilmagan</Todo>}
              </div>
            )}
          </CardContent>
        </Card>
      )}

      {more?.attendance && <AttendanceCard data={more.attendance} students={more.students} />}
      {more?.attendance && <ClassRanking data={more.attendance} />}

      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        {ACTIONS.map(([href, Icon, label]) => (
          <Link key={href} href={href} className="flex min-h-14 items-center gap-2.5 rounded-xl border bg-card px-3 py-2 text-sm font-medium hover-lift">
            <Icon className="h-5 w-5 shrink-0 text-primary" /> {label}
          </Link>
        ))}
      </div>
    </div>
  );
}
