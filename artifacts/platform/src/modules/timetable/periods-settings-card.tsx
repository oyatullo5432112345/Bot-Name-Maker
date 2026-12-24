// Dars vaqtlarini maktab o'zi belgilaydi (admin, direktor, zavuch, MMTB).
import { useEffect, useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Clock, Loader2, Save } from "lucide-react";
import { toast } from "@/hooks/use-toast";
import { useAuth } from "@/lib/use-auth";
import { DEFAULT_PERIOD_TIMES, usePeriodTimesRaw } from "@/lib/use-period-times";
import { useSchoolShifts } from "@/lib/use-school-shifts";

const API_BASE = import.meta.env.BASE_URL.replace(/\/$/, "") + "/api";
const EDIT_ROLES = ["admin", "director", "zam_direktor", "zavuch"];

const split = (v: string) => {
  const [a = "", b = ""] = v.split("–");
  return { start: a, end: b };
};

const toMin = (t: string) => Number(t.slice(0, 2)) * 60 + Number(t.slice(3, 5));
const toTime = (m: number) => `${String(Math.floor(m / 60)).padStart(2, "0")}:${String(m % 60).padStart(2, "0")}`;

export function PeriodsSettingsCard() {
  const { user } = useAuth();
  const qc = useQueryClient();
  const saved = usePeriodTimesRaw();
  const { data: shifts } = useSchoolShifts();
  const [shift, setShift] = useState(1);
  const secondStart = shifts?.second?.start;
  const [rows, setRows] = useState<{ period: number; start: string; end: string }[]>([]);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    const map = new Map(((shift === 2 ? saved.data?.second : saved.data?.first) ?? []).map((p) => [p.period, p]));
    setRows(
      Object.keys(DEFAULT_PERIOD_TIMES).map((k) => {
        const period = Number(k);
        const p = map.get(period);
        if (!p && shift === 2) return { period, start: "", end: "" };
        if (p) return { period, start: p.start_time, end: p.end_time };
        const d = split(DEFAULT_PERIOD_TIMES[period]!);
        return { period, start: d.start, end: d.end };
      }),
    );
  }, [saved.data, shift]);

  if (!user || !EDIT_ROLES.includes(user.role)) return null;

  const update = (period: number, field: "start" | "end", value: string) =>
    setRows((r) => r.map((x) => (x.period === period ? { ...x, [field]: value } : x)));

  // 1-smena dars va tanaffuslari 2-smena boshlanishiga surib qo'yiladi, rahbariyat tuzatib saqlaydi
  const copyFirst = () => {
    if (!secondStart) return;
    const first = Object.entries(DEFAULT_PERIOD_TIMES).map(([k, d]) => {
      const p = saved.data?.first.find((x) => x.period === Number(k));
      return { period: Number(k), ...(p ? { start: p.start_time, end: p.end_time } : split(d)) };
    });
    const shiftBy = toMin(secondStart) - toMin(first[0]!.start);
    setRows(first.map((r) => {
      const start = toMin(r.start) + shiftBy, end = toMin(r.end) + shiftBy;
      return end < 24 * 60 ? { period: r.period, start: toTime(start), end: toTime(end) } : { period: r.period, start: "", end: "" };
    }));
  };

  const save = async () => {
    setSaving(true);
    try {
      const t = localStorage.getItem("talim_auth_token");
      const r = await fetch(`${API_BASE}/maktab-periods`, {
        method: "PUT",
        headers: { "Content-Type": "application/json", ...(t ? { Authorization: `Bearer ${t}` } : {}) },
        body: JSON.stringify(shift === 2 ? { shift, periods: rows.filter((x) => x.start || x.end) } : { periods: rows }),
      });
      const d = await r.json().catch(() => ({}));
      if (!r.ok) throw new Error((d as { error?: string }).error ?? `Xatolik (${r.status})`);
      toast({ title: "Dars vaqtlari saqlandi" });
      await qc.invalidateQueries({ queryKey: ["maktab-periods"] });
    } catch (e) {
      toast({ variant: "destructive", title: "Xatolik", description: (e as Error).message });
    } finally {
      setSaving(false);
    }
  };

  return (
    <Card className="mb-6">
      <CardHeader className="pb-3">
        <CardTitle className="text-base flex items-center gap-2">
          <Clock className="w-5 h-5 text-primary" /> Dars vaqtlari
        </CardTitle>
      </CardHeader>
      <CardContent className="space-y-3">
        <p className="text-sm text-muted-foreground">
          Maktabingizning darslar boshlanish va tugash vaqtini belgilang. Dars jadvali va kunlik xabarlarda shu vaqt chiqadi.
        </p>
        {shifts?.two && (
          <div className="flex flex-wrap items-center gap-2">
            {[1, 2].map((n) => (
              <Button key={n} size="sm" variant={shift === n ? "default" : "outline"} aria-pressed={shift === n} onClick={() => setShift(n)}>{n}-smena</Button>
            ))}
            {shift === 2 && <Button size="sm" variant="ghost" onClick={copyFirst}>1-smenadan to'ldirish</Button>}
          </div>
        )}
        {shift === 2 && <p className="text-sm text-muted-foreground">2-smenada bo'lmaydigan darsning vaqtini bo'sh qoldiring.</p>}
        <div className="grid gap-2 sm:grid-cols-2">
          {rows.map((r) => (
            <div key={r.period} className="flex min-w-0 items-center gap-1.5 rounded-lg border px-2 py-2 sm:px-3">
              <span className="w-12 shrink-0 text-sm font-semibold">{r.period}-dars</span>
              <Input type="time" value={r.start} onChange={(e) => update(r.period, "start", e.target.value)} className="min-w-0 flex-1 px-1.5 text-sm" />
              <span className="text-muted-foreground">—</span>
              <Input type="time" value={r.end} onChange={(e) => update(r.period, "end", e.target.value)} className="min-w-0 flex-1 px-1.5 text-sm" />
            </div>
          ))}
        </div>
        <div className="flex justify-end">
          <Button onClick={() => void save()} disabled={saving}>
            {saving ? <Loader2 className="w-4 h-4 mr-2 animate-spin" /> : <Save className="w-4 h-4 mr-2" />}
            Saqlash
          </Button>
        </div>
      </CardContent>
    </Card>
  );
}
