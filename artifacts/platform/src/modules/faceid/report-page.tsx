// Face ID — kunlik hisobot: istalgan kun, sinf va holat bo'yicha; Excel yoki Word qilib yuklab olish.
import { Fragment, useEffect, useMemo, useState } from "react";
import { Link } from "wouter";
import { ArrowLeft, CalendarDays, ChevronLeft, ChevronRight, ClipboardList, Download, Loader2 } from "lucide-react";
import { ClassChips } from "@/components/class-chips";
import { Button } from "@/components/ui/button";
import { Calendar } from "@/components/ui/calendar";
import { Input } from "@/components/ui/input";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { toast } from "@/hooks/use-toast";
import { api } from "@/lib/face";
import { useAuth } from "@/lib/use-auth";
import { addDays, uzDayText, uzToday } from "@/lib/uz-date";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { downloadDayReport } from "./report-download";
import { Chiziq, HukmsizKun, Holat, KARTA, Kataklar, Kutish, Qidiruv, Otishlar, VaqtUstuni, Xato, type Katak, type Otish, type Rang } from "./report-parts";
import { StaffReportTab } from "./staff-report";

interface Student {
  login: string; full_name: string; class_name: string; pending: boolean;
  arrived_time: string | null; left_time: string | null; status: string;
  left_early: boolean; no_exit: boolean;
  excused: boolean; excuse_reason: string; excused_by: string; exit_approved: boolean; otishlar: Otish[];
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
function badges(s: Student, noVerdict: boolean, today: boolean): [string, Rang][] {
  if (!s.arrived_time) return [s.excused ? ["Sababli", "sariq"] : noVerdict ? ["Belgilanmagan", "kulrang"] : s.pending ? ["Darsi boshlanmagan", "kulrang"] : today ? ["Kelmagan", "qizil"] : ["Sababsiz", "qizil"]];
  const out: [string, Rang][] = [s.status === "late" ? ["Kech keldi", "sariq"] : ["Keldi", "yashil"]];
  if (s.left_time && permitted(s)) out.push(["Ruxsat bilan ketdi", "kulrang"]);
  else if (s.left_early) out.push(["Erta ketdi", "qizil"]);
  else if (s.no_exit) out.push(["Chiqishi belgilanmagan", "kulrang"]);
  return out;
}

const BIR_SAFAR = 60; // ro'yxatda birdaniga ko'rinadigan o'quvchilar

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
  const [yuklash, setYuklash] = useState(false);
  const [fayl, setFayl] = useState({ kun: date, sinf: "" });
  const [nechta, setNechta] = useState(BIR_SAFAR);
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
      await downloadDayReport(fayl.kun, format, isManager ? fayl.sinf : "");
      setYuklash(false);
    } catch (e) {
      toast({ variant: "destructive", title: "Yuklab bo'lmadi", description: (e as Error).message });
    } finally {
      setSaving(false);
    }
  };

  // Ta'tilda yoki hech kim belgilanmagan kunda "sababsiz" degan hukm chiqarilmaydi
  const noVerdict = !!data && (data.holiday || data.summary.arrived === 0);
  const sinf = noVerdict ? "" : cls; // bunday kunda sinf tanlovi ko'rinmaydi
  // Sinf tanlansa, sonlar ham shu sinfniki bo'ladi
  const s = useMemo(() => {
    if (!data || !sinf) return data?.summary;
    const l = data.students.filter((x) => x.class_name === sinf), son = (f: (x: Student) => boolean) => l.filter(f).length;
    return { total: l.length, arrived: son((x) => !!x.arrived_time), left: son((x) => !!x.left_time), late: son(MATCH.late), left_early: son(MATCH.early), no_exit: son(MATCH.no_exit), excused_absent: son(MATCH.excused), unexcused_absent: son(MATCH.unexcused) };
  }, [data, sinf]);
  useEffect(() => setNechta(BIR_SAFAR), [date, cls, filter, search]);
  const shown = useMemo(() => {
    const q = search.trim().toLowerCase();
    return (data?.students ?? []).filter((x) =>
      (!sinf || x.class_name === sinf) && (!q || x.full_name.toLowerCase().includes(q)) &&
      (noVerdict ? !!x.arrived_time || x.excused : MATCH[filter](x)));
  }, [data, sinf, search, filter, noVerdict]);

  const sinfNomi = data?.classes.length ? sinf || (data.classes.length > 1 ? "Hamma sinf" : data.classes[0]!.class_name) : "";
  const kataklar: Katak<Filter>[] = s ? [
    ["all", "Jami", s.total],
    ["unexcused", date === today ? "Kelmagan" : "Sababsiz", s.unexcused_absent, "qizil"],
    ["excused", "Sababli", s.excused_absent, "sariq"],
    ["late", "Kechikkan", s.late, "sariq"],
    ["early", "Erta ketgan", s.left_early, "qizil"],
    ["no_exit", "Chiqmagan", s.no_exit, "kulrang"],
  ] : [];
  const yil = date.slice(0, 4) !== today.slice(0, 4) ? ` ${date.slice(0, 4)}` : "";

  const students = (
    <>
      {error && <Xato matn={error} />}
      {!data && !error && <Kutish />}
      {data && s && (
        <>
          {!noVerdict && <ClassChips hammasi={{ done: data.summary.arrived, total: data.summary.total }} classes={data.classes.map((c) => ({ class_name: c.class_name, done: c.arrived, total: c.total }))} value={cls} onChange={setCls} />}
          <section className={KARTA}>
            <div className="space-y-3 p-4">
              <div className="flex min-h-11 items-center justify-between gap-3">
                <div className="min-w-0">
                  <h2 className="text-lg font-bold leading-tight">{sinfNomi || "O'quvchilar"}</h2>
                  <p className="text-sm tabular-nums text-muted-foreground"><span data-ru="Пришли">Keldi</span> <b className="text-foreground">{s.arrived}</b> / {s.total}{s.left > 0 && <>, <span data-ru="ушли">ketdi</span> <b className="text-foreground">{s.left}</b></>}</p>
                </div>
                {!!sinfNomi && <Button variant="outline" onClick={() => { setFayl({ kun: date, sinf }); setYuklash(true); }} className="h-11 shrink-0 rounded-xl"><Download className="mr-1.5 h-4 w-4" /> Yuklash</Button>}
              </div>
              {noVerdict ? (
                <HukmsizKun nom={data.holiday ? "Ta'til kuni" : "Hech kim belgilanmagan"} izoh={data.holiday ? "Kelmaganlar hisoblanmaydi." : date === today ? "Bugun hali yozuv yo'q." : "Bu kuni yozuv yo'q, kelmaganlar hisoblanmaydi."} />
              ) : (
                <>
                  <Chiziq jami={s.total} bolaklar={[["yashil", s.arrived], ["sariq", s.excused_absent], ["qizil", s.unexcused_absent]]} />
                  <Kataklar qator={kataklar} tanlangan={filter} tanla={(k) => setFilter(k)} />
                </>
              )}
            </div>
            {(!noVerdict || data.students.some((x) => x.arrived_time || x.excused)) && (
              <>
                <div className="border-t px-4 py-3"><Qidiruv qiymat={search} yoz={setSearch} /></div>
                {shown.length > 0 && <ul className="border-t">
                  {shown.slice(0, nechta).map((x, i, l) => {
                    const c = l[i - 1]?.class_name === x.class_name ? null : data.classes.find((k) => k.class_name === x.class_name);
                    return (
                      <Fragment key={x.login}>
                        {c && (
                          <li className="flex items-center gap-2 border-b bg-muted px-4 py-2 text-[13px] text-muted-foreground">
                            <span className="min-w-0 flex-1"><b className="text-[15px] text-foreground">{c.class_name}</b> <span className="tabular-nums">{c.arrived}/{c.total}</span></span>
                            <span className="w-12 shrink-0 text-center" data-ru="Приход">Keldi</span><span className="w-12 shrink-0 text-center" data-ru="Уход">Ketdi</span>
                          </li>
                        )}
                        <li className="border-b last:border-b-0">
                          <Link href={`/faceid/oquvchi?login=${encodeURIComponent(x.login)}`} className="flex min-h-14 items-center gap-2 px-4 py-2 transition-colors hover:bg-muted/50">
                            <span className="min-w-0 flex-1">
                              <span className="block break-words font-medium leading-snug">{x.full_name}</span>
                              <span className="mt-0.5 flex flex-wrap items-center gap-x-2.5 text-[13px]">
                                {badges(x, noVerdict, date === today).map(([nom, rang]) => <Holat key={nom} nom={nom} rang={rang} />)}
                                {x.excuse_reason && <span className="text-muted-foreground">{x.excuse_reason}{x.excused_by && ` (${x.excused_by})`}</span>}
                              </span>
                              <Otishlar l={x.otishlar} />
                            </span>
                            <VaqtUstuni vaqt={x.arrived_time} rang={x.status === "late" ? "sariq" : "yashil"} />
                            <VaqtUstuni vaqt={x.left_time} rang={x.left_early && !permitted(x) ? "qizil" : undefined} />
                          </Link>
                        </li>
                      </Fragment>
                    );
                  })}
                </ul>}
                {shown.length > nechta && <button type="button" onClick={() => setNechta(nechta + 200)} className="h-12 w-full border-t text-sm font-semibold text-primary hover:bg-muted/50">{`Yana ko'rsatish: ${shown.length - nechta}`}</button>}
                {shown.length === 0 && <p className="px-4 py-8 text-center text-sm text-muted-foreground">O'quvchi topilmadi</p>}
              </>
            )}
          </section>
        </>
      )}
    </>
  );

  return (
    <div className="mx-auto max-w-3xl space-y-4">
      <header className="flex items-center gap-2">
        {isManager && <Link href="/faceid" aria-label="Face ID bo'limiga qaytish" className="orqaga-havola -ml-2 flex h-11 w-11 shrink-0 items-center justify-center rounded-xl hover:bg-muted"><ArrowLeft className="h-5 w-5" /></Link>}
        <h1 className="min-w-0 flex-1 text-xl font-extrabold leading-tight tracking-tight sm:text-2xl">Kunlik hisobot</h1>
        <Button asChild variant="outline" className="h-11 shrink-0 rounded-xl"><Link href="/faceid/sorov"><ClipboardList className="mr-1.5 h-4 w-4" /> So'rovlar</Link></Button>
      </header>

      <div className="flex h-12 items-stretch overflow-hidden rounded-xl border bg-card">
        <button type="button" aria-label="Oldingi kun" onClick={() => setDate(addDays(date, -1))} className="flex w-12 shrink-0 items-center justify-center hover:bg-muted"><ChevronLeft className="h-5 w-5" /></button>
        <Popover open={picking} onOpenChange={setPicking}>
          <PopoverTrigger asChild>
            <button type="button" className="flex min-w-0 flex-1 items-center justify-center gap-2 border-x text-[15px] font-semibold hover:bg-muted"><CalendarDays className="h-4 w-4 shrink-0 text-muted-foreground" /><span className="truncate">{uzDayText(date)}{yil}</span></button>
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
        <button type="button" aria-label="Keyingi kun" disabled={date >= today} onClick={() => setDate(addDays(date, 1))} className="flex w-12 shrink-0 items-center justify-center hover:bg-muted disabled:opacity-35"><ChevronRight className="h-5 w-5" /></button>
      </div>

      {isManager ? (
        <Tabs defaultValue="students" className="space-y-4">
          <TabsList className="grid h-12 w-full grid-cols-2 rounded-xl">
            <TabsTrigger value="students" className="h-10 rounded-lg">O'quvchilar</TabsTrigger>
            <TabsTrigger value="staff" className="h-10 rounded-lg">O'qituvchilar</TabsTrigger>
          </TabsList>
          <TabsContent value="students" className="mt-0 space-y-4">{students}</TabsContent>
          <TabsContent value="staff" className="mt-0"><StaffReportTab date={date} /></TabsContent>
        </Tabs>
      ) : students}

      <Dialog open={yuklash} onOpenChange={setYuklash}>
        <DialogContent aria-describedby={undefined} className="w-[calc(100%-1.5rem)] max-w-md rounded-2xl p-4">
          <DialogHeader className="pr-8 text-left"><DialogTitle>Hisobotni yuklash</DialogTitle></DialogHeader>
          <div className="space-y-3">
            <label className="block space-y-1.5 text-sm font-medium"><span>Qaysi kun</span>
              <Input type="date" max={today} value={fayl.kun} onChange={(e) => { if (e.target.value) setFayl({ ...fayl, kun: e.target.value }); }} className="h-12 rounded-xl" />
            </label>
            {isManager && data && data.classes.length > 1 && (
              <label className="block space-y-1.5 text-sm font-medium"><span>Qaysi sinf</span>
                <select value={fayl.sinf} onChange={(e) => setFayl({ ...fayl, sinf: e.target.value })} className="h-12 w-full rounded-xl border bg-background px-3 text-base">
                  <option value="">Hamma sinf</option>
                  {data.classes.map((c) => <option key={c.class_name} value={c.class_name}>{c.class_name}</option>)}
                </select>
              </label>
            )}
            <p className="text-sm text-muted-foreground">Har o'quvchi nechida kelgani, ketgani va hamma o'tishlari sinflar bo'yicha yoziladi.</p>
          </div>
          <div className="grid grid-cols-2 gap-2">
            <Button className="h-12 rounded-xl" disabled={saving} onClick={() => void download("xlsx")}>{saving ? <Loader2 className="mr-1.5 h-4 w-4 animate-spin" /> : <Download className="mr-1.5 h-4 w-4" />} Excel</Button>
            <Button variant="outline" className="h-12 rounded-xl" disabled={saving} onClick={() => void download("doc")}>Word</Button>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}
