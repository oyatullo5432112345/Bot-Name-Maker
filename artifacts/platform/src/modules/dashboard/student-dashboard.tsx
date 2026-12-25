// O'quvchi bosh sahifasi: bugungi davomat, shaxsiy ma'lumotlar va dars jadvali
import { useCallback, useEffect, useState } from "react";
import { Loader2 } from "lucide-react";
import { SinfSurati } from "@/components/sinf-surati";
import { Card, CardContent } from "@/components/ui/card";
import { useAuth } from "@/lib/use-auth";
import { VazifaKarta } from "@/modules/uy-vazifa/oquvchi-vazifalar";
import { KunJadvali } from "./kun-jadvali";
import { MyAttendanceCard } from "./my-attendance-card";
import { API_BASE, authHeaders, type TimetableEntry } from "./dashboard-shared";

export function StudentDashboard() {
  const { user } = useAuth();
  const [sinfRahbari, setSinfRahbari] = useState<string | null>(null);
  const [timetable, setTimetable] = useState<TimetableEntry[]>([]);
  const [loading, setLoading] = useState(true);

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

  return (
    <div className="space-y-4">
      <MyAttendanceCard />
      <VazifaKarta />

      {user.class_id && user.class_name && <SinfSurati sinf={{ id: user.class_id, nom: user.class_name }} sarlavha={`${user.class_name} sinfim`} izoh={sinfRahbari ? `Sinf rahbari: ${sinfRahbari}` : undefined} />}

      <Card>
        <CardContent className="p-4">
          <h2 className="font-semibold">Shaxsiy ma'lumotlar</h2>
          <dl className="mt-2 divide-y text-sm">
            {([["F.I.O", user.full_name], ["Sinf", user.class_name || "Biriktirilmagan"], ["Sinf rahbari", loading ? "…" : sinfRahbari ?? "Biriktirilmagan"]] as const).map(([k, v]) => (
              <div key={k} className="flex justify-between gap-4 py-2.5">
                <dt className="shrink-0 text-muted-foreground">{k}</dt><dd className="text-right font-medium">{v}</dd>
              </div>
            ))}
          </dl>
        </CardContent>
      </Card>

      {loading
        ? <div className="flex justify-center py-6"><Loader2 className="w-5 h-5 animate-spin text-primary" /></div>
        : <KunJadvali nom="Dars jadvali" darslar={timetable} bosh="Dars jadvali hali kiritilmagan"
            izoh={(e) => `${e.period_time || "Vaqti belgilanmagan"} · ${e.teacher_name ?? "O'qituvchi belgilanmagan"}`} />}
    </div>
  );
}
