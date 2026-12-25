// Face ID — kunlik hisobot: istalgan kun, sinf va holat bo'yicha; Excel yoki Word qilib yuklab olish.
import { useEffect, useMemo, useState } from "react";
import { Link } from "wouter";
import { ArrowLeft, CalendarDays, CalendarOff, ChevronLeft, ChevronRight, ClipboardList, Download, Loader2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Calendar } from "@/components/ui/calendar";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { toast } from "@/hooks/use-toast";
import { api } from "@/lib/face";
import { useAuth } from "@/lib/use-auth";
import { addDays, uzDayText, uzToday } from "@/lib/uz-date";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { downloadDayReport } from "./report-download";
import { AMBER, GRAY, GREEN, RED } from "./report-tones";
import { StaffReportTab } from "./staff-report";

interface Student {
  login: string; full_name: string; class_name: string; pending: boolean;
  arrived_time: string | null; left_time: string | null; status: string;
  left_early: boolean; no_exit: boolean;
  excused: boolean; excuse_reason: string; excused_by: string; exit_approved: boolean;
}

interface Report {
  date: string;
  holiday: boolean;
  summary: {
    total: number; arrived: number; percent: number; left: number; late: number; left_early: number;
    no_exit: number; excused_absent: number; unexcused_absent: number;
  };
  classes: { class_name: string; total: number; arrived: number; left: number; percent: number }[];
  students: Student[];
}

type Filter = "all" | "unexcused" | "excused" | "late" | "early" | "no_exit";

const permitted = (s: Student) => s.excused || s.exit_approved;
const MATCH: Record<Filter, (s: Student) => boolean> = {
  all: () => true,
  unexcused: (s) => !s.arrived_time && !s.excused && !s.pending,
  excused: (s) => !s.arrived_time && s.excused,
  late: (s) => !!s.arrived_time && s.status === "late",
  early: (s) => s.left_early && !permitted(s),
  no_exit: (s) => s.no_exit,
};

/** Kelishi va ketishi alohida: kech kelib, erta ketgan bola ikkala belgini ham oladi */
function badges(s: Student, noVerdict: boolean, today: boolean): [string, string][] {
  if (!s.arrived_time) return [s.excused ? ["Sababli", AMBER] : noVerdict ? ["Belgilanmagan", GRAY] : s.pending ? ["Darsi boshlanmagan", GRAY] : today ? ["Kelmagan", RED] : ["Sababsiz", RED]];
  const out: [string, string][] = [s.status === "late" ? ["Kech keldi", AMBER] : ["Keldi", GREEN]];
  if (s.left_time && permitted(s)) out.push(["Ruxsat bilan ketdi", GRAY]);
  else if (s.left_early) out.push(["Erta ketdi", RED]);
  else if (s.no_exit) out.push(["Chiqishi belgilanmagan", GRAY]);
  return out;
}

