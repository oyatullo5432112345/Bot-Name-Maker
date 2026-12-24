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
import { api } from "@/lib/face";
import { AttendanceCard, ClassRanking, type Attendance } from "./attendance-card";

interface Overview {
  students: number; with_face: number; teachers: number; registered: number;
  classes_without_teacher: number; pending_exits: number; attendance: Attendance | null;
}

function Stat({ href, rasm, label, value, note, share, className = "" }: {
  href: string; rasm: string; label: string; value: number; note?: string; share?: number; className?: string;
}) {
  return (
    <Link href={href} className={`block ${className}`}>
      <Card className="h-full hover-lift">
        <CardContent className="flex h-full flex-col p-4">
          <div className="flex items-center justify-between gap-2 text-sm text-muted-foreground">
            {label}<img src={`${import.meta.env.BASE_URL}imagine/${rasm}.webp`} alt="" className="-my-1 h-10 w-10 shrink-0 object-contain" />
          </div>
          <div className="mt-1 text-3xl font-bold">{value.toLocaleString("ru-RU")}</div>
          {note && <p className="mt-1 text-sm text-muted-foreground">{note}</p>}
          {share !== undefined && (
            <div className="mt-3 h-1.5 overflow-hidden rounded-full bg-muted"><div className="h-full rounded-full bg-primary" style={{ width: `${share}%` }} /></div>
          )}
        </CardContent>
      </Card>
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
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
        <Stat className="col-span-2 sm:col-span-1" href="/classes" rasm="kirish/sumka" label="O'quvchilar" value={stats.total_students}
          note={more && `${more.with_face} tasining yuzi olingan`}
          share={more && (more.students ? Math.round((more.with_face / more.students) * 100) : 0)} />
        <Stat href="/classes" rasm="bolim/sinflar" label="Sinflar" value={stats.total_classes}
          note={stats.total_classes ? `O'rtacha ${Math.round(stats.total_students / stats.total_classes)} o'quvchi` : undefined} />
        <Stat href="/staff" rasm="bolim/xodim" label="Xodimlar" value={stats.total_staff}
          note={more && `${more.registered} tasi parolini yaratgan`} />
      </div>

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
