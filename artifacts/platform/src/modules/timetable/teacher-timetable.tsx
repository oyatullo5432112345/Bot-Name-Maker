// O'qituvchining o'z dars jadvali va biriktirilgan sinflari
import { Fragment, useEffect, useState } from "react";
import { AlertTriangle, BookOpen, Loader2 } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { TiltCard } from "@/components/tilt-card";
import { shiftOf, shiftTime, useSchoolShifts } from "@/lib/use-school-shifts";
import { LessonBreak } from "./lesson-break";
import { DAYS, subjectColor, type TeacherSubjectItem, type TimetableEntry } from "./timetable-shared";

const API_BASE = import.meta.env.BASE_URL.replace(/\/$/, "") + "/api";
const getToken = () => localStorage.getItem("talim_auth_token");
const authHeaders = (): HeadersInit => {
  const t = getToken();
  return t ? { Authorization: `Bearer ${t}`, "Content-Type": "application/json" } : { "Content-Type": "application/json" };
};

// Dars hozir davom etayaptimi (vaqt oralig'i "HH:MM–HH:MM" formatida)
function isPeriodNow(range: string | undefined, now: Date): boolean {
  if (!range) return false;
  const m = range.match(/(\d{1,2}):(\d{2})\D+(\d{1,2}):(\d{2})/);
  if (!m) return false;
  const cur = now.getHours() * 60 + now.getMinutes();
  const start = Number(m[1]) * 60 + Number(m[2]);
  const end = Number(m[3]) * 60 + Number(m[4]);
  return cur >= start && cur < end;
}

