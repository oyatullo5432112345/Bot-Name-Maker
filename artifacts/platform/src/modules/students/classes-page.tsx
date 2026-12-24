import { useState, useEffect } from "react";
import { Link } from "wouter";
import { useAuth } from "@/lib/use-auth";
import { 
  useListClasses, 
  getListClassesQueryKey,
  useCreateClass,
  useDeleteClass,
  useAssignTeacher,
  useListStaff,
  getListStaffQueryKey
} from "@workspace/api-client-react";
import { useQueryClient } from "@tanstack/react-query";
import { compareClass, gradeOf } from "@/lib/class-order";
import { api } from "@/lib/face";
import { shiftOf, shiftTime, useSchoolShifts } from "@/lib/use-school-shifts";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Loader2, Plus, Search, Trash2, UserPlus, BookOpen, X, Users, ChevronRight } from "lucide-react";
import { useToast } from "@/hooks/use-toast";
import { ROLE_LABELS } from "@/modules/staff/staff-common";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from "@/components/ui/alert-dialog";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter
} from "@/components/ui/dialog";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { BulkImportSection } from "./bulk-import-section";

const API_BASE = import.meta.env.BASE_URL.replace(/\/$/, "") + "/api";
const TOKEN_KEY = "talim_auth_token";
const getToken = () => localStorage.getItem(TOKEN_KEY);
const authHeaders = (): Record<string, string> => {
  const t = getToken();
  return t ? { Authorization: `Bearer ${t}`, "Content-Type": "application/json" } : { "Content-Type": "application/json" };
};

interface TeacherSubject {
  id: string;
  teacher_id: string;
  class_id: string;
  subject: string;
  teacher_name?: string | null;
  teacher_role?: string | null;
}

