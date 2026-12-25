// O'qituvchi bosh sahifasi: rahbarlik sinfi, fanlari va dars jadvali
import { useEffect, useState } from "react";
import { Loader2, NotebookPen } from "lucide-react";
import { Link } from "wouter";
import { Button } from "@/components/ui/button";
import { AttendanceDownload } from "@/components/attendance-download";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent } from "@/components/ui/card";
import { useAuth } from "@/lib/use-auth";
import { API_BASE, authHeaders, type TeacherSubjectEntry, type TimetableEntry } from "./dashboard-shared";
import { OrinbosarKarta } from "@/modules/orinbosar/orinbosar-karta";
import { KunJadvali } from "./kun-jadvali";

export function TeacherDashboard() {
  const { user } = useAuth();
  const [myClass, setMyClass] = useState<{ class_name: string; students: Array<{ full_name: string; phone_number?: string; login: string }> } | null>(null);
  const [subjects, setSubjects] = useState<TeacherSubjectEntry[]>([]);
  const [timetable, setTimetable] = useState<TimetableEntry[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!user) return;
    const teacherId = user.id;

    void (async () => {
      try {
        const [subjectsRes, timetableRes, classesRes, myClassRes] = await Promise.all([
          fetch(`${API_BASE}/teacher-subjects?teacher_id=${teacherId}`, { headers: authHeaders() }),
          fetch(`${API_BASE}/timetable?teacher_id=${teacherId}`, { headers: authHeaders() }),
          fetch(`${API_BASE}/classes`, { headers: authHeaders() }),
          user.class_id
            ? fetch(`${API_BASE}/dashboard/my-class`, { headers: authHeaders() })
            : Promise.resolve(null),
        ]);

        const allClasses: Array<{ id: string; name: string }> = classesRes.ok
          ? await classesRes.json() as Array<{ id: string; name: string }>
          : [];

        if (subjectsRes.ok) {
          const data = await subjectsRes.json() as (TeacherSubjectEntry & { class_id: string })[];
          const enriched: TeacherSubjectEntry[] = data.map(row => ({
            ...row,
            class_name: allClasses.find(c => c.id === row.class_id)?.name ?? null,
          }));
          setSubjects(enriched);
        }

        if (timetableRes.ok) {
          const data = await timetableRes.json() as TimetableEntry[];
          setTimetable(data);
        }

        if (myClassRes?.ok) {
          const data = await myClassRes.json() as { class_name: string; students: Array<{ full_name: string; phone_number?: string; login: string }> };
          if (data.class_name) setMyClass(data);
        }

      } catch { /* ignore */ }
      setLoading(false);
    })();
  }, [user]);

  if (loading) return <div className="flex justify-center py-12"><Loader2 className="w-8 h-8 animate-spin text-primary" /></div>;

  return (
    <div className="space-y-4">
      <OrinbosarKarta />
      <Button asChild variant="outline" className="h-12 w-full justify-start rounded-2xl bg-card text-base"><Link href="/uy-vazifa"><NotebookPen className="h-5 w-5 text-primary" /> Uy vazifasi berish</Link></Button>
      {myClass && (
        <Card>
          <CardContent className="flex flex-wrap items-center gap-x-4 gap-y-3 p-4">
            <img src={`${import.meta.env.BASE_URL}imagine/foto/k/sinflar.webp`} alt="" className="h-16 w-16 rounded-2xl object-cover" />
            <div className="min-w-0 flex-1">
              <p className="text-sm text-muted-foreground">Rahbarlik sinfim</p>
              <p className="text-2xl font-bold">{myClass.class_name}</p>
              <p className="text-sm">{myClass.students.length} o'quvchi</p>
            </div>
            {["sinf_rahbari", "boshlangich_oqituvchi"].includes(user?.role ?? "") && (
              <div className="w-full sm:w-auto"><AttendanceDownload title={`${myClass.class_name} davomatini yuklab olish`} /></div>
            )}
          </CardContent>
        </Card>
      )}

      <KunJadvali nom="Mening dars jadvalim" darslar={timetable}
        izoh={(e) => [e.smena ? `${e.smena}-smena` : "", e.period_time || (e.smena ? "vaqti belgilanmagan" : ""), e.class_name ? `${e.class_name} sinf` : ""].filter(Boolean).join(" · ")} />

      {subjects.length > 0 && (
        <Card>
          <CardContent className="p-4">
            <h2 className="font-semibold">Sinflarga biriktirilgan fanlar</h2>
            <div className="mt-3 flex flex-wrap gap-2">
              {subjects.map(s => (
                <div key={s.id} className="inline-flex items-center gap-1.5 rounded-xl border px-3 py-1.5 text-sm">
                  <span className="font-medium">{s.subject}</span>
                  {s.class_name && <Badge variant="secondary" className="text-xs">{s.class_name}</Badge>}
                </div>
              ))}
            </div>
          </CardContent>
        </Card>
      )}

      {myClass && myClass.students.length > 0 && (
        <Card>
          <CardContent className="p-4">
            <h2 className="font-semibold">Sinf o'quvchilari</h2>
            <ol className="mt-2 divide-y text-sm">
              {myClass.students.map((s, i) => (
                <li key={s.login} className="flex items-center gap-3 py-2.5">
                  <span className="w-6 shrink-0 text-right tabular-nums text-muted-foreground">{i + 1}</span>
                  <span className="min-w-0 flex-1 font-medium">{s.full_name}</span>
                  <span className="max-w-[35%] shrink-0 truncate font-mono text-xs text-muted-foreground" title={s.login}>{s.login}</span>
                </li>
              ))}
            </ol>
          </CardContent>
        </Card>
      )}
    </div>
  );
}
