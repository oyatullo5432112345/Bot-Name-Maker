// Face ID — o'quvchilar yuzini ro'yxatga olish (sinf rahbari / admin).
// Kamera 7 ta burchakdan namuna oladi → 128 sonli yuz izlari serverga yuboriladi. Rasm saqlanmaydi.

import { useEffect, useState } from "react";
import { Link } from "wouter";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { ClassChips } from "@/components/class-chips";
import { ArrowLeft, Camera, CheckCircle2, ChevronDown, Loader2, Search, Trash2, UserPlus } from "lucide-react";
import { toast } from "@/hooks/use-toast";
import { useAuth } from "@/lib/use-auth";
import { api } from "@/lib/face";
import { currentViewMaktab } from "@/lib/view-school";
import { CaptureDialog, type StudentRow } from "./capture-dialog";
import { SAMPLES } from "./face-samples";
import { SampleCheckCard } from "./sample-check-card";
import { tasdiqla } from "@/lib/tasdiq";

interface ClassRow { class_name: string; total: number; enrolled: number }

export default function FaceEnrollPage() {
  const qc = useQueryClient();
  const { user } = useAuth();
  const isManager = !!user && ["admin", "director", "zam_direktor", "zavuch"].includes(user.role);
  const canCheck = isManager && (user.role !== "admin" || !!currentViewMaktab()); // turli maktab yuzlari bir-biri bilan solishtirilmaydi
  const [cls, setCls] = useState<string>("");
  const [search, setSearch] = useState("");
  const [active, setActive] = useState<StudentRow | null>(null);
  const [retaken, setRetaken] = useState<ReadonlySet<string>>(new Set()); // shu safar qayta olinganlar
  const [ochiq, setOchiq] = useState<boolean | null>(null); // olinganlar ro'yxati; null: qolgani bo'lmasa o'zi ochiq

  const classes = useQuery<ClassRow[]>({
    queryKey: ["faceid-classes"],
    queryFn: () => api<ClassRow[]>("/faceid/classes"),
  });

  useEffect(() => {
    // Ish qolgan birinchi sinf ochiladi
    if (!cls && classes.data?.length) setCls((classes.data.find((c) => c.enrolled < c.total) ?? classes.data[0]!).class_name);
  }, [classes.data, cls]);

  const students = useQuery<StudentRow[]>({
    queryKey: ["faceid-students", cls],
    queryFn: () => api<StudentRow[]>(`/faceid/students?class_name=${encodeURIComponent(cls)}`),
    enabled: !!cls,
  });

  const refresh = () => {
    void qc.invalidateQueries({ queryKey: ["faceid-students"] });
    void qc.invalidateQueries({ queryKey: ["faceid-classes"] });
  };

  const remove = async (s: StudentRow) => {
    if (!(await tasdiqla({ savol: "Yuz ma'lumoti o'chirilsinmi?", matn: `${s.full_name} qaytadan ro'yxatdan o'tishi kerak bo'ladi.`, tugma: "O'chirish" }))) return;
    try {
      await api(`/faceid/enroll/${encodeURIComponent(s.login)}`, { method: "DELETE" });
      toast({ title: "O'chirildi", description: s.full_name });
      refresh();
    } catch (e) {
      toast({ variant: "destructive", title: "Xatolik", description: (e as Error).message });
    }
  };

  const matches = (s: StudentRow) => s.full_name.toLowerCase().includes(search.toLowerCase());
  const all = students.data ?? [];
  const notEnrolled = all.filter((s) => !s.enrolled && matches(s));
  const enrolled = all.filter((s) => s.enrolled && matches(s));
  const done = all.filter((s) => s.enrolled).length;
  const total = all.length;
  const olinganlarOchiq = ochiq ?? (notEnrolled.length === 0 || !!search);

  const renderRow = (s: StudentRow) => (
    <li key={s.login} className="flex min-h-14 items-center gap-1 py-1.5 pl-4 pr-2">
      <div className="min-w-0 flex-1 pr-2">
        <p className="break-words font-medium leading-snug">{s.full_name}</p>
        {s.enrolled && s.samples < SAMPLES && <p className="text-[13px] leading-snug text-amber-700 dark:text-amber-400">{`${s.samples} ta burchak bor, qayta oling`}</p>}
      </div>
      {s.enrolled ? (
        <>
          <Button size="icon" variant="ghost" className="h-11 w-11 shrink-0" onClick={() => setActive(s)} title="Qayta olish" aria-label={`${s.full_name}: yuzini qayta olish`}><Camera className="h-5 w-5" /></Button>
          <Button size="icon" variant="ghost" className="h-11 w-11 shrink-0 text-muted-foreground hover:text-destructive" onClick={() => void remove(s)} title="O'chirish" aria-label={`${s.full_name}: yuz ma'lumotini o'chirish`}><Trash2 className="h-5 w-5" /></Button>
        </>
      ) : (
        <Button className="mr-2 h-11 shrink-0 rounded-xl" aria-label={`${s.full_name}: yuzini olish`} onClick={() => setActive(s)}><UserPlus className="mr-1.5 h-4 w-4" /> Yuzni olish</Button>
      )}
    </li>
  );

  return (
  <div className="space-y-4">
      <header className="flex items-center gap-2">
        {isManager && <Link href="/faceid" aria-label="Face ID bo'limiga qaytish" className="orqaga-havola -ml-2 flex h-11 w-11 shrink-0 items-center justify-center rounded-xl hover:bg-muted"><ArrowLeft className="h-5 w-5" /></Link>}
        <div className="min-w-0">
          <h1 className="text-xl font-extrabold leading-tight tracking-tight sm:text-2xl">Yuzlarni ro'yxatga olish</h1>
          <p className="text-sm text-muted-foreground">Har kimga bir marta, 15 soniya</p>
        </div>
      </header>

      <ClassChips classes={(classes.data ?? []).map((c) => ({ class_name: c.class_name, done: c.enrolled, total: c.total }))} value={cls} onChange={(v) => { setCls(v); setOchiq(null); }} />

      {(classes.isLoading || students.isLoading) && <div className="flex justify-center py-10"><Loader2 className="w-6 h-6 animate-spin" /></div>}
      {classes.isError && <div className="text-destructive text-sm">{(classes.error as Error).message}</div>}

      {cls && total > 0 && (
        <section className="overflow-hidden rounded-2xl border bg-card shadow-sm">
          <div className="p-4">
            <div className="flex items-baseline justify-between gap-3">
              <h2 className="text-lg font-bold">{cls}</h2>
              <p className="flex items-center gap-1.5 text-sm font-semibold tabular-nums">{done === total ? <><CheckCircle2 className="h-4 w-4 text-emerald-500" /> {`Hammasi olingan: ${total}`}</> : `${done} / ${total} olingan`}</p>
            </div>
            <label className="relative mt-3 block">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
              <Input placeholder="Ism bo'yicha qidirish" value={search} onChange={(e) => setSearch(e.target.value)} className="h-11 rounded-xl pl-9" />
            </label>
          </div>
          {notEnrolled.length > 0 && (
            <>
              <h3 className="border-t bg-muted/50 px-4 py-2 text-sm font-semibold">{`Yuzi olinmagan: ${notEnrolled.length}`}</h3>
              <ul className="lg:grid lg:grid-cols-2 [&>li]:border-b lg:[&>li:nth-child(odd)]:border-r">{notEnrolled.map(renderRow)}</ul>
            </>
          )}
          {enrolled.length > 0 && (
            <>
              <button type="button" aria-expanded={olinganlarOchiq} onClick={() => setOchiq(!olinganlarOchiq)} className="flex min-h-11 w-full items-center justify-between border-t bg-muted/50 px-4 text-left text-sm font-semibold hover:bg-muted">
                {`Yuzi olingan: ${enrolled.length}`}<ChevronDown className={`h-5 w-5 text-muted-foreground transition-transform ${olinganlarOchiq ? "rotate-180" : ""}`} />
              </button>
              {olinganlarOchiq && <ul className="border-t lg:grid lg:grid-cols-2 [&>li]:border-b lg:[&>li:nth-child(odd)]:border-r">{enrolled.map(renderRow)}</ul>}
            </>
          )}
          {notEnrolled.length + enrolled.length === 0 && <p className="border-t px-4 py-6 text-center text-sm text-muted-foreground">Qidiruv bo'yicha topilmadi</p>}
        </section>
      )}
      {!students.isLoading && !students.isError && cls && total === 0 && <p className="py-8 text-center text-sm text-muted-foreground">O'quvchi topilmadi</p>}
      {students.isError && <p className="text-sm text-destructive">{(students.error as Error).message}</p>}

      {canCheck && <SampleCheckCard onRetake={setActive} retaken={retaken} />}

      {active && (
        <CaptureDialog
          student={active}
          onClose={() => setActive(null)}
          onSaved={() => { setRetaken((v) => new Set(v).add(active.login)); setActive(null); refresh(); }}
        />
      )}
    </div>
  );
}