export default function ClassesList() {
  const { user } = useAuth();
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const [search, setSearch] = useState("");
  
  const [createOpen, setCreateOpen] = useState(false);
  const [newClassName, setNewClassName] = useState("");

  const [bulkCreateOpen, setBulkCreateOpen] = useState(false);
  const [bulkNamesText, setBulkNamesText] = useState("");
  const [bulkLoading, setBulkLoading] = useState(false);

  const [assignOpen, setAssignOpen] = useState(false);
  const [assignClassId, setAssignClassId] = useState("");
  const [assignTeacherId, setAssignTeacherId] = useState("");

  // Fan biriktirish
  const [subjectsOpen, setSubjectsOpen] = useState(false);
  const [subjectsClassId, setSubjectsClassId] = useState("");
  const [subjectsClassName, setSubjectsClassName] = useState("");
  const [teacherSubjects, setTeacherSubjects] = useState<TeacherSubject[]>([]);
  const [subjectsLoading, setSubjectsLoading] = useState(false);
  const [newSubjectTeacherId, setNewSubjectTeacherId] = useState("");
  const [newSubjectName, setNewSubjectName] = useState("");
  const [addingSubject, setAddingSubject] = useState(false);
  const [customSubject, setCustomSubject] = useState("");
  const [showCustomInput, setShowCustomInput] = useState(false);

  const { data: classes, isLoading } = useListClasses({
    query: { queryKey: getListClassesQueryKey() }
  });

  const { data: staff } = useListStaff({
    query: { queryKey: getListStaffQueryKey() }
  });

  const createMutation = useCreateClass();
  const deleteMutation = useDeleteClass();
  const assignMutation = useAssignTeacher();

  // Direktor va rahbariyat ham o'z maktabiga sinf qo'sha/boshqara oladi
  const isAdmin = ["admin", "director", "zam_direktor", "zavuch"].includes(user?.role ?? "");

  // #13: maktab 2 smenali bo'lsagina sinflarni smenaga ajratish ko'rinadi
  const { data: shifts } = useSchoolShifts();
  const isTwoShift = !!shifts?.two;
  const [smenaMap, setSmenaMap] = useState<Record<string, number>>({});
  useEffect(() => {
    if (!isTwoShift) return;
    api<{ id: string; smena: number }[]>("/classes/smenalar")
      .then((rows) => setSmenaMap(Object.fromEntries(rows.map((r) => [r.id, r.smena]))))
      .catch(() => { /* jim */ });
  }, [isTwoShift, classes]);

  // Ko'p sinfli maktab uchun qulay filtr: bo'lim (boshlang'ich/yuqori) + smena (2 smenali bo'lsa)
  const [bolimSel, setBolimSel] = useState("all");
  const [smenaSel, setSmenaSel] = useState("all");
  const classMatchesFilter = (cls: { id: string; name: string }): boolean => {
    if (bolimSel === "boshlangich" && !(gradeOf(cls.name) >= 1 && gradeOf(cls.name) <= 4)) return false;
    if (bolimSel === "yuqori" && gradeOf(cls.name) < 5) return false;
    return true;
  };

  const cycleSmena = async (clsId: string) => {
    const cur = smenaMap[clsId] ?? 1;
    const next = cur === 1 ? 2 : 1;
    setSmenaMap((m) => ({ ...m, [clsId]: next }));
    try {
      await api(`/classes/${clsId}/smena`, { method: "PATCH", body: JSON.stringify({ smena: next }) });
    } catch {
      setSmenaMap((m) => ({ ...m, [clsId]: cur })); // xato — ortga
      toast({ variant: "destructive", title: "Smenani saqlab bo'lmadi" });
    }
  };

  // Sinf rahbarlari: barcha xodimlar sinf rahbari bo'la oladi
  const sinfRahbarlari = staff;
  // O'qituvchilar: barcha xodimlar dars bera oladi (masul shaxslar ham)
  const oqituvchilar = staff;

  // Tanlangan o'qituvchining o'z fanlari
  const selectedTeacher = oqituvchilar?.find(t => t.id === newSubjectTeacherId);
  const teacherOwnSubjects: string[] = (selectedTeacher as (typeof selectedTeacher & { subjects?: string[] | null }))?.subjects ?? [];

  const handleBulkCreate = async () => {
    const names = bulkNamesText
      .split("\n")
      .map((n) => n.trim())
      .filter(Boolean);
    if (names.length === 0) return;
    setBulkLoading(true);
    try {
      const token = localStorage.getItem("talim_auth_token");
      const headers: HeadersInit = token
        ? { Authorization: `Bearer ${token}`, "Content-Type": "application/json" }
        : { "Content-Type": "application/json" };
      const res = await fetch(`${API_BASE}/classes/bulk`, {
        method: "POST",
        headers,
        body: JSON.stringify({ names }),
      });
      const data = await res.json() as { created: { id: string; name: string }[]; errors: { name: string; error: string }[] };
      queryClient.invalidateQueries({ queryKey: getListClassesQueryKey() });
      setBulkCreateOpen(false);
      setBulkNamesText("");
      if (data.created.length > 0) {
        toast({ title: "Muvaffaqiyatli", description: `${data.created.length} ta sinf qo'shildi` });
      }
      if (data.errors.length > 0) {
        toast({ variant: "destructive", title: "Ba'zilar qo'shilmadi", description: data.errors.map(e => e.name).join(", ") });
      }
    } catch {
      toast({ variant: "destructive", title: "Xatolik", description: "Server bilan bog'lanishda xatolik" });
    }
    setBulkLoading(false);
  };

  const handleCreate = () => {
    if (!newClassName.trim()) return;
    createMutation.mutate(
      { data: { name: newClassName } },
      {
        onSuccess: () => {
          toast({ title: "Muvaffaqiyatli", description: "Yangi sinf qo'shildi" });
          queryClient.invalidateQueries({ queryKey: getListClassesQueryKey() });
          setCreateOpen(false);
          setNewClassName("");
        },
        onError: (err: unknown) => {
          const msg =
            (err as { data?: { error?: string } })?.data?.error ||
            (err as Error)?.message ||
            "Xatolik yuz berdi";
          toast({ variant: "destructive", title: "Xatolik", description: msg });
        }
      }
    );
  };

  const handleDelete = (id: string) => {
    deleteMutation.mutate(
      { id },
      {
        onSuccess: () => {
          toast({ title: "Muvaffaqiyatli", description: "Sinf o'chirildi" });
          queryClient.invalidateQueries({ queryKey: getListClassesQueryKey() });
        },
        onError: () => {
          toast({ variant: "destructive", title: "Xatolik", description: "O'chirishda xatolik yuz berdi" });
        }
      }
    );
  };

  const handleAssign = () => {
    if (!assignClassId || !assignTeacherId) return;
    assignMutation.mutate(
      { id: assignClassId, data: { staff_id: assignTeacherId } },
      {
        onSuccess: () => {
          toast({ title: "Muvaffaqiyatli", description: "Sinf rahbari biriktirildi" });
          queryClient.invalidateQueries({ queryKey: getListClassesQueryKey() });
          queryClient.invalidateQueries({ queryKey: getListStaffQueryKey() });
          setAssignOpen(false);
          setAssignClassId("");
          setAssignTeacherId("");
        },
        onError: () => {
          toast({ variant: "destructive", title: "Xatolik", description: "Xatolik yuz berdi" });
        }
      }
    );
  };

  // Fan biriktirish - load
  const loadTeacherSubjects = async (classId: string) => {
    setSubjectsLoading(true);
    try {
      const res = await fetch(`${API_BASE}/teacher-subjects?class_id=${classId}`, {
        headers: authHeaders(),
      });
      if (res.ok) {
        const data = await res.json() as TeacherSubject[];
        setTeacherSubjects(data);
      }
    } catch {
      // ignore
    }
    setSubjectsLoading(false);
  };

  useEffect(() => {
    if (subjectsOpen && subjectsClassId) {
      void loadTeacherSubjects(subjectsClassId);
    }
  }, [subjectsOpen, subjectsClassId]);

  const handleAddSubject = async () => {
    if (!newSubjectTeacherId || !newSubjectName.trim()) return;
    setAddingSubject(true);
    try {
      const res = await fetch(`${API_BASE}/teacher-subjects`, {
        method: "POST",
        headers: authHeaders(),
        body: JSON.stringify({
          teacher_id: newSubjectTeacherId,
          class_id: subjectsClassId,
          subject: newSubjectName.trim(),
        }),
      });
      if (res.ok) {
        toast({ title: "Muvaffaqiyatli", description: "Fan biriktirildi" });
        setNewSubjectTeacherId("");
        setNewSubjectName("");
        await loadTeacherSubjects(subjectsClassId);
      } else {
        const d = await res.json() as { error?: string };
        toast({ variant: "destructive", title: "Xatolik", description: d.error || "Xatolik yuz berdi" });
      }
    } catch {
      toast({ variant: "destructive", title: "Xatolik", description: "Server bilan bog'lanib bo'lmadi" });
    }
    setAddingSubject(false);
  };

  const handleRemoveSubject = async (id: string) => {
    try {
      const res = await fetch(`${API_BASE}/teacher-subjects/${id}`, {
        method: "DELETE",
        headers: authHeaders(),
      });
      if (res.ok) {
        toast({ title: "O'chirildi", description: "Fan o'chirildi" });
        await loadTeacherSubjects(subjectsClassId);
      }
    } catch {
      toast({ variant: "destructive", title: "Xatolik", description: "O'chirishda xatolik" });
    }
  };

  const filteredClasses = classes?.filter(c =>
    c.name.toLowerCase().includes(search.toLowerCase()) && classMatchesFilter(c)
  ).sort((a, b) => compareClass(a.name, b.name));
  // Ikki smenali maktabda ro'yxat ikki alohida bo'lim, bir smenalida bitta
  const sections = (isTwoShift ? [1, 2] : [0])
    .filter((n) => !n || smenaSel === "all" || smenaSel === String(n))
    .map((n) => {
      const time = shiftOf(shifts, n);
      return {
        shift: n, title: n ? `${n}-smena sinflari` : "", time: time ? shiftTime(time) : "",
        classes: n ? filteredClasses?.filter((c) => (smenaMap[c.id] ?? 1) === n) : filteredClasses,
      };
    });
  const columns = 3 + (isTwoShift ? 1 : 0) + (isAdmin ? 1 : 0);

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">Sinflar</h1>
          <p className="text-muted-foreground mt-1">Barcha sinflar va rahbarlar ro'yxati</p>
        </div>
        
        {isAdmin && (
          <div className="flex gap-2">
            <Dialog open={bulkCreateOpen} onOpenChange={setBulkCreateOpen}>
              <Button variant="outline" onClick={() => setBulkCreateOpen(true)}>
                <Users className="w-4 h-4 mr-2" />
                Ommaviy qo'shish
              </Button>
              <DialogContent>
                <DialogHeader>
                  <DialogTitle>Ommaviy sinf qo'shish</DialogTitle>
                </DialogHeader>
                <div className="space-y-4 py-4">
                  <div className="space-y-2">
                    <Label>Sinf nomlari (har qatorda bitta)</Label>
                    <Textarea
                      placeholder={"1-A\n1-B\n2-A\n2-B\n10-A\n11-B"}
                      rows={8}
                      value={bulkNamesText}
                      onChange={(e) => setBulkNamesText(e.target.value)}
                      className="font-mono text-sm"
                    />
                    {bulkNamesText.trim() && (
                      <p className="text-xs text-muted-foreground">
                        {bulkNamesText.split("\n").filter(n => n.trim()).length} ta sinf
                      </p>
                    )}
                  </div>
                </div>
                <DialogFooter>
                  <Button variant="outline" onClick={() => setBulkCreateOpen(false)}>Bekor qilish</Button>
                  <Button onClick={handleBulkCreate} disabled={bulkLoading || !bulkNamesText.trim()}>
                    {bulkLoading && <Loader2 className="w-4 h-4 mr-2 animate-spin" />}
                    Qo'shish
                  </Button>
                </DialogFooter>
              </DialogContent>
            </Dialog>

            <Dialog open={createOpen} onOpenChange={setCreateOpen}>
              <Button onClick={() => setCreateOpen(true)}>
                <Plus className="w-4 h-4 mr-2" />
                Yangi sinf
              </Button>
              <DialogContent>
                <DialogHeader>
                  <DialogTitle>Yangi sinf qo'shish</DialogTitle>
                </DialogHeader>
                <div className="space-y-4 py-4">
                  <div className="space-y-2">
                    <Label>Sinf nomi</Label>
                    <Input 
                      placeholder="Masalan: 10-A" 
                      value={newClassName}
                      onChange={(e) => setNewClassName(e.target.value)}
                      onKeyDown={(e) => { if (e.key === "Enter") handleCreate(); }}
                    />
                  </div>
                </div>
                <DialogFooter>
                  <Button variant="outline" onClick={() => setCreateOpen(false)}>Bekor qilish</Button>
                  <Button onClick={handleCreate} disabled={createMutation.isPending || !newClassName.trim()}>
                    {createMutation.isPending && <Loader2 className="w-4 h-4 mr-2 animate-spin" />}
                    Saqlash
                  </Button>
                </DialogFooter>
              </DialogContent>
            </Dialog>
          </div>
        )}
      </div>

      {isAdmin && <BulkImportSection />}

      <div className="flex flex-wrap items-center gap-2">
        <div className="relative flex-1 min-w-[180px] max-w-sm">
          <Search className="absolute left-2.5 top-2.5 h-4 w-4 text-muted-foreground" />
          <Input
            placeholder="Izlash..."
            className="pl-8"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
        </div>
        {isAdmin && (
          <>
            {isTwoShift && (
              <Select value={smenaSel} onValueChange={setSmenaSel}>
                <SelectTrigger className="w-[130px]"><SelectValue placeholder="Smena" /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">Barcha smena</SelectItem>
                  <SelectItem value="1">1-smena</SelectItem>
                  <SelectItem value="2">2-smena</SelectItem>
                </SelectContent>
              </Select>
            )}
            <Select value={bolimSel} onValueChange={setBolimSel}>
              <SelectTrigger className="w-[160px]"><SelectValue placeholder="Bo'lim" /></SelectTrigger>
              <SelectContent>
                <SelectItem value="all">Barcha bo'lim</SelectItem>
                <SelectItem value="boshlangich">Boshlang'ich (1–4)</SelectItem>
                <SelectItem value="yuqori">Yuqori (5–11)</SelectItem>
              </SelectContent>
            </Select>
          </>
        )}
      </div>

      {sections.map((sec) => (
      <section key={sec.shift} className="space-y-2">
      {sec.title && (
        <h2 className="flex flex-wrap items-baseline gap-x-2 text-lg font-semibold">
          {sec.title}
          <span className="text-sm font-normal text-muted-foreground tabular-nums">{sec.time} · {sec.classes?.length ?? 0} ta sinf</span>
        </h2>
      )}
      <div className="border rounded-md bg-card">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Sinf</TableHead>
              {isTwoShift && <TableHead>Smena</TableHead>}
              <TableHead>Sinf rahbari</TableHead>
              <TableHead>O'quvchi</TableHead>
              {isAdmin && <TableHead className="w-[140px] text-right pr-4">Amallar</TableHead>}
            </TableRow>
          </TableHeader>
          <TableBody>
            {isLoading ? (
              <TableRow>
                <TableCell colSpan={columns} className="h-24 text-center">
                  <Loader2 className="w-6 h-6 animate-spin mx-auto text-primary" />
                </TableCell>
              </TableRow>
            ) : !sec.classes?.length ? (
              <TableRow>
                <TableCell colSpan={columns} className="h-24 text-center text-muted-foreground">
                  {sec.shift === 2 && !search ? "2-smenaga sinf biriktirilmagan. Sinf qatoridagi \"1-smena\" tugmasini bosib o'tkazing." : "Ma'lumot topilmadi"}
                </TableCell>
              </TableRow>
            ) : (
              sec.classes.map((cls) => (
                <TableRow key={cls.id}>
                  <TableCell>
                    <Link href={`/students?class=${encodeURIComponent(cls.name)}`}>
                      <span className="inline-flex items-center gap-1 whitespace-nowrap px-2 py-0.5 rounded text-sm font-medium bg-primary/10 text-primary border border-primary/20 hover:bg-primary/20 cursor-pointer transition-colors">
                        {cls.name}
                        <ChevronRight className="w-3 h-3" />
                      </span>
                    </Link>
                  </TableCell>
                  {isTwoShift && (
                    <TableCell className="whitespace-nowrap">
                      {isAdmin ? (
                        <Button variant="outline" size="sm" title="Smenani almashtirish" onClick={() => void cycleSmena(cls.id)}>{sec.shift}-smena</Button>
                      ) : `${sec.shift}-smena`}
                    </TableCell>
                  )}
                  <TableCell>
                    {cls.teacher_name ? (
                      <span className="font-medium">{cls.teacher_name}</span>
                    ) : (
                      <span className="text-muted-foreground text-sm italic">Biriktirilmagan</span>
                    )}
                  </TableCell>
                  <TableCell>{cls.student_count || 0}</TableCell>
                  {isAdmin && (
                    <TableCell>
                      <div className="flex justify-end gap-1">
                        <Button
                          variant="ghost"
                          size="icon"
                          title="Fanlar va o'qituvchilar"
                          onClick={() => {
                            setSubjectsClassId(cls.id);
                            setSubjectsClassName(cls.name);
                            setSubjectsOpen(true);
                          }}
                          className="hover:bg-blue-50 hover:text-blue-600"
                        >
                          <BookOpen className="w-4 h-4" />
                        </Button>
                        <Button 
                          variant="ghost" 
                          size="icon"
                          title="Sinf rahbari biriktirish"
                          onClick={() => {
                            setAssignClassId(cls.id);
                            setAssignTeacherId(cls.teacher_id ?? "");
                            setAssignOpen(true);
                          }}
                          className="hover:bg-primary/10 hover:text-primary"
                        >
                          <UserPlus className="w-4 h-4" />
                        </Button>
                        <AlertDialog>
                          <AlertDialogTrigger asChild>
                            <Button variant="ghost" size="icon" className="text-destructive hover:text-destructive hover:bg-destructive/10">
                              <Trash2 className="w-4 h-4" />
                            </Button>
                          </AlertDialogTrigger>
                          <AlertDialogContent>
                            <AlertDialogHeader>
                              <AlertDialogTitle>Haqiqatan ham o'chirmoqchimisiz?</AlertDialogTitle>
                              <AlertDialogDescription>
                                Bu amalni ortga qaytarib bo'lmaydi. {cls.name} sinfi tizimdan o'chiriladi.
                              </AlertDialogDescription>
                            </AlertDialogHeader>
                            <AlertDialogFooter>
                              <AlertDialogCancel>Bekor qilish</AlertDialogCancel>
                              <AlertDialogAction 
                                onClick={() => handleDelete(cls.id)}
                                className="bg-destructive hover:bg-destructive/90"
                              >
                                O'chirish
                              </AlertDialogAction>
                            </AlertDialogFooter>
                          </AlertDialogContent>
                        </AlertDialog>
                      </div>
                    </TableCell>
                  )}
                </TableRow>
              ))
            )}
          </TableBody>
        </Table>
      </div>
      </section>
      ))}

      {/* Sinf rahbari biriktirish */}
      <Dialog open={assignOpen} onOpenChange={setAssignOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Sinf rahbari biriktirish</DialogTitle>
          </DialogHeader>
          <div className="space-y-4 py-4">
            <div className="space-y-2">
              <Label>Sinf rahbarini tanlang</Label>
              <Select value={assignTeacherId} onValueChange={setAssignTeacherId}>
                <SelectTrigger>
                  <SelectValue placeholder="Tanlang..." />
                </SelectTrigger>
                <SelectContent>
                  {sinfRahbarlari?.map(t => (
                    <SelectItem key={t.id} value={t.id}>
                      {t.full_name}
                      {` (${ROLE_LABELS[t.role] ?? t.role}${t.class_name ? `, hozir ${t.class_name}` : ""})`}
                    </SelectItem>
                  ))}
                  {(!sinfRahbarlari || sinfRahbarlari.length === 0) && (
                    <div className="px-2 py-2 text-sm text-muted-foreground">
                      Xodimlar topilmadi
                    </div>
                  )}
                </SelectContent>
              </Select>
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setAssignOpen(false)}>Bekor qilish</Button>
            <Button onClick={handleAssign} disabled={assignMutation.isPending || !assignTeacherId}>
              {assignMutation.isPending && <Loader2 className="w-4 h-4 mr-2 animate-spin" />}
              Saqlash
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Fanlar va o'qituvchilar dialogi */}
      <Dialog open={subjectsOpen} onOpenChange={(open) => {
        setSubjectsOpen(open);
        if (!open) {
          setNewSubjectTeacherId("");
          setNewSubjectName("");
          setCustomSubject("");
          setShowCustomInput(false);
          setTeacherSubjects([]);
        }
      }}>
        <DialogContent className="max-w-2xl">
          <DialogHeader>
            <DialogTitle>{subjectsClassName} — Fanlar va o'qituvchilar</DialogTitle>
          </DialogHeader>
          <div className="space-y-4">
            {/* Yangi fan qo'shish */}
            {isAdmin && (
              <div className="border rounded-md p-4 bg-muted/30 space-y-3">
                <p className="text-sm font-medium">Yangi fan biriktirish</p>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div className="space-y-1">
                    <Label className="text-xs">O'qituvchi</Label>
                    <Select
                      value={newSubjectTeacherId}
                      onValueChange={(v) => {
                        setNewSubjectTeacherId(v);
                        setNewSubjectName("");
                        setCustomSubject("");
                        setShowCustomInput(false);
                      }}
                    >
                      <SelectTrigger>
                        <SelectValue placeholder="O'qituvchi tanlang..." />
                      </SelectTrigger>
                      <SelectContent>
                        {oqituvchilar?.map(t => (
                          <SelectItem key={t.id} value={t.id}>
                            {t.full_name}
                            {t.role === "sinf_rahbari" && " (Sinf rahbari)"}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>
                  <div className="space-y-1">
                    <Label className="text-xs">
                      Fan nomi
                      {newSubjectTeacherId && teacherOwnSubjects.length > 0 && (
                        <span className="ml-1 text-muted-foreground font-normal">(o'qituvchi fanlari)</span>
                      )}
                    </Label>
                    {showCustomInput ? (
                      <div className="flex gap-1">
                        <Input
                          placeholder="Fan nomini kiriting..."
                          value={customSubject}
                          onChange={(e) => { setCustomSubject(e.target.value); setNewSubjectName(e.target.value); }}
                          className="flex-1"
                          autoFocus
                        />
                        <Button
                          variant="ghost"
                          size="icon"
                          className="h-9 w-9 shrink-0"
                          onClick={() => { setShowCustomInput(false); setCustomSubject(""); setNewSubjectName(""); }}
                        >
                          <X className="w-3.5 h-3.5" />
                        </Button>
                      </div>
                    ) : (
                      <Select
                        value={newSubjectName}
                        onValueChange={(v) => {
                          if (v === "__custom__") { setShowCustomInput(true); setNewSubjectName(""); }
                          else setNewSubjectName(v);
                        }}
                        disabled={!newSubjectTeacherId}
                      >
                        <SelectTrigger>
                          <SelectValue placeholder={newSubjectTeacherId ? "Fan tanlang..." : "Avval o'qituvchi tanlang"} />
                        </SelectTrigger>
                        <SelectContent>
                          {/* O'qituvchining o'z fanlari */}
                          {teacherOwnSubjects.length > 0 ? (
                            teacherOwnSubjects.map(s => (
                              <SelectItem key={s} value={s}>{s}</SelectItem>
                            ))
                          ) : newSubjectTeacherId ? (
                            <div className="px-2 py-2 text-xs text-muted-foreground">
                              Bu o'qituvchida fan belgilanmagan
                            </div>
                          ) : null}
                          {/* Istisno: boshqa fan qo'shish */}
                          <div className="border-t mt-1 pt-1">
                            <SelectItem value="__custom__" className="text-primary font-medium">
                              ＋ Boshqa fan (istisno)
                            </SelectItem>
                          </div>
                        </SelectContent>
                      </Select>
                    )}
                  </div>
                </div>
                <Button
                  onClick={handleAddSubject}
                  disabled={addingSubject || !newSubjectTeacherId || !newSubjectName.trim()}
                  size="sm"
                >
                  {addingSubject ? <Loader2 className="w-4 h-4 animate-spin mr-2" /> : <Plus className="w-4 h-4 mr-2" />}
                  Biriktirish
                </Button>
              </div>
            )}

            {/* Fan ro'yxati */}
            <div className="space-y-2 max-h-72 overflow-y-auto">
              {subjectsLoading ? (
                <div className="text-center py-6">
                  <Loader2 className="w-5 h-5 animate-spin mx-auto text-primary" />
                </div>
              ) : teacherSubjects.length === 0 ? (
                <div className="text-center py-6 text-muted-foreground text-sm">
                  Hali fanlar biriktirilmagan
                </div>
              ) : (
                teacherSubjects.map(ts => (
                  <div key={ts.id} className="flex items-center justify-between rounded-md border bg-card px-3 py-2">
                    <div>
                      <span className="font-medium text-sm">{ts.subject}</span>
                      <span className="text-muted-foreground text-xs ml-2">— {ts.teacher_name}</span>
                      {ts.teacher_role === "sinf_rahbari" && (
                        <span className="ml-1 text-xs text-primary">(Sinf rahbari)</span>
                      )}
                    </div>
                    {isAdmin && (
                      <Button
                        variant="ghost"
                        size="icon"
                        className="h-7 w-7 text-destructive hover:text-destructive hover:bg-destructive/10"
                        onClick={() => void handleRemoveSubject(ts.id)}
                      >
                        <X className="w-3 h-3" />
                      </Button>
                    )}
                  </div>
                ))
              )}
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setSubjectsOpen(false)}>Yopish</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
  </div>
  );
}
