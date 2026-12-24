// O'qituvchi bosh sahifasi: rahbarlik sinfi, fanlari va dars jadvali
import { useEffect, useState } from "react";
import { BookOpen, CalendarDays, Loader2, School, Users } from "lucide-react";
import { AttendanceDownload } from "@/components/attendance-download";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { useAuth } from "@/lib/use-auth";
import { API_BASE, authHeaders, DAY_NAMES, type TeacherSubjectEntry, type TimetableEntry } from "./dashboard-shared";

export function TeacherDashboard() {
  const { user } = useAuth();
  const [myClass, setMyClass] = useState<{ class_name: string; students: Array<{ full_name: string; phone_number?: string; login: string }> } | null>(null);
  const [subjects, setSubjects] = useState<TeacherSubjectEntry[]>([]);
  const [timetable, setTimetable] = useState<TimetableEntry[]>([]);
  const [loading, setLoading] = useState(true);
  const [selectedDay, setSelectedDay] = useState(new Date().getDay() || 1);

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

  const todayEntries = timetable.filter(e => e.day_of_week === selectedDay).sort((a, b) => a.smena - b.smena || a.period - b.period);

  return (
    <div className="space-y-6">
      {myClass && (
        <div className="grid gap-4 md:grid-cols-2">
          <Card>
            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
              <CardTitle className="text-sm font-medium">Rahbarlik sinfim</CardTitle>
              <School className="h-4 w-4 text-muted-foreground" />
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold">{myClass.class_name}</div>
              {["sinf_rahbari", "boshlangich_oqituvchi"].includes(user?.role ?? "") && (
                <div className="mt-3"><AttendanceDownload title={`${myClass.class_name} davomatini yuklab olish`} /></div>
              )}
            </CardContent>
          </Card>
          <Card>
            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
              <CardTitle className="text-sm font-medium">O'quvchilar soni</CardTitle>
              <Users className="h-4 w-4 text-muted-foreground" />
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold">{myClass.students.length}</div>
            </CardContent>
          </Card>
        </div>
      )}

      {subjects.length > 0 && (
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <BookOpen className="w-4 h-4" />
              Sinflarga biriktirilgan fanlar
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="flex flex-wrap gap-2">
              {subjects.map(s => (
                <div key={s.id} className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md border bg-card text-sm">
                  <span className="font-medium">{s.subject}</span>
                  {s.class_name && <Badge variant="secondary" className="text-xs">{s.class_name}</Badge>}
                </div>
              ))}
            </div>
          </CardContent>
        </Card>
      )}

      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <CalendarDays className="w-4 h-4" />
            Mening dars jadvalim
          </CardTitle>
          <div className="flex flex-wrap gap-1.5 mt-2">
            {Object.entries(DAY_NAMES).map(([id, name]) => (
              <button
                key={id}
                onClick={() => setSelectedDay(Number(id))}
                className={`px-2.5 py-1 rounded text-xs font-medium transition-colors ${selectedDay === Number(id) ? "bg-primary text-primary-foreground" : "bg-muted hover:bg-muted/80"}`}
              >
                {name}
              </button>
            ))}
          </div>
        </CardHeader>
        <CardContent>
          {todayEntries.length === 0 ? (
            <p className="text-center text-muted-foreground text-sm py-6">Bu kun dars yo'q</p>
          ) : (
            <div className="space-y-2">
              {todayEntries.map(entry => (
                <div key={entry.id} className="flex items-center gap-4 rounded-lg border px-4 py-3 bg-card">
                  <div className="text-center min-w-[2rem]">
                    <div className="text-lg font-bold text-primary">{entry.period}</div>
                    <div className="text-xs text-muted-foreground">dars</div>
                  </div>
                  <div className="border-l pl-4">
                    <div className="font-medium">{entry.subject}</div>
                    <div className="text-xs text-muted-foreground">
                      {entry.smena ? `${entry.smena}-smena · ${entry.period_time || "vaqti belgilanmagan"}` : entry.period_time} {entry.class_name ? `· ${entry.class_name} sinf` : ""}
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}
        </CardContent>
      </Card>

      {myClass && myClass.students.length > 0 && (
        <Card>
          <CardHeader><CardTitle>Sinf o'quvchilari</CardTitle></CardHeader>
          <CardContent>
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>F.I.O</TableHead>
                  <TableHead>Login</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {myClass.students.map((s, i) => (
                  <TableRow key={i}>
                    <TableCell className="font-medium">{s.full_name}</TableCell>
                    <TableCell className="font-mono text-sm">{s.login}</TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </CardContent>
        </Card>
      )}
    </div>
  );
}
