// O'qituvchi qaysi sinfga qaysi fandan dars berishi
import { useCallback, useEffect, useState } from "react";
import { useParams } from "wouter";
import { Loader2, X } from "lucide-react";
import { BoshRasm } from "@/components/bolim-sarlavha";
import { FormaKarta, FormaSahifa, Saqlash, Sorov } from "@/components/forma";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { useToast } from "@/hooks/use-toast";
import { api } from "@/lib/face";
import { COMMON_SUBJECTS } from "./staff-common";

interface ClassItem { id: string; name: string }
interface TeacherSubject { id: string; class_id: string; subject: string; class_name: string | null }

export default function StaffSubjectsPage() {
  const { id } = useParams<{ id: string }>();
  const { toast } = useToast();
  const [teacher, setTeacher] = useState<{ full_name: string; subjects?: string[] } | null>(null);
  const [rows, setRows] = useState<TeacherSubject[]>([]);
  const [classes, setClasses] = useState<ClassItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [classId, setClassId] = useState("");
  const [subject, setSubject] = useState("");
  const [saving, setSaving] = useState(false);
  const [gone, setGone] = useState<TeacherSubject | null>(null);
  const fail = useCallback((e: unknown) => toast({ variant: "destructive", title: "Xatolik", description: (e as Error).message }), [toast]);

  const load = useCallback(async () => {
    try {
      const [t, s, c] = await Promise.all([
        api<{ full_name: string; subjects?: string[] }>(`/staff/${id}`),
        api<TeacherSubject[]>(`/teacher-subjects?teacher_id=${id}`),
        api<ClassItem[]>("/classes"),
      ]);
      setTeacher(t); setRows(s); setClasses(c);
    } catch (e) { fail(e); }
    setLoading(false);
  }, [id, fail]);
  useEffect(() => { void load(); }, [load]);

  const add = async () => {
    setSaving(true);
    try {
      await api("/teacher-subjects", { method: "POST", body: JSON.stringify({ teacher_id: id, class_id: classId, subject }) });
      toast({ title: "Biriktirildi" });
      setClassId(""); // fan qoladi: odatda bitta fanga ketma-ket sinf qo'shiladi
      await load();
    } catch (e) { fail(e); }
    setSaving(false);
  };
  const remove = async (row: TeacherSubject) => {
    try {
      await api(`/teacher-subjects/${row.id}`, { method: "DELETE" });
      toast({ title: "Olib tashlandi" });
      await load();
    } catch (e) { fail(e); }
  };

  const own = teacher?.subjects ?? [];
  const options = [...new Set([...own, ...COMMON_SUBJECTS])]; // o'zining fanlari tepada
  const groups = [...new Set(rows.map((r) => r.subject))].sort();

  return (
    <FormaSahifa rasm="jadval" nom={teacher?.full_name ?? "O'qituvchi"} izoh="Fanlari va sinflari" orqaga={{ href: "/staff", nom: "Xodimlar" }}>
      {loading ? <Loader2 className="mx-auto my-12 h-7 w-7 animate-spin text-primary" /> : (
        <>
          <FormaKarta>
            <div className="grid grid-cols-2 gap-3">
              <div className="min-w-0 space-y-2">
                <Label htmlFor="fan">Fan</Label>
                <Select value={subject} onValueChange={setSubject}>
                  <SelectTrigger id="fan" className="h-11"><SelectValue placeholder="Tanlang" /></SelectTrigger>
                  <SelectContent>{options.map((s) => <SelectItem key={s} value={s}>{s}</SelectItem>)}</SelectContent>
                </Select>
              </div>
              <div className="min-w-0 space-y-2">
                <Label htmlFor="sinf">Sinf</Label>
                <Select value={classId} onValueChange={setClassId}>
                  <SelectTrigger id="sinf" className="h-11"><SelectValue placeholder="Tanlang" /></SelectTrigger>
                  <SelectContent>{classes.map((c) => <SelectItem key={c.id} value={c.id}>{c.name}</SelectItem>)}</SelectContent>
                </Select>
              </div>
            </div>
            <Saqlash band={saving} disabled={!classId || !subject} onClick={() => void add()}>Biriktirish</Saqlash>
          </FormaKarta>

          {groups.length === 0 ? (
            <div className="rounded-2xl border bg-card px-4 py-8 text-center text-sm text-muted-foreground"><BoshRasm rasm="jadval" />Hali fan biriktirilmagan</div>
          ) : groups.map((g) => (
            <section key={g} className="rounded-2xl border bg-card p-4">
              <h2 className="font-semibold">{g}</h2>
              <ul className="mt-3 flex flex-wrap gap-2">
                {rows.filter((r) => r.subject === g).map((r) => (
                  <li key={r.id} className="flex items-center rounded-xl bg-muted pl-3.5 font-semibold">
                    {r.class_name ?? "Sinf o'chirilgan"}
                    <button type="button" className="grid h-11 w-11 place-items-center rounded-xl text-muted-foreground hover:text-destructive" aria-label={`${g}, ${r.class_name ?? "sinf"}: olib tashlash`} onClick={() => setGone(r)}><X className="h-4 w-4" /></button>
                  </li>
                ))}
              </ul>
            </section>
          ))}
        </>
      )}
      <Sorov savol={gone && `${gone.class_name ?? "Sinf"} olib tashlansinmi?`} matn={`${teacher?.full_name ?? "O'qituvchi"} bu sinfda "${gone?.subject}" fanidan dars bermaydigan bo'ladi.`}
        tugma="Olib tashlash" yop={() => setGone(null)} bajar={() => { if (gone) void remove(gone); }} />
    </FormaSahifa>
  );
}
