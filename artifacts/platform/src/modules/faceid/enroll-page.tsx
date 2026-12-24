// Face ID — o'quvchilar yuzini ro'yxatga olish (sinf rahbari / admin).
// Kamera 7 ta burchakdan namuna oladi → 128 sonli yuz izlari serverga yuboriladi. Rasm saqlanmaydi.

import { useEffect, useState } from "react";
import { Link } from "wouter";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { ClassChips } from "@/components/class-chips";
import { ArrowLeft, Camera, CheckCircle2, ChevronDown, ChevronUp, Loader2, ScanFace, Trash2, UserPlus } from "lucide-react";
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
  const [showDone, setShowDone] = useState(false); // ro'yxatga olinganlar bo'limi (yig'iladigan)

  const classes = useQuery<ClassRow[]>({
    queryKey: ["faceid-classes"],
    queryFn: () => api<ClassRow[]>("/faceid/classes"),
  });

  useEffect(() => {
    if (!cls && classes.data?.length) setCls(classes.data[0]!.class_name);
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
  const pendingTotal = total - done;

  // Bitta o'quvchi qatori (ikkala bo'limda bir xil ko'rinadi)
  const renderRow = (s: StudentRow) => (
    <div key={s.login} className="flex items-center gap-3 rounded-xl border bg-card px-4 py-3">
      <div className={`w-9 h-9 rounded-full flex items-center justify-center shrink-0 ${
        s.enrolled ? "bg-emerald-500/15 text-emerald-500" : "bg-rose-500/10 text-rose-500"
      }`}>
        {s.enrolled ? <CheckCircle2 className="w-5 h-5" /> : <ScanFace className="w-5 h-5" />}
      </div>
      <div className="flex-1 min-w-0">
        <div className="font-medium truncate">{s.full_name}</div>
        {s.enrolled ? (
          <div className="flex flex-wrap items-center gap-1.5 mt-0.5">
            <Badge variant="secondary" className="text-xs">Ro'yxatda · {s.samples} namuna</Badge>
            {s.samples < SAMPLES && (
              <span className="text-xs text-amber-600 dark:text-amber-400">yon tomondan tanishi uchun qayta oling</span>
            )}
          </div>
        ) : (
          <div className="text-xs text-muted-foreground">Ro'yxatga olinmagan</div>
        )}
      </div>
      <Button size="sm" variant={s.enrolled ? "outline" : "default"} aria-label={`${s.full_name}: yuzini ${s.enrolled ? "qayta olish" : "olish"}`} onClick={() => setActive(s)}>
        {s.enrolled ? <Camera className="w-4 h-4 sm:mr-1.5" /> : <UserPlus className="w-4 h-4 sm:mr-1.5" />}
        <span className="hidden sm:inline">{s.enrolled ? "Qayta olish" : "Yuzni olish"}</span>
      </Button>
      {s.enrolled && (
        <Button size="icon" variant="ghost" className="text-muted-foreground" onClick={() => void remove(s)} title="O'chirish" aria-label={`${s.full_name}: yuz ma'lumotini o'chirish`}>
          <Trash2 className="w-4 h-4" />
        </Button>
      )}
    </div>
  );

  return (
    <div className="space-y-4 max-w-3xl">
      <div className="flex items-center gap-3">
        {isManager && <Link href="/faceid"><Button variant="ghost" size="icon" aria-label="Face ID bo'limiga qaytish"><ArrowLeft className="w-5 h-5" /></Button></Link>}
        <div>
          <h1 className="text-xl font-bold flex items-center gap-2"><ScanFace className="w-5 h-5 text-primary" /> Yuzlarni ro'yxatga olish</h1>
          <p className="text-sm text-muted-foreground">Har bir o'quvchi uchun bir marta, ~15 soniya (7 burchak)</p>
        </div>
      </div>

      <Card>
        <CardContent className="pt-5 space-y-3">
          <ClassChips classes={classes.data ?? []} value={cls} onChange={setCls} />
          <Input placeholder="Ism bo'yicha qidirish…" value={search} onChange={(e) => setSearch(e.target.value)} />
          {total > 0 && (
            <div>
              <div className="flex justify-between text-sm mb-1">
                <span className="text-muted-foreground">Ro'yxatga olingan</span>
                <span className="font-semibold">{done} / {total}</span>
              </div>
              <div className="h-2 rounded-full bg-muted overflow-hidden">
                <div className="h-full bg-primary transition-all" style={{ width: `${(done / total) * 100}%` }} />
              </div>
              {pendingTotal > 0 && (
                <div className="text-xs text-muted-foreground mt-1">Yana {pendingTotal} ta o'quvchi qoldi</div>
              )}
            </div>
          )}
        </CardContent>
      </Card>

      {canCheck && <SampleCheckCard onRetake={setActive} retaken={retaken} />}

      {(classes.isLoading || students.isLoading) && <div className="flex justify-center py-10"><Loader2 className="w-6 h-6 animate-spin" /></div>}
      {classes.isError && <div className="text-destructive text-sm">{(classes.error as Error).message}</div>}

      {/* 1-bo'lim: ro'yxatga olinmagan — birinchi navbatda */}
      {cls && !students.isLoading && (
        <section className="space-y-2">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2 font-semibold">
              <span className="w-2.5 h-2.5 rounded-full bg-rose-500" />
              Ro'yxatga olinmagan
              <Badge variant="outline" className="tabular-nums">{notEnrolled.length}</Badge>
            </div>
          </div>
          <div className="space-y-2">
            {notEnrolled.map(renderRow)}
            {notEnrolled.length === 0 && (
              <div className="flex items-center gap-2 rounded-xl border border-dashed px-4 py-5 text-sm text-muted-foreground justify-center">
                <CheckCircle2 className="w-4 h-4 text-emerald-500" />
                {search ? "Qidiruv bo'yicha topilmadi" : "Hamma o'quvchi ro'yxatga olingan"}
              </div>
            )}
          </div>
        </section>
      )}

      {/* 2-bo'lim: ro'yxatga olinganlar — yig'iladigan */}
      {cls && !students.isLoading && (
        <section className="space-y-2">
          <button
            type="button"
            onClick={() => setShowDone((v) => !v)}
            className="w-full flex items-center justify-between rounded-xl px-1 py-1.5 hover:bg-muted/50 transition"
          >
            <div className="flex items-center gap-2 font-semibold">
              <span className="w-2.5 h-2.5 rounded-full bg-emerald-500" />
              Ro'yxatga olinganlar
              <Badge variant="outline" className="tabular-nums">{enrolled.length}</Badge>
            </div>
            {showDone ? <ChevronUp className="w-4 h-4 text-muted-foreground" /> : <ChevronDown className="w-4 h-4 text-muted-foreground" />}
          </button>
          {showDone && (
            <div className="space-y-2">
              {enrolled.map(renderRow)}
              {enrolled.length === 0 && (
                <div className="text-center text-sm text-muted-foreground py-6">
                  {search ? "Qidiruv bo'yicha topilmadi" : "Hali hech kim ro'yxatga olinmagan"}
                </div>
              )}
            </div>
          )}
        </section>
      )}

      {!students.isLoading && cls && all.length === 0 && (
        <div className="text-center text-sm text-muted-foreground py-8">O'quvchi topilmadi</div>
      )}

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
