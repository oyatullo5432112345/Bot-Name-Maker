import { Fragment, useState, useEffect, useCallback, useRef } from "react";
import { useAuth } from "@/lib/use-auth";
import { useListClasses, getListClassesQueryKey } from "@workspace/api-client-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Loader2, Plus, Pencil, Trash2, CalendarDays, Upload, AlertTriangle, CheckCircle2, X } from "lucide-react";
import { useToast } from "@/hooks/use-toast";
import {
  Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter,
} from "@/components/ui/dialog";
import {
  Select, SelectContent, SelectItem, SelectTrigger, SelectValue,
} from "@/components/ui/select";
import { Label } from "@/components/ui/label";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { DEFAULT_PERIOD_TIMES, usePeriodTimes } from "@/lib/use-period-times";
import { COMMON_SUBJECTS, TEACHING_ROLES } from "@/modules/staff/staff-common";
import { shiftOf, shiftTime, useSchoolShifts } from "@/lib/use-school-shifts";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { LessonBreak } from "./lesson-break";
import { PeriodsSettingsCard } from "./periods-settings-card";
import { TeacherView } from "./teacher-timetable";
import { TimetableBulkSection } from "./timetable-bulk-section";
import { DAYS, subjectColor, type StaffItem, type TimetableEntry } from "./timetable-shared";

const API_BASE = import.meta.env.BASE_URL.replace(/\/$/, "") + "/api";
const getToken = () => localStorage.getItem("talim_auth_token");
const authHeaders = (): HeadersInit => {
  const t = getToken();
  return t ? { Authorization: `Bearer ${t}`, "Content-Type": "application/json" } : { "Content-Type": "application/json" };
};

// matchDay endi aniq moslikni tekshiradi.
// Avval "shanba" → "Seshanba" ni ham topardi (includes tufayli).
// Endi: avval to'liq moslik, keyin boshidan moslik — lekin faqat bitta nomzod bo'lsa.
function matchDay(raw: string): number | null {
  const norm = raw.trim().toLowerCase().replace(/[''`]/g, "").replace(/\s+/g, " ");
  if (!norm) return null;
  const normDays = DAYS.map(d => ({ id: d.id, key: d.name.toLowerCase().replace(/[''`]/g, "") }));
  // 1. To'liq moslik
  const exact = normDays.find(d => d.key === norm);
  if (exact) return exact.id;
  // 2. Boshidan moslik (masalan "dush" → "dushanba") — faqat bitta nomzod bo'lsa
  const starts = normDays.filter(d => d.key.startsWith(norm) || norm.startsWith(d.key));
  if (starts.length === 1) return starts[0]!.id;
  // 3. Bir nechta nomzod bo'lsa — eng uzun moslikni tanlaymiz
  if (starts.length > 1) {
    starts.sort((a, b) => b.key.length - a.key.length);
    return starts[0]!.id;
  }
  return null;
}

// Kunlik darslar soni
const PERIOD_COUNT = Object.keys(DEFAULT_PERIOD_TIMES).length;

// o'qituvchi ismini solishtirish — faqat includes emas, so'z chegarasi bilan
function matchTeacher(raw: string, staff: StaffItem[]): string | null {
  const q = raw.trim().toLowerCase().replace(/\s+/g, " ");
  if (!q) return null;
  // 1. To'liq moslik
  const exact = staff.find(s => s.full_name.toLowerCase() === q);
  if (exact) return exact.id;
  // 2. Har bir so'z bo'yicha moslik (ism yoki familiya)
  const qWords = q.split(" ").filter(w => w.length >= 2);
  if (qWords.length === 0) return null;
  let best: { id: string; score: number } | null = null;
  for (const s of staff) {
    const words = s.full_name.toLowerCase().split(" ").filter(w => w.length >= 2);
    let score = 0;
    for (const qw of qWords) {
      if (words.some(w => w === qw || w.startsWith(qw) || qw.startsWith(w))) score++;
    }
    if (score > 0 && (!best || score > best.score)) best = { id: s.id, score };
  }
  // Kamida bitta so'z mos kelsa va faqat bitta nomzod bo'lsa
  if (best && best.score >= 1) {
    const candidates = staff.filter(s => {
      const words = s.full_name.toLowerCase().split(" ").filter(w => w.length >= 2);
      return qWords.some(qw => words.some(w => w === qw || w.startsWith(qw) || qw.startsWith(w)));
    });
    if (candidates.length === 1) return candidates[0]!.id;
  }
  return null;
}