export function TeacherView({ userId }: { userId: string }) {
  const { data: shifts } = useSchoolShifts();
  // yakshanba (0) → dushanba (1), shanba (6) saqlanadi
  const todayDow = new Date().getDay();
  const initDay = todayDow === 0 ? 1 : todayDow;
  const [selectedDay, setSelectedDay] = useState<number>(initDay);
  const [timetable, setTimetable] = useState<TimetableEntry[]>([]);
  const [assignments, setAssignments] = useState<TeacherSubjectItem[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    setLoading(true);
    Promise.all([
      fetch(`${API_BASE}/timetable?teacher_id=${userId}`, { headers: authHeaders() }),
      fetch(`${API_BASE}/teacher-subjects?teacher_id=${userId}`, { headers: authHeaders() }),
    ]).then(async ([ttRes, tsRes]) => {
      if (ttRes.ok) setTimetable(await ttRes.json() as TimetableEntry[]);
      if (tsRes.ok) setAssignments(await tsRes.json() as TeacherSubjectItem[]);
      setLoading(false);
    }).catch(() => setLoading(false));
  }, [userId]);

  const isTodayEntry = selectedDay === todayDow || (todayDow === 0 && selectedDay === 1);
  const dayEntries = timetable
    .filter(e => e.day_of_week === selectedDay)
    .sort((a, b) => a.smena - b.smena || a.period - b.period);

  const scheduledPairs = new Set(timetable.map(e => `${e.class_id}::${e.subject}`));
  const unscheduledAssignments = assignments.filter(
    a => !scheduledPairs.has(`${a.class_id}::${a.subject}`)
  );

  const assignmentsBySubject = assignments.reduce<Record<string, TeacherSubjectItem[]>>((acc, a) => {
    if (!acc[a.subject]) acc[a.subject] = [];
    acc[a.subject]!.push(a);
    return acc;
  }, {});

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight">Mening dars jadvalim</h1>
        <p className="text-muted-foreground mt-1">Haftalik dars jadvali va biriktirilgan sinflar</p>
      </div>

      {/* bugungi kun alohida belgilanadi */}
      <div className="flex flex-wrap gap-2">
        {DAYS.map(day => {
          const isToday = day.id === initDay;
          return (
            <Button
              key={day.id}
              variant={selectedDay === day.id ? "default" : "outline"}
              size="sm"
              onClick={() => setSelectedDay(day.id)}
              className={isToday && selectedDay !== day.id ? "border-primary/60" : ""}
            >
              {day.name}
              {isToday && <span className="ml-1.5 w-1.5 h-1.5 rounded-full bg-emerald-500" />}
            </Button>
          );
        })}
      </div>

      <Card>
        <CardHeader className="pb-3">
          <CardTitle className="text-base">
            {DAYS.find(d => d.id === selectedDay)?.name} — Darslar
          </CardTitle>
        </CardHeader>
        <CardContent>
          {loading ? (
            <div className="flex justify-center py-8">
              <Loader2 className="w-5 h-5 animate-spin text-primary" />
            </div>
          ) : dayEntries.length === 0 ? (
            <div className="text-center py-8 text-muted-foreground text-sm">
              Bu kunda dars yo'q
            </div>
          ) : (
            <div className="space-y-2">
              {dayEntries.map((entry, i) => {
                const prev = dayEntries[i - 1];
                const shift = shiftOf(shifts, entry.smena);
                return (
                <Fragment key={entry.id}>
                {entry.smena > 0 && entry.smena !== prev?.smena && (
                  <h3 className="pt-2 text-sm font-semibold first:pt-0">{entry.smena}-smena{shift && `: ${shiftTime(shift)}`}</h3>
                )}
                {prev && prev.smena === entry.smena && prev.period + 1 === entry.period && <LessonBreak before={prev.period_time} after={entry.period_time} />}
                <TiltCard
                  className={`relative flex items-center gap-4 rounded-lg border bg-card px-4 py-3 overflow-hidden ${
                    isTodayEntry && isPeriodNow(entry.period_time, new Date())
                      ? "ring-2 ring-primary border-primary"
                      : ""
                  }`}
                >
                  <div className={`absolute left-0 top-0 bottom-0 w-1 bg-gradient-to-b ${subjectColor(entry.subject)}`} />
                  <div className="text-center min-w-[2.5rem]">
                    <div className="text-lg font-bold text-primary">{entry.period}</div>
                    <div className="text-xs text-muted-foreground">dars</div>
                  </div>
                  <div className="border-l pl-4 flex-1 min-w-0">
                    <div className="font-medium truncate flex items-center gap-2">
                      {entry.subject}
                      {isTodayEntry && isPeriodNow(entry.period_time, new Date()) && (
                        <Badge className="text-[10px] px-1.5 py-0">hozir</Badge>
                      )}
                    </div>
                    <div className="text-xs text-muted-foreground truncate">
                      {entry.period_time || "Vaqti belgilanmagan"} · {entry.class_name ?? "—"}
                    </div>
                  </div>
                </TiltCard>
                </Fragment>
                );
              })}
            </div>
          )}
        </CardContent>
      </Card>

      {assignments.length > 0 && (
        <Card>
          <CardHeader className="pb-3">
            <CardTitle className="text-base flex items-center gap-2">
              <BookOpen className="w-4 h-4" />
              Biriktirilgan sinflar ({assignments.length} ta)
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="space-y-3">
              {Object.entries(assignmentsBySubject).map(([subject, rows]) => (
                <div key={subject}>
                  <div className="text-sm font-semibold mb-1.5">📚 {subject}</div>
                  <div className="flex flex-wrap gap-2">
                    {rows.map(row => {
                      const hasSchedule = timetable.some(
                        t => t.class_id === row.class_id && t.subject === row.subject
                      );
                      // "jadval yo'q" alohida rangli belgi
                      return (
                        <Badge
                          key={row.id}
                          variant={hasSchedule ? "default" : "outline"}
                          className={`text-xs ${!hasSchedule ? "border-amber-400 text-amber-700 dark:text-amber-300" : ""}`}
                        >
                          {row.class_name ?? row.class_id}
                          {!hasSchedule && (
                            <span className="ml-1.5 inline-flex items-center gap-1">
                              <AlertTriangle className="w-3 h-3" />
                              jadval yo'q
                            </span>
                          )}
                        </Badge>
                      );
                    })}
                  </div>
                </div>
              ))}
            </div>
            {unscheduledAssignments.length > 0 && (
              <div className="mt-4 rounded-md bg-amber-50 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-900 p-3 text-xs text-amber-800 dark:text-amber-200 flex items-start gap-2">
                <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
                <span>
                  {unscheduledAssignments.length} ta sinf-fan uchun hali dars jadvali tuzilmagan.
                  Jadval tuzilgach bu yerda soatlar ko'rinadi.
                </span>
              </div>
            )}
          </CardContent>
        </Card>
      )}

      {assignments.length === 0 && !loading && (
        <Card>
          <CardContent className="py-10 text-center text-muted-foreground text-sm">
            <BookOpen className="w-8 h-8 mx-auto mb-3 opacity-30" />
            Sizga hali sinf-fan biriktirilmagan. Admin tomonidan biriktirilgach bu yerda ko'rinadi.
          </CardContent>
        </Card>
      )}
    </div>
  );
}