export default function FaceHisobotPage() {
  const { user } = useAuth();
  const isManager = !!user && ["admin", "director", "zam_direktor", "zavuch"].includes(user.role);
  const [date, setDate] = useState(uzToday);
  const [picking, setPicking] = useState(false);
  const [data, setData] = useState<Report | null>(null);
  const [error, setError] = useState("");
  const [cls, setCls] = useState("");
  const [filter, setFilter] = useState<Filter>("all");
  const [search, setSearch] = useState("");
  const [saving, setSaving] = useState(false);
  const today = uzToday();

  useEffect(() => {
    let cancelled = false;
    setData(null);
    setError("");
    api<Report>(`/faceid/oquvchi-davomat?date=${date}`)
      .then((j) => { if (!cancelled) setData(j); })
      .catch((e: Error) => { if (!cancelled) setError(e.message); });
    return () => { cancelled = true; };
  }, [date]);

  const download = async (format: "xlsx" | "doc") => {
    setSaving(true);
    try {
      await downloadDayReport(date, format);
    } catch (e) {
      toast({ variant: "destructive", title: "Yuklab bo'lmadi", description: (e as Error).message });
    } finally {
      setSaving(false);
    }
  };

  const s = data?.summary;
  // Ta'tilda yoki hech kim belgilanmagan kunda "sababsiz" degan hukm chiqarilmaydi
  const noVerdict = !!data && (data.holiday || data.summary.arrived === 0);
  const shown = useMemo(() => {
    const q = search.trim().toLowerCase();
    return (data?.students ?? []).filter((x) =>
      (!cls || x.class_name === cls) && (!q || x.full_name.toLowerCase().includes(q)) &&
      (noVerdict ? !!x.arrived_time || x.excused : MATCH[filter](x)));
  }, [data, cls, search, filter, noVerdict]);

  const tiles: [Filter, string, number][] = s ? [
    ["unexcused", date === today ? "Kelmagan" : "Sababsiz", s.unexcused_absent],
    ["excused", "Sababli", s.excused_absent],
    ["late", "Kech kelgan", s.late],
    ["early", "Erta ketgan", s.left_early],
    ["no_exit", "Chiqishi belgilanmagan", s.no_exit],
  ] : [];

  const students = (
    <>
      {error && <div className="rounded-md border border-red-400/40 p-4 text-sm text-red-500">{error}</div>}
      {!data && !error && <div className="flex justify-center py-12"><Loader2 className="h-7 w-7 animate-spin text-primary" /></div>}

      {data && s && (
        <>
          {noVerdict ? (
            <div role="status" className="flex items-center gap-3 rounded-xl border p-4">
              <CalendarOff className="h-6 w-6 shrink-0 text-muted-foreground" />
              <div>
                <div className="font-semibold">{data.holiday ? "Ta'til kuni" : "Hech kim belgilanmagan"}</div>
                <div className="text-sm text-muted-foreground">
                  {data.holiday ? "Kelmaganlar hisoblanmaydi." : date === today ? "Bugun hali yozuv yo'q." : "Bu kuni yozuv yo'q, kelmaganlar hisoblanmaydi."}
                  {s.arrived > 0 && ` Belgilangan: ${s.arrived} ta.`}
                </div>
              </div>
            </div>
          ) : (
            <>
              {isManager && (
                <div className="flex gap-2">
                  <Button className="flex-1 gap-2" disabled={saving} onClick={() => void download("xlsx")}>
                    {saving ? <Loader2 className="h-4 w-4 animate-spin" /> : <Download className="h-4 w-4" />} Excel yuklash
                  </Button>
                  <Button variant="outline" className="flex-1" disabled={saving} onClick={() => void download("doc")}>Word yuklash</Button>
                </div>
              )}

              <Card>
                <CardContent className="p-4">
                  <div className="flex items-baseline justify-between gap-2">
                    <span className="text-3xl font-bold tabular-nums">{s.percent}%</span>
                    <span className="text-sm text-muted-foreground"><span data-ru="Пришли">Keldi</span> <b className="text-foreground">{s.arrived}</b> / {s.total} · <span data-ru="Ушли">Ketdi</span> <b className="text-foreground">{s.left}</b></span>
                  </div>
                  <div className="mt-2 h-2 overflow-hidden rounded-full bg-muted"><div className="h-full bg-emerald-500" style={{ width: `${s.percent}%` }} /></div>
                  <div className="mt-4 grid grid-cols-2 gap-2 sm:grid-cols-5">
                    {tiles.map(([k, label, n]) => (
                      <button key={k} type="button" aria-pressed={filter === k} onClick={() => setFilter(filter === k ? "all" : k)}
                        className={`rounded-lg border p-3 text-left transition ${filter === k ? "border-primary bg-primary/10" : "hover:bg-muted/50"}`}>
                        <div className="text-xl font-bold tabular-nums">{n}</div>
                        <div className="text-xs text-muted-foreground">{label}</div>
                      </button>
                    ))}
                  </div>
                </CardContent>
              </Card>

              {data.classes.length > 1 && (
                <Card>
                  <CardContent className="grid gap-x-6 p-4 sm:grid-cols-2">
                    {data.classes.map((c) => (
                      <button key={c.class_name} type="button" aria-pressed={cls === c.class_name} onClick={() => setCls(cls === c.class_name ? "" : c.class_name)}
                        className={`flex items-center gap-3 rounded-md px-2 py-2 text-sm ${cls === c.class_name ? "bg-primary/10" : "hover:bg-muted/50"}`}>
                        <span className="w-14 shrink-0 text-left font-medium">{c.class_name}</span>
                        <span className="h-1.5 flex-1 overflow-hidden rounded-full bg-muted"><span className="block h-full bg-emerald-500" style={{ width: `${c.percent}%` }} /></span>
                        <span className="w-24 text-right tabular-nums">{c.arrived}/{c.total} · {c.percent}%</span>
                      </button>
                    ))}
                  </CardContent>
                </Card>
              )}
            </>
          )}

          {(!noVerdict || data.students.some((x) => x.arrived_time || x.excused)) && (
            <section className="space-y-2">
              <div className="flex gap-2">
                <Input value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Ism bo'yicha qidirish…" className="min-w-0 flex-1" />
                {data.classes.length > 1 && (
                  <select value={cls} onChange={(e) => setCls(e.target.value)} aria-label="Sinf" className="w-32 rounded-md border bg-background px-2 text-sm">
                    <option value="">Hamma sinf</option>
                    {data.classes.map((c) => <option key={c.class_name} value={c.class_name}>{c.class_name}</option>)}
                  </select>
                )}
              </div>
              <div className="text-sm text-muted-foreground">
                {!noVerdict && filter !== "all" ? `${tiles.find(([k]) => k === filter)?.[1]}: ` : ""}{shown.length} ta o'quvchi
              </div>
              <div className="divide-y rounded-xl border">
                {shown.map((x) => (
                  <Link key={x.login} href={`/faceid/oquvchi?login=${encodeURIComponent(x.login)}`} className="block px-3 py-2.5 hover:bg-muted/50">
                    <div className="flex items-baseline justify-between gap-2">
                      <span className="min-w-0 truncate font-medium">{x.full_name}</span>
                      <span className="shrink-0 text-sm text-muted-foreground">{x.class_name}</span>
                    </div>
                    <div className="mt-1 flex flex-wrap items-center gap-1.5 text-xs">
                      {badges(x, noVerdict, date === today).map(([text, tone]) => <span key={text} className={`rounded-full px-2 py-0.5 font-medium ${tone}`}>{text}</span>)}
                      {x.arrived_time && <span className="tabular-nums text-muted-foreground">{x.arrived_time}{x.left_time && ` – ${x.left_time}`}</span>}
                      {x.excuse_reason && <span className="text-muted-foreground">{x.excuse_reason}{x.excused_by && ` (${x.excused_by})`}</span>}
                    </div>
                  </Link>
                ))}
                {shown.length === 0 && <div className="py-8 text-center text-sm text-muted-foreground">O'quvchi topilmadi</div>}
              </div>
            </section>
          )}
        </>
      )}
    </>
  );

  return (
    <div className="mx-auto max-w-3xl space-y-4">
      <div className="flex items-center justify-between gap-2">
        <h1 className="flex items-center gap-1 text-xl font-bold">
          {isManager && <Link href="/faceid"><Button variant="ghost" size="icon" aria-label="Face ID"><ArrowLeft className="h-5 w-5" /></Button></Link>}
          Kunlik hisobot
        </h1>
        <Link href="/faceid/sorov"><Button size="sm" variant="outline" className="gap-2"><ClipboardList className="h-4 w-4" /> So'rovlar</Button></Link>
      </div>

      <div className="flex items-center gap-2">
        <Button variant="outline" size="icon" aria-label="Oldingi kun" onClick={() => setDate(addDays(date, -1))}><ChevronLeft className="h-4 w-4" /></Button>
        <Popover open={picking} onOpenChange={setPicking}>
          <PopoverTrigger asChild>
            <Button variant="outline" className="min-w-0 flex-1 gap-2"><CalendarDays className="h-4 w-4 shrink-0" /><span className="truncate">{uzDayText(date)}{date.slice(0, 4) !== today.slice(0, 4) && ` ${date.slice(0, 4)}`}</span></Button>
          </PopoverTrigger>
          <PopoverContent className="w-auto p-0" align="center">
            <Calendar
              mode="single"
              selected={new Date(`${date}T00:00:00`)}
              defaultMonth={new Date(`${date}T00:00:00`)}
              onSelect={(d) => { if (d) { setDate(d.toLocaleDateString("en-CA")); setPicking(false); } }}
              disabled={(d) => d.toLocaleDateString("en-CA") > today}
            />
            {date !== today && <Button variant="ghost" className="w-full" onClick={() => { setDate(today); setPicking(false); }}>Bugunga qaytish</Button>}
          </PopoverContent>
        </Popover>
        <Button variant="outline" size="icon" aria-label="Keyingi kun" disabled={date >= today} onClick={() => setDate(addDays(date, 1))}><ChevronRight className="h-4 w-4" /></Button>
      </div>

      {isManager ? (
        <Tabs defaultValue="students" className="space-y-4">
          <TabsList className="grid h-11 w-full grid-cols-2">
            <TabsTrigger value="students" className="h-9">O'quvchilar</TabsTrigger>
            <TabsTrigger value="staff" className="h-9">O'qituvchilar</TabsTrigger>
          </TabsList>
          <TabsContent value="students" className="mt-0 space-y-4">{students}</TabsContent>
          <TabsContent value="staff" className="mt-0"><StaffReportTab date={date} /></TabsContent>
        </Tabs>
      ) : students}
    </div>
  );
}
