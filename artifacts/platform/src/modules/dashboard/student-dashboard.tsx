// O'quvchi bosh sahifasi: bugungi davomat, shaxsiy ma'lumotlar va dars jadvali
import { useCallback, useEffect, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { CalendarDays, Loader2, ScanFace, User } from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { useAuth } from "@/lib/use-auth";
import { usePeriodTimes } from "@/lib/use-period-times";
import { API_BASE, authHeaders, DAY_NAMES, type TimetableEntry } from "./dashboard-shared";

type MyAttendance = {
  today: { date: string; arrived: string | null; left: string | null; status: string; early: boolean; excused: boolean } | null;
  recent: Array<{ date: string; arrived: string | null; left: string | null; status: string; early: boolean; excused: boolean }>;
};

function MyAttendanceWidget() {
  const { data } = useQuery<MyAttendance | null>({
    queryKey: ["my-faceid"],
    queryFn: async () => {
      const t = localStorage.getItem("talim_auth_token");
      const r = await fetch(`${API_BASE}/faceid/my`, { headers: t ? { Authorization: `Bearer ${t}` } : {} });
      if (!r.ok) return null;
      return r.json() as Promise<MyAttendance>;
    },
    staleTime: 30_000,
    refetchInterval: 60_000,
  });

  const today = data?.today ?? null;
  return (
    <Card>
      <CardHeader className="pb-2">
        <CardTitle className="flex items-center gap-2 text-sm font-medium">
          <ScanFace className="w-4 h-4" />
          Bugungi davomat
        </CardTitle>
      </CardHeader>
      <CardContent className="pt-0">
        {!today || (!today.arrived && !today.left) ? (
          <p className="text-sm text-muted-foreground py-2">Bugun hali belgilanmadi</p>
        ) : (
          <div className="flex gap-6">
            <div>
              <p className="text-xs text-muted-foreground">Keldi</p>
              <p className="font-bold text-lg tabular-nums text-emerald-600">
                {today.arrived ?? "—"}
                {today.status === "late" && today.arrived && (
                  <span className="text-xs font-medium text-amber-600 ml-1">kech</span>
                )}
              </p>
            </div>
            <div>
              <p className="text-xs text-muted-foreground">Ketdi</p>
              <p className="font-bold text-lg tabular-nums text-blue-600">
                {today.left ?? "—"}
                {today.early && today.left && (
                  <span className="text-xs font-medium text-amber-600 ml-1">erta</span>
                )}
              </p>
            </div>
          </div>
        )}
      </CardContent>
    </Card>
  );
}

export function StudentDashboard() {
  const { user } = useAuth();
  const PERIOD_TIMES = usePeriodTimes();
  const [sinfRahbari, setSinfRahbari] = useState<string | null>(null);
  const [timetable, setTimetable] = useState<TimetableEntry[]>([]);
  const [loading, setLoading] = useState(true);
  const [selectedDay, setSelectedDay] = useState(new Date().getDay() || 1);

  const loadData = useCallback(async () => {
    if (!user?.class_id) { setLoading(false); return; }
    const classId = user.class_id;
    try {
      const [classesRes, timetableRes] = await Promise.all([
        fetch(`${API_BASE}/classes`, { headers: authHeaders() }),
        fetch(`${API_BASE}/timetable?class_id=${classId}`, { headers: authHeaders() }),
      ]);

      if (classesRes.ok) {
        const classesData = await classesRes.json() as Array<{ id: string; teacher_name: string | null }>;
        const myClass = classesData.find(c => c.id === classId);
        setSinfRahbari(myClass?.teacher_name ?? null);
      }
      if (timetableRes.ok) {
        const data = await timetableRes.json() as TimetableEntry[];
        setTimetable(data);
      }
    } catch { /* ignore */ }
    setLoading(false);
  }, [user?.class_id]);

  useEffect(() => { void loadData(); }, [loadData]);
  if (!user) return null;

  const dayEntries = timetable.filter(e => e.day_of_week === selectedDay).sort((a, b) => a.period - b.period);

  return (
    <div className="space-y-4">
      <MyAttendanceWidget />

      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <User className="w-4 h-4" />
            Shaxsiy ma'lumotlar
          </CardTitle>
        </CardHeader>
        <CardContent>
          <div className="grid grid-cols-2 sm:grid-cols-3 gap-4">
            <div>
              <p className="text-sm font-medium text-muted-foreground">F.I.O</p>
              <p className="font-medium mt-1">{user.full_name}</p>
            </div>
            <div>
              <p className="text-sm font-medium text-muted-foreground">Sinf</p>
              <p className="font-medium mt-1">
                <span className="inline-flex items-center px-2 py-0.5 rounded text-sm font-medium bg-primary/10 text-primary border border-primary/20">
                  {user.class_name || "Biriktirilmagan"}
                </span>
              </p>
            </div>
            <div>
              <p className="text-sm font-medium text-muted-foreground">Sinf rahbari</p>
              {loading ? (
                <Loader2 className="w-4 h-4 animate-spin text-primary mt-1" />
              ) : sinfRahbari ? (
                <p className="font-medium mt-1 text-primary">{sinfRahbari}</p>
              ) : (
                <p className="text-muted-foreground text-sm mt-1 italic">Biriktirilmagan</p>
              )}
            </div>
          </div>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <CalendarDays className="w-4 h-4" />
            Dars jadvali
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
          {loading ? (
            <div className="flex justify-center py-6"><Loader2 className="w-5 h-5 animate-spin text-primary" /></div>
          ) : timetable.length === 0 ? (
            <p className="text-center text-muted-foreground py-6 text-sm">Dars jadvali hali kiritilmagan</p>
          ) : dayEntries.length === 0 ? (
            <p className="text-center text-muted-foreground py-6 text-sm">Bu kun dars yo'q</p>
          ) : (
            <div className="space-y-2">
              {dayEntries.map(entry => (
                <div key={entry.id} className="flex items-center gap-4 rounded-lg border px-4 py-3 bg-card">
                  <div className="text-center min-w-[2rem]">
                    <div className="text-lg font-bold text-primary">{entry.period}</div>
                    <div className="text-xs text-muted-foreground">dars</div>
                  </div>
                  <div className="border-l pl-4">
                    <div className="font-medium">{entry.subject}</div>
                    <div className="text-xs text-muted-foreground">
                      {PERIOD_TIMES[entry.period]} · {entry.teacher_name ?? "O'qituvchi belgilanmagan"}
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
