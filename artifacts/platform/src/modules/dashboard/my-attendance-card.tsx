// "Bugungi davomat": o'quv kunida Keldi/Ketdi, ta'tilda esa ta'til muddati va darslar boshlanadigan kun
import { useQuery } from "@tanstack/react-query";
import { CalendarDays, ScanFace } from "lucide-react";
import { AttendanceDownload } from "@/components/attendance-download";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { api } from "@/lib/face";
import { addDays, uzToday, uzWeekday } from "@/lib/uz-date";

interface Mark { date: string; arrived: string | null; left: string | null; status: string; early: boolean; excused: boolean }
interface Vacation { from: string; to: string; back: string; left: number }

const isSunday = (d: string) => new Date(d).getUTCDay() === 0;
const dayMonth = (d: string) => `${d.slice(8, 10)}.${d.slice(5, 7)}`;

/** Bugun ta'til bo'lsa, uning birinchi va oxirgi kuni hamda darslar boshlanadigan kun. Yakshanba ta'tilni uzmaydi. */
export function vacationAt(today: string, days: Set<string>): Vacation | null {
  const free = (d: string) => days.has(d) || isSunday(d);
  if (!free(today)) return null;
  let from = today, back = today;
  while (free(addDays(from, -1))) from = addDays(from, -1);
  while (free(back)) back = addDays(back, 1);
  let to = addDays(back, -1);
  const left = (Date.parse(back) - Date.parse(today)) / 86_400_000;
  // Chetdagi yakshanba ta'til kuni emas
  while (from <= to && !days.has(from)) from = addDays(from, 1);
  while (to >= from && !days.has(to)) to = addDays(to, -1);
  return from <= today && today <= to ? { from, to, back, left } : null;
}

function Time({ label, value, note, tone }: { label: string; value: string | null; note: string; tone: string }) {
  return (
    <div>
      <p className="text-xs text-muted-foreground">{label}</p>
      <p className={`text-lg font-bold tabular-nums ${tone}`}>
        {value ?? "—"}
        {value && note && <span className="ml-1 text-xs font-medium text-amber-600">{note}</span>}
      </p>
    </div>
  );
}

export function MyAttendanceCard() {
  const { data } = useQuery<{ today: Mark | null }>({
    queryKey: ["my-faceid"], queryFn: () => api("/faceid/my"), staleTime: 30_000, refetchInterval: 60_000,
  });
  const { data: holidays } = useQuery<{ sana: string }[]>({
    queryKey: ["maktab-tatillar"], queryFn: () => api("/kurs/tatillar"), staleTime: 10 * 60_000,
  });
  const vacation = vacationAt(uzToday(), new Set(holidays?.map((h) => h.sana)));
  const today = data?.today;

  return (
    <Card>
      <CardHeader className="pb-2">
        <CardTitle className="flex items-center gap-2 text-sm font-medium">
          {vacation ? <CalendarDays className="h-4 w-4" /> : <ScanFace className="h-4 w-4" />}
          {vacation ? "Ta'til" : "Bugungi davomat"}
        </CardTitle>
      </CardHeader>
      <CardContent className="pt-0">
        {vacation ? (
          <div className="space-y-1">
            <p className="text-lg font-bold tabular-nums">
              Ta'til: {dayMonth(vacation.from)}{vacation.to !== vacation.from && ` – ${dayMonth(vacation.to)}`}
            </p>
            <p className="text-sm">Darslar boshlanadi: <b className="tabular-nums">{dayMonth(vacation.back)}</b>, {uzWeekday(vacation.back)}</p>
            <p className="text-sm text-muted-foreground">{vacation.left === 1 ? "Ertaga darsga" : `${vacation.left} kun qoldi`}</p>
          </div>
        ) : !today || (!today.arrived && !today.left) ? (
          <p className="py-2 text-sm text-muted-foreground">Bugun hali belgilanmadi</p>
        ) : (
          <div className="flex gap-6">
            <Time label="Keldi" value={today.arrived} note={today.status === "late" ? "kech" : ""} tone="text-emerald-600" />
            <Time label="Ketdi" value={today.left} note={today.early ? "erta" : ""} tone="text-blue-600" />
          </div>
        )}
        <div className="mt-3"><AttendanceDownload /></div>
      </CardContent>
    </Card>
  );
}
