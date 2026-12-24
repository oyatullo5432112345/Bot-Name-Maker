// O'qituvchi va xodimlarning kunlik davomati (hisobot sahifasidagi "O'qituvchilar" bo'limi).
import { useEffect, useMemo, useState } from "react";
import { CalendarOff, Download, Loader2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { toast } from "@/hooks/use-toast";
import { api } from "@/lib/face";
import { ROLE_LABELS } from "@/modules/staff/staff-common";
import { downloadDayReport } from "./report-download";
import { AMBER, GRAY, GREEN, RED } from "./report-tones";

interface Person {
  login: string; full_name: string; role: string; shift: number; enrolled: boolean;
  arrived_time: string | null; left_time: string | null; status: string;
  left_early: boolean; excused: boolean; excuse_reason: string; absent: boolean;
}
interface StaffReport {
  holiday: boolean; staff: Person[];
  summary: { total: number; enrolled: number; arrived: number; late: number; excused: number; absent: number };
}

type Filter = "all" | "arrived" | "late" | "absent" | "excused";
const MATCH: Record<Filter, (p: Person) => boolean> = {
  all: () => true,
  arrived: (p) => !!p.arrived_time,
  late: (p) => !!p.arrived_time && p.status === "late",
  absent: (p) => p.absent,
  excused: (p) => !p.arrived_time && p.excused,
};

const badge = (p: Person): [string, string] =>
  p.arrived_time ? (p.status === "late" ? ["Kech keldi", AMBER] : ["Keldi", GREEN])
    : p.excused ? ["Sababli", AMBER] : p.absent ? ["Kelmagan", RED]
    : p.enrolled ? ["Belgilanmagan", GRAY] : ["Face ID'da yo'q", GRAY];

export function StaffReportTab({ date }: { date: string }) {
  const [data, setData] = useState<StaffReport | null>(null);
  const [error, setError] = useState("");
  const [filter, setFilter] = useState<Filter>("all");
  const [search, setSearch] = useState("");
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    let cancelled = false;
    setData(null);
    setError("");
    api<StaffReport>(`/faceid/oqituvchi-davomat?date=${date}`)
      .then((j) => { if (!cancelled) setData(j); })
      .catch((e: Error) => { if (!cancelled) setError(e.message); });
    return () => { cancelled = true; };
  }, [date]);

  const shown = useMemo(() => {
    const q = search.trim().toLowerCase();
    return (data?.staff ?? []).filter((p) => MATCH[filter](p) && (!q || p.full_name.toLowerCase().includes(q)));
  }, [data, filter, search]);

  const download = async () => {
    setSaving(true);
    try {
      await downloadDayReport(date, "staff");
    } catch (e) {
      toast({ variant: "destructive", title: "Yuklab bo'lmadi", description: (e as Error).message });
    } finally {
      setSaving(false);
    }
  };

  if (error) return <div className="rounded-md border border-red-400/40 p-4 text-sm text-red-500">{error}</div>;
  if (!data) return <div className="flex justify-center py-12"><Loader2 className="h-7 w-7 animate-spin text-primary" /></div>;

  const s = data.summary;
  const tiles: [Filter, string, number][] = [
    ["arrived", "Kelgan", s.arrived], ["late", "Kech kelgan", s.late], ["absent", "Kelmagan", s.absent], ["excused", "Sababli", s.excused],
  ];
  return (
    <div className="space-y-4">
      {data.holiday && (
        <div role="status" className="flex items-center gap-3 rounded-xl border p-4">
          <CalendarOff className="h-6 w-6 shrink-0 text-muted-foreground" />
          <div><div className="font-semibold">Ta'til kuni</div><div className="text-sm text-muted-foreground">Kelmaganlar hisoblanmaydi.</div></div>
        </div>
      )}
      <Button className="w-full gap-2" disabled={saving} onClick={() => void download()}>
        {saving ? <Loader2 className="h-4 w-4 animate-spin" /> : <Download className="h-4 w-4" />} Excel yuklash
      </Button>
      <Card>
        <CardContent className="p-4">
          <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
            {tiles.map(([k, label, n]) => (
              <button key={k} type="button" aria-pressed={filter === k} onClick={() => setFilter(filter === k ? "all" : k)}
                className={`rounded-lg border p-3 text-left transition ${filter === k ? "border-primary bg-primary/10" : "hover:bg-muted/50"}`}>
                <div className="text-xl font-bold tabular-nums">{n}</div>
                <div className="text-xs text-muted-foreground">{label}</div>
              </button>
            ))}
          </div>
          <p className="mt-3 text-sm text-muted-foreground">Face ID'da ro'yxatdan o'tgan: <b className="text-foreground">{s.enrolled}</b> / {s.total}</p>
        </CardContent>
      </Card>
      <Input value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Ism bo'yicha qidirish…" />
      <div className="text-sm text-muted-foreground">{shown.length} ta xodim</div>
      <div className="divide-y rounded-xl border">
        {shown.map((p) => {
          const [text, tone] = badge(p);
          return (
            <div key={p.login} className="px-3 py-2.5">
              <div className="flex items-baseline justify-between gap-2">
                <span className="min-w-0 truncate font-medium">{p.full_name}</span>
                <span className="shrink-0 text-xs text-muted-foreground">{p.shift ? `${p.shift}-smena` : ""}</span>
              </div>
              <div className="mt-1 flex flex-wrap items-center gap-1.5 text-xs">
                <span className={`rounded-full px-2 py-0.5 font-medium ${tone}`}>{text}</span>
                {p.arrived_time && p.left_early && !p.excused && <span className={`rounded-full px-2 py-0.5 font-medium ${RED}`}>Erta ketdi</span>}
                {p.arrived_time && <span className="tabular-nums text-muted-foreground">{p.arrived_time}{p.left_time && ` – ${p.left_time}`}</span>}
                <span className="text-muted-foreground">{ROLE_LABELS[p.role] ?? p.role}{p.excuse_reason && ` · ${p.excuse_reason}`}</span>
              </div>
            </div>
          );
        })}
        {shown.length === 0 && <div className="py-8 text-center text-sm text-muted-foreground">Xodim topilmadi</div>}
      </div>
    </div>
  );
}