// ─── ADMIN/EDITOR VIEW ────────────────────────────────────────────────────────
export default function DarsJadvaliPage() {
  const { user } = useAuth();
  const isTeacher = TEACHING_ROLES.includes(user?.role ?? "");
  if (isTeacher && user?.id) {
    return <TeacherView userId={user.id} />;
  }
  return <AdminScheduleView />;
}

// ─── ADMIN/MUHARRIR KO'RINISHI ─────────────────────────────────────────────────
function AdminScheduleView() {
  const { data: shifts } = useSchoolShifts();
  const isTwoShift = !!shifts?.two;
  const [shiftSel, setShiftSel] = useState(1);
  const PERIOD_TIMES = usePeriodTimes(isTwoShift ? shiftSel : 1);
  const { user } = useAuth();
  const { toast } = useToast();
  const isEditor = ["admin", "director", "zam_direktor", "zavuch"].includes(user?.role ?? "");

  const { data: classes } = useListClasses({ query: { queryKey: getListClassesQueryKey() } });

  const [selectedClassId, setSelectedClassId] = useState<string>("");
  const [selectedDay, setSelectedDay] = useState<number>(() => new Date().getDay() || 1);
  const [timetable, setTimetable] = useState<TimetableEntry[]>([]);
  const [loading, setLoading] = useState(false);
  const [staff, setStaff] = useState<StaffItem[]>([]);

  const [dialogOpen, setDialogOpen] = useState(false);
  const [editEntry, setEditEntry] = useState<TimetableEntry | null>(null);
  const [formPeriod, setFormPeriod] = useState<string>("");
  const [formSubject, setFormSubject] = useState("");
  const [formTeacherId, setFormTeacherId] = useState("");
  const [saving, setSaving] = useState(false);
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [importing, setImporting] = useState(false);
  const [importResult, setImportResult] = useState<{
    total_parsed: number;
    saved: number;
    unmatched: { row: { class_name: string; subject: string }; reason: string }[];
  } | null>(null);

  const [textImportOpen, setTextImportOpen] = useState(false);
  const [scheduleText, setScheduleText] = useState("");
  const [textImporting, setTextImporting] = useState(false);

  const [smenaMap, setSmenaMap] = useState<Record<string, number>>({});
  const [bolimSel, setBolimSel] = useState<"all" | "boshlangich" | "yuqori">("all");

  useEffect(() => {
    if (!isTwoShift) return;
    void (async () => {
      const res = await fetch(`${API_BASE}/classes/smenalar`, { headers: authHeaders() }).catch(() => null);
      if (!res?.ok) return;
      const rows = await res.json() as { id: string; smena: number }[];
      setSmenaMap(Object.fromEntries(rows.map((r) => [r.id, r.smena])));
    })();
  }, [isTwoShift]);

  // Tanlangan sinf (o'quvchining o'z sinfi ham) qaysi smenada bo'lsa, o'sha bo'lim ochiladi
  useEffect(() => {
    const own = smenaMap[selectedClassId];
    if (own) setShiftSel(own);
  }, [selectedClassId, smenaMap]);
  const openShift = (n: number) => {
    setShiftSel(n);
    if ((smenaMap[selectedClassId] ?? 1) !== n) setSelectedClassId("");
  };
  const shift = shiftOf(shifts, isTwoShift ? shiftSel : 1);

  const gradeNum = (c: string): number => { const m = c.match(/^\s*(\d{1,2})/); return m ? parseInt(m[1]!, 10) : 999; };
  const classLetter = (c: string): string => c.replace(/^\s*\d{1,2}\s*-?\s*/, "");

  useEffect(() => {
    if (!isEditor) return; // ro'yxat faqat dars qo'shishda kerak
    void (async () => {
      const res = await fetch(`${API_BASE}/staff`, { headers: authHeaders() });
      if (res.ok) {
        const data = await res.json() as StaffItem[];
        setStaff(data);
      }
    })();
  }, [isEditor]);

  // O'quvchi sahifani ochganda o'z sinfi darhol ko'rinadi
  const ownClass = user?.role === "student" ? user.class_name : null;
  useEffect(() => {
    const own = ownClass && (classes as { id: string; name: string }[] | undefined)?.find((c) => c.name === ownClass);
    if (own) setSelectedClassId((cur) => cur || own.id);
  }, [classes, ownClass]);

  const loadTimetable = useCallback(async (classId: string) => {
    if (!classId) return;
    setLoading(true);
    try {
      const res = await fetch(`${API_BASE}/timetable?class_id=${classId}`, { headers: authHeaders() });
      if (res.ok) {
        const data = await res.json() as TimetableEntry[];
        setTimetable(data);
        return data; // yangi ma'lumotni qaytaramiz
      }
    } catch { /* ignore */ }
    finally { setLoading(false); }
    return null;
  }, []);

  useEffect(() => {
    if (selectedClassId) void loadTimetable(selectedClassId);
    else setTimetable([]);
  }, [selectedClassId, loadTimetable]);

  const dayEntries = timetable
    .filter(e => e.day_of_week === selectedDay)
    .sort((a, b) => a.period - b.period);

  const openAdd = (presetPeriod?: number) => {
    setEditEntry(null);
    setFormPeriod(presetPeriod ? String(presetPeriod) : "");
    setFormSubject("");
    setFormTeacherId("");
    setDialogOpen(true);
  };

  const openEdit = (entry: TimetableEntry) => {
    setEditEntry(entry);
    setFormPeriod(String(entry.period));
    setFormSubject(entry.subject);
    setFormTeacherId(entry.teacher_id ?? "");
    setDialogOpen(true);
  };

  const handleSave = async (keepOpen = false) => {
    if (!formPeriod || !formSubject.trim() || !selectedClassId) return;
    setSaving(true);
    try {
      if (editEntry) {
        const res = await fetch(`${API_BASE}/timetable/${editEntry.id}`, {
          method: "PUT",
          headers: authHeaders(),
          body: JSON.stringify({
            subject: formSubject.trim(),
            teacher_id: (formTeacherId && formTeacherId !== "none") ? formTeacherId : null,
          }),
        });
        if (!res.ok) {
          const d = await res.json() as { error?: string };
          toast({ variant: "destructive", title: "Xatolik", description: d.error });
        } else {
          toast({ title: "Saqlandi" });
          await loadTimetable(selectedClassId);
          setDialogOpen(false);
        }
      } else {
        const res = await fetch(`${API_BASE}/timetable`, {
          method: "POST",
          headers: authHeaders(),
          body: JSON.stringify({
            class_id: selectedClassId,
            day_of_week: selectedDay,
            period: Number(formPeriod),
            subject: formSubject.trim(),
            teacher_id: (formTeacherId && formTeacherId !== "none") ? formTeacherId : null,
          }),
        });
        if (!res.ok) {
          const d = await res.json() as { error?: string };
          toast({ variant: "destructive", title: "Xatolik", description: d.error });
        } else {
          toast({ title: "Qo'shildi" });
          const justAdded = Number(formPeriod);
          // yangi ma'lumotni await bilan olamiz
          const fresh = await loadTimetable(selectedClassId);
          if (keepOpen) {
            const used = new Set((fresh ?? []).filter(e => e.day_of_week === selectedDay).map(e => e.period));
            used.add(justAdded);
            let next = justAdded + 1;
            while (next <= PERIOD_COUNT && used.has(next)) next++;
            setFormPeriod(next <= PERIOD_COUNT ? String(next) : "");
            setFormSubject("");
            setFormTeacherId("");
          } else {
            setDialogOpen(false);
          }
        }
      }
    } catch {
      toast({ variant: "destructive", title: "Xatolik", description: "Server bilan bog'lanib bo'lmadi" });
    }
    setSaving(false);
  };

  const handleImportFile = async (file: File | null) => {
    if (!file) return;
    setImporting(true);
    setImportResult(null);
    try {
      const base64 = await new Promise<string>((resolve, reject) => {
        const reader = new FileReader();
        reader.onload = () => resolve((reader.result as string).split(",")[1] ?? "");
        reader.onerror = () => reject(new Error("Faylni o'qib bo'lmadi"));
        reader.readAsDataURL(file);
      });

      const res = await fetch(`${API_BASE}/timetable/import`, {
        method: "POST",
        headers: authHeaders(),
        body: JSON.stringify({ file_base64: base64, media_type: file.type }),
      });
      const data = await res.json();
      if (!res.ok) {
        toast({ variant: "destructive", title: "Xatolik", description: data.error ?? "Yuklashda xatolik" });
      } else {
        setImportResult(data);
        toast({ title: "Jadval yuklandi", description: `${data.saved} ta dars saqlandi` });
        if (selectedClassId) await loadTimetable(selectedClassId);
      }
    } catch {
      toast({ variant: "destructive", title: "Xatolik", description: "Server bilan bog'lanib bo'lmadi" });
    }
    setImporting(false);
    if (fileInputRef.current) fileInputRef.current.value = "";
  };

  // o'chirishdan oldin tasdiqlash
  const handleDelete = async (id: string) => {
    if (!confirm("Bu darsni o'chirishni tasdiqlaysizmi?")) return;
    try {
      const res = await fetch(`${API_BASE}/timetable/${id}`, {
        method: "DELETE",
        headers: authHeaders(),
      });
      if (res.ok) {
        toast({ title: "O'chirildi" });
        await loadTimetable(selectedClassId);
      } else {
        toast({ variant: "destructive", title: "O'chirib bo'lmadi" });
      }
    } catch {
      toast({ variant: "destructive", title: "Server bilan bog'lanib bo'lmadi" });
    }
  };

  // matndan yuklash — parallel so'rovlar (sekinlik tuzatildi)
  const handleTextImport = async () => {
    if (!selectedClassId || !scheduleText.trim()) return;
    setTextImporting(true);
    const lines = scheduleText.split("\n").map(l => l.trim()).filter(Boolean);
    const payloads: { line: string; body: Record<string, unknown> | null }[] = [];
    for (const line of lines) {
      const parts = line.split("|").map(p => p.trim());
      const dayRaw = parts[0] ?? "";
      const periodRaw = parts[1] ?? "";
      const subject = parts[2] ?? "";
      const teacherRaw = parts[3] ?? "";

      const day_of_week = matchDay(dayRaw);
      const period = Number(periodRaw);

      if (!day_of_week || !period || period < 1 || period > PERIOD_COUNT || !subject) {
        payloads.push({ line, body: null });
        continue;
      }
      const teacher_id = matchTeacher(teacherRaw, staff);
      payloads.push({
        line,
        body: { class_id: selectedClassId, day_of_week, period, subject, teacher_id },
      });
    }

    // Parallel yuboramiz (maksimal 5 ta bir vaqtda) — sekinlikni kamaytirish uchun
    let saved = 0;
    const failed: string[] = [];
    const CONCURRENCY = 5;
    for (let i = 0; i < payloads.length; i += CONCURRENCY) {
      const chunk = payloads.slice(i, i + CONCURRENCY);
      const results = await Promise.all(chunk.map(async (p) => {
        if (!p.body) return { ok: false, line: p.line };
        try {
          const res = await fetch(`${API_BASE}/timetable`, {
            method: "POST",
            headers: authHeaders(),
            body: JSON.stringify(p.body),
          });
          return { ok: res.ok, line: p.line };
        } catch {
          return { ok: false, line: p.line };
        }
      }));
      for (const r of results) {
        if (r.ok) saved++;
        else failed.push(r.line);
      }
    }

    setTextImporting(false);
    setTextImportOpen(false);
    setScheduleText("");
    await loadTimetable(selectedClassId);

    if (failed.length === 0) {
      toast({ title: "Muvaffaqiyatli", description: `${saved} ta dars jadvalga qo'shildi` });
    } else {
      toast({ variant: "destructive", title: `${saved} ta qo'shildi, ${failed.length} ta o'tmadi`, description: failed.slice(0, 3).join(" | ") });
    }
  };

  const usedPeriods = new Set(
    timetable.filter(e => e.day_of_week === selectedDay && (!editEntry || e.id !== editEntry.id))
      .map(e => e.period)
  );

  const selectedClassName = classes?.find((c: { id: string; name: string }) => c.id === selectedClassId)?.name ?? "";

  const sortedClasses = ([...((classes ?? []) as { id: string; name: string }[])]).sort((a, b) => {
    const ga = gradeNum(a.name), gb = gradeNum(b.name);
    if (ga !== gb) return ga - gb;
    return classLetter(a.name).localeCompare(classLetter(b.name), "uz");
  });
  const visibleClasses = sortedClasses.filter((c) => {
    const g = gradeNum(c.name);
    if (bolimSel === "boshlangich" && !(g >= 1 && g <= 4)) return false;
    if (bolimSel === "yuqori" && g < 5) return false;
    if (isTwoShift && (smenaMap[c.id] ?? 1) !== shiftSel) return false;
    return true;
  });

  const teacherStaff = staff.filter(s =>
    TEACHING_ROLES.includes(s.role) ||
    (["director", "zam_direktor", "zavuch"].includes(s.role) && s.can_teach === true)
  );

  return (
    <div className="space-y-6">
      {isEditor && <TimetableBulkSection onSaved={() => void loadTimetable(selectedClassId)} />}
      <PeriodsSettingsCard />
      <div>
        <h1 className="text-2xl font-bold tracking-tight">Dars jadvali</h1>
        <p className="text-muted-foreground mt-1">Sinflar bo'yicha haftalik dars jadvali</p>
      </div>

      <div className="space-y-3">
        {isTwoShift && (
          <Tabs value={String(shiftSel)} onValueChange={(v) => openShift(Number(v))}>
            <TabsList className="grid h-11 w-full grid-cols-2">
              <TabsTrigger value="1" className="h-9">1-smena</TabsTrigger>
              <TabsTrigger value="2" className="h-9">2-smena</TabsTrigger>
            </TabsList>
          </Tabs>
        )}
        {shift && (
          <h2 className="text-lg font-semibold tabular-nums">{isTwoShift ? `${shiftSel}-smena` : "Darslar"}: {shiftTime(shift)}</h2>
        )}
        {isTwoShift && shiftSel === 2 && isEditor && Object.keys(PERIOD_TIMES).length === 0 && (
          <p className="rounded-lg border border-amber-500/40 p-3 text-sm text-amber-700 dark:text-amber-300">
            2-smena dars vaqtlari kiritilmagan. Yuqoridagi "Dars vaqtlari" bo'limida belgilang.
          </p>
        )}
        <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
          <div className="flex flex-wrap items-center gap-1.5">
            <span className="text-xs text-muted-foreground mr-1">Bo'lim:</span>
            {([["all", "Hammasi"], ["boshlangich", "Boshlang'ich (1–4)"], ["yuqori", "Yuqori (5+)"]] as const).map(([val, lbl]) => (
              <Button key={val} size="sm" variant={bolimSel === val ? "secondary" : "ghost"} className="h-7 px-2.5 text-xs" onClick={() => setBolimSel(val)}>{lbl}</Button>
            ))}
          </div>
        </div>

        <div className="flex flex-wrap gap-1.5">
          {visibleClasses.length === 0 ? (
            <span className="text-sm text-muted-foreground">Bu filtrda sinf topilmadi</span>
          ) : (
            visibleClasses.map((c) => (
              <Button
                key={c.id}
                size="sm"
                variant={selectedClassId === c.id ? "default" : "outline"}
                className="h-8"
                onClick={() => setSelectedClassId(c.id)}
              >
                {c.name}
              </Button>
            ))
          )}
        </div>

        {selectedClassId && isEditor && (
          <div className="flex flex-wrap gap-2 pt-1">
            <Button variant="outline" size="sm" onClick={() => openAdd()}>
              <Plus className="w-4 h-4 mr-2" />
              Dars qo'shish
            </Button>
            <Button variant="outline" size="sm" onClick={() => setTextImportOpen(true)}>
              <Upload className="w-4 h-4 mr-2" />
              Matndan yuklash
            </Button>
          </div>
        )}
      </div>

      {isEditor && (
        <Card className="border-dashed">
          <CardContent className="py-4">
            <div className="flex flex-col sm:flex-row sm:items-center gap-3 justify-between">
              <div>
                <p className="font-medium text-sm">Dars jadvalini yuklab, avtomatik to'ldirish</p>
                <p className="text-xs text-muted-foreground mt-0.5">
                  Rasmiy dars jadvali rasmi yoki PDF faylini yuklang — barcha sinflar, o'qituvchilar va soatlar avtomatik kiritiladi.
                </p>
              </div>
              <div className="flex items-center gap-2">
                <input
                  ref={fileInputRef}
                  type="file"
                  accept="image/*,application/pdf"
                  className="hidden"
                  onChange={(e) => void handleImportFile(e.target.files?.[0] ?? null)}
                />
                <Button onClick={() => fileInputRef.current?.click()} disabled={importing}>
                  {importing ? <Loader2 className="w-4 h-4 mr-2 animate-spin" /> : <Upload className="w-4 h-4 mr-2" />}
                  {importing ? "O'qilmoqda..." : "Jadval faylini yuklash"}
                </Button>
              </div>
            </div>
            {/* ── yuklash natijasi yaxshiroq ko'rsatiladi */}
            {importResult && (
              <div className="mt-3 text-sm rounded-lg bg-secondary/50 p-3">         
                <div className="flex items-start justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <CheckCircle2 className="w-4 h-4 text-green-600 dark:text-green-400 shrink-0" />
                    <span className="font-medium text-green-700 dark:text-green-300">
                      {importResult.saved} ta dars saqlandi
                    </span>
                  </div>
                  <button
                    onClick={() => setImportResult(null)}
                    className="text-muted-foreground hover:text-foreground"
                    title="Yopish"
                  >
                    <X className="w-4 h-4" />
                  </button>
                </div>
                <p className="text-xs text-muted-foreground mt-1">
                  {importResult.total_parsed} tasi rasmda topildi
                </p>
                {importResult.unmatched.length > 0 && (
                  <div className="mt-2 text-amber-700 dark:text-amber-300">
                    <p className="font-medium flex items-center gap-1.5">
                      <AlertTriangle className="w-3.5 h-3.5" />
                      {importResult.unmatched.length} ta qatorni qo'lda tekshiring:
                    </p>
                    <ul className="list-disc pl-5 mt-1 space-y-0.5 text-xs">
                      {importResult.unmatched.map((u, i) => (
                        <li key={i}>{u.row.class_name} — {u.row.subject}: {u.reason}</li>
                      ))}
                    </ul>
                  </div>
                )}
              </div>
            )}
          </CardContent>
        </Card>
      )}

      {!selectedClassId ? (
        <Card>
          <CardContent className="py-12 text-center text-muted-foreground">
            <CalendarDays className="w-8 h-8 mx-auto mb-3 opacity-40" />
            Dars jadvalini ko'rish uchun sinf tanlang
          </CardContent>
        </Card>
      ) : (
        <div className="space-y-4">
          <div className="flex flex-wrap gap-2">
            {DAYS.map(day => {
              const isToday = day.id === (new Date().getDay() === 0 ? 1 : new Date().getDay());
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
                {selectedClassName} — {DAYS.find(d => d.id === selectedDay)?.name}
              </CardTitle>
            </CardHeader>
            <CardContent>
              {loading ? (
                <div className="flex justify-center py-8">
                  <Loader2 className="w-5 h-5 animate-spin text-primary" />
                </div>
              ) : (!isEditor && dayEntries.length === 0) ? (
                <div className="text-center py-8 text-muted-foreground text-sm">
                  Bu kun uchun dars kiritilmagan
                </div>
              ) : (
                <div className="space-y-2">
                  {Array.from({ length: PERIOD_COUNT }, (_, i) => i + 1).map((p) => {
                    const entry = dayEntries.find(e => e.period === p);
                    // Tanaffus: tahrirlovchiga hamma darslar orasida, boshqalarga faqat ketma-ket ikki dars orasida
                    const pause = p > 1 && (isEditor || (entry && dayEntries.some(e => e.period === p - 1)))
                      ? <LessonBreak before={PERIOD_TIMES[p - 1]} after={PERIOD_TIMES[p]} /> : null;
                    if (!entry) {
                      if (!isEditor) return null;
                      return (
                        <Fragment key={`empty-${p}`}>
                        {pause}
                        <button
                          type="button"
                          onClick={() => openAdd(p)}
                          className="flex w-full items-center gap-4 rounded-lg border border-dashed bg-muted/20 px-4 py-3 text-left text-muted-foreground hover:bg-accent/40 hover:text-foreground transition-colors"
                        >
                          <div className="text-center min-w-[2.5rem]">
                            <div className="text-lg font-bold">{p}</div>
                            <div className="text-xs">dars</div>
                          </div>
                          <div className="border-l pl-4 flex items-center gap-2">
                            <Plus className="w-4 h-4" />
                            <span className="text-sm">{PERIOD_TIMES[p] ? `${PERIOD_TIMES[p]} — dars qo'shish` : "Dars qo'shish"}</span>
                          </div>
                        </button>
                        </Fragment>
                      );
                    }
                    return (
                      <Fragment key={entry.id}>
                      {pause}
                      <div
                        className="relative flex items-center justify-between rounded-lg border bg-card px-4 py-3 hover:bg-accent/30 transition-colors overflow-hidden"
                      >
                        <div className={`absolute left-0 top-0 bottom-0 w-1 bg-gradient-to-b ${subjectColor(entry.subject)}`} />
                        <div className="flex items-center gap-4 flex-1 min-w-0">
                          <div className="text-center min-w-[2.5rem]">
                            <div className="text-lg font-bold text-primary">{entry.period}</div>
                            <div className="text-xs text-muted-foreground">dars</div>
                          </div>
                          <div className="border-l pl-4 flex-1 min-w-0">
                            <div className="font-medium truncate">{entry.subject}</div>
                            <div className="text-xs text-muted-foreground truncate">
                              {PERIOD_TIMES[entry.period] ?? "Vaqti belgilanmagan"} · {entry.teacher_name ?? "O'qituvchi belgilanmagan"}
                            </div>
                          </div>
                        </div>
                        {isEditor && (
                          <div className="flex gap-1 shrink-0">
                            <Button
                              variant="ghost"
                              size="icon"
                              className="h-8 w-8 text-muted-foreground hover:text-foreground"
                              onClick={() => openEdit(entry)}
                            >
                              <Pencil className="w-3.5 h-3.5" />
                            </Button>
                            <Button
                              variant="ghost"
                              size="icon"
                              className="h-8 w-8 text-destructive hover:bg-destructive/10"
                              onClick={() => void handleDelete(entry.id)}
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </Button>
                          </div>
                        )}
                      </div>
                      </Fragment>
                    );
                  })}
                </div>
              )}
            </CardContent>
          </Card>
        </div>
      )}

      {/* ── Dars qo'shish/tahrirlash dialogi ── */}
      <Dialog open={dialogOpen} onOpenChange={setDialogOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>{editEntry ? "Darsni tahrirlash" : "Yangi dars qo'shish"}</DialogTitle>
          </DialogHeader>
          <div className="space-y-4 py-2">
            {!editEntry && (
              <div className="space-y-1">
                <Label>Dars raqami</Label>
                <Select value={formPeriod} onValueChange={setFormPeriod}>
                  <SelectTrigger>
                    <SelectValue placeholder="Tanlang..." />
                  </SelectTrigger>
                  <SelectContent>
                    {Array.from({ length: PERIOD_COUNT }, (_, i) => i + 1).map(p => (
                      <SelectItem key={p} value={String(p)} disabled={usedPeriods.has(p)}>
                        {p}-dars{PERIOD_TIMES[p] && ` — ${PERIOD_TIMES[p]}`}
                        {usedPeriods.has(p) ? " (band)" : ""}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            )}
            <div className="space-y-1">
              <Label>Fan nomi</Label>
              <Select value={formSubject} onValueChange={setFormSubject}>
                <SelectTrigger>
                  <SelectValue placeholder="Fan tanlang..." />
                </SelectTrigger>
                <SelectContent>
                  {COMMON_SUBJECTS.map(s => (
                    <SelectItem key={s} value={s}>{s}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
              <Input
                placeholder="Yoki boshqa fan nomi kiriting..."
                value={formSubject}
                onChange={e => setFormSubject(e.target.value)}
                className="mt-1"
              />
            </div>
            <div className="space-y-1">
              <Label>O'qituvchi (fan o'qituvchilari)</Label>
              <Select value={formTeacherId} onValueChange={setFormTeacherId}>
                <SelectTrigger>
                  <SelectValue placeholder="O'qituvchi tanlang..." />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="none">— Belgilanmagan —</SelectItem>
                  {teacherStaff.map(s => (
                    <SelectItem key={s.id} value={s.id}>{s.full_name}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          </div>
          <DialogFooter className="gap-2 sm:gap-2">
            <Button variant="outline" onClick={() => setDialogOpen(false)}>Bekor qilish</Button>
            {!editEntry && (
              <Button
                variant="secondary"
                onClick={() => void handleSave(true)}
                disabled={saving || !formSubject.trim() || !formPeriod}
              >
                {saving && <Loader2 className="w-4 h-4 mr-2 animate-spin" />}
                Saqlab, yana qo'shish
              </Button>
            )}
            <Button
              onClick={() => void handleSave(false)}
              disabled={saving || !formSubject.trim() || (!editEntry && !formPeriod)}
            >
              {saving && <Loader2 className="w-4 h-4 mr-2 animate-spin" />}
              Saqlash
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* ── Matndan yuklash dialogi ── */}
      <Dialog open={textImportOpen} onOpenChange={setTextImportOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>{selectedClassName} — Matndan jadval yuklash</DialogTitle>
          </DialogHeader>
          <div className="space-y-2 py-2">
            <Label>Har bir darsni yangi qatorga yozing</Label>
            <Textarea
              placeholder={"Dushanba | 1 | Matematika | Aliyeva Gulnora\nDushanba | 2 | Ona tili\nSeshanba | 1 | Tarix | Karimov Bobur"}
              rows={8}
              value={scheduleText}
              onChange={e => setScheduleText(e.target.value)}
              className="font-mono text-sm"
            />
            <p className="text-xs text-muted-foreground leading-relaxed">
              Format: <span className="font-mono">Kun | Dars raqami | Fan | O'qituvchi</span> — o'qituvchi ixtiyoriy,
              yozgan ismingiz xodimlar ro'yxati bilan avtomatik solishtiriladi. Band bo'lgan soat bo'lsa, eskisi yangisi bilan almashadi.
            </p>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setTextImportOpen(false)}>Bekor qilish</Button>
            <Button onClick={handleTextImport} disabled={textImporting || !scheduleText.trim()}>
              {textImporting && <Loader2 className="w-4 h-4 mr-2 animate-spin" />}
              Jadvalga qo'shish
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
            }
