import { useState } from "react";
import { Link } from "wouter";
import { useAuth } from "@/lib/use-auth";
import {
  useListStaff,
  useListClasses,
  getListClassesQueryKey,
  getListStaffQueryKey,
  useDeleteStaff,
} from "@workspace/api-client-react";
import { useQueryClient } from "@tanstack/react-query";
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
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { Loader2, Plus, Search, Trash2, Pencil, BookOpen, Filter, Users, X, KeyRound, UserPlus } from "lucide-react";
import { useToast } from "@/hooks/use-toast";
import { api } from "@/lib/face";
import { COMMON_SUBJECTS, ROLE_LABELS, SELF_SIGNUP_ROLES, TEACHING_ROLES } from "./staff-common";
import { StaffCredentials, type Credentials } from "./staff-credentials";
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
  DialogFooter,
} from "@/components/ui/dialog";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";

const API_BASE = import.meta.env.BASE_URL.replace(/\/$/, "") + "/api";
const getToken = () => localStorage.getItem("talim_auth_token");
const authHeaders = (): HeadersInit => {
  const t = getToken();
  return t ? { Authorization: `Bearer ${t}`, "Content-Type": "application/json" } : { "Content-Type": "application/json" };
};

type StaffMember = {
  id: string;
  full_name: string;
  role: string;
  class_name?: string | null;
  login: string;
  class_id?: string | null;
  login_id?: string;
  self_password?: boolean;
  birthday?: string | null;
  subjects?: string[] | null;
  can_teach?: boolean;
};

function ManageSubjectsDialog({
  member,
  open,
  onClose,
  onSaved,
}: {
  member: StaffMember;
  open: boolean;
  onClose: () => void;
  onSaved: () => void;
}) {
  const { toast } = useToast();
  const [subjects, setSubjects] = useState<string[]>(member.subjects ?? []);
  const [customInput, setCustomInput] = useState("");
  const [saving, setSaving] = useState(false);

  const toggle = (s: string) => {
    setSubjects((prev) => prev.includes(s) ? prev.filter((x) => x !== s) : [...prev, s]);
  };

  const addCustom = () => {
    const val = customInput.trim();
    if (val && !subjects.includes(val)) setSubjects((prev) => [...prev, val]);
    setCustomInput("");
  };

  const handleSave = async () => {
    setSaving(true);
    try {
      const res = await fetch(`${API_BASE}/staff/${member.id}`, {
        method: "PATCH",
        headers: authHeaders(),
        body: JSON.stringify({ subjects }),
      });
      if (res.ok) {
        toast({ title: "Saqlandi", description: `${member.full_name} fanlar yangilandi` });
        onSaved();
        onClose();
      } else {
        const d = await res.json() as { error?: string };
        toast({ variant: "destructive", title: "Xatolik", description: d.error ?? "Saqlashda xatolik" });
      }
    } catch {
      toast({ variant: "destructive", title: "Xatolik", description: "Server bilan bog'lanib bo'lmadi" });
    }
    setSaving(false);
  };

  return (
    <Dialog open={open} onOpenChange={(o) => !o && onClose()}>
      <DialogContent className="max-w-xl">
        <DialogHeader>
          <DialogTitle>{member.full_name} — Fanlarni boshqarish</DialogTitle>
        </DialogHeader>
        <div className="space-y-4 py-2">
          <div className="space-y-2">
            <Label>Tayyor fanlar ro'yxatidan tanlang</Label>
            <div className="flex flex-wrap gap-2">
              {COMMON_SUBJECTS.map((s) => {
                const sel = subjects.includes(s);
                return (
                  <button
                    key={s}
                    type="button"
                    onClick={() => toggle(s)}
                    className={`px-3 py-1 rounded-full text-sm border transition-colors ${
                      sel
                        ? "bg-primary text-primary-foreground border-primary"
                        : "bg-background hover:bg-secondary border-border text-foreground"
                    }`}
                  >
                    {sel && <span className="mr-1">✓</span>}
                    {s}
                  </button>
                );
              })}
            </div>
          </div>

          <div className="space-y-2">
            <Label>Qo'lda fan nomi yozing</Label>
            <div className="flex gap-2">
              <Input
                placeholder="Fan nomini kiriting..."
                value={customInput}
                onChange={(e) => setCustomInput(e.target.value)}
                onKeyDown={(e) => { if (e.key === "Enter") { e.preventDefault(); addCustom(); } }}
                className="text-sm"
              />
              <Button type="button" variant="outline" size="sm" onClick={addCustom} disabled={!customInput.trim()}>
                <Plus className="w-3.5 h-3.5 mr-1" />
                Qo'shish
              </Button>
            </div>
          </div>

          {subjects.length > 0 ? (
            <div className="space-y-1.5">
              <Label className="text-muted-foreground">Tanlangan fanlar ({subjects.length} ta)</Label>
              <div className="flex flex-wrap gap-1.5 p-3 bg-secondary/30 rounded-md min-h-[40px]">
                {subjects.map((s) => (
                  <Badge key={s} variant="secondary" className="gap-1 text-sm py-1 px-2">
                    {s}
                    <button type="button" onClick={() => toggle(s)} className="ml-1">
                      <X className="w-3 h-3" />
                    </button>
                  </Badge>
                ))}
              </div>
            </div>
          ) : (
            <p className="text-sm text-muted-foreground italic">Hali fan tanlanmagan</p>
          )}
        </div>
        <DialogFooter>
          <Button variant="outline" onClick={onClose}>Bekor qilish</Button>
          <Button onClick={handleSave} disabled={saving}>
            {saving && <Loader2 className="w-4 h-4 animate-spin mr-2" />}
            Saqlash
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

const NO_CLASS = "none";

function EditStaffDialog({
  member,
  open,
  onClose,
  onSaved,
}: {
  member: StaffMember;
  open: boolean;
  onClose: () => void;
  onSaved: () => void;
}) {
  const { toast } = useToast();
  const [fullName, setFullName] = useState(member.full_name);
  const [login, setLogin] = useState(member.login);
  const [password, setPassword] = useState(""); // bo'sh — o'zgarmaydi
  const [birthday, setBirthday] = useState((member.birthday ?? "").slice(0, 10));
  const [role, setRole] = useState(member.role);
  const [classId, setClassId] = useState(member.class_id ?? NO_CLASS);
  const { data: classes } = useListClasses({ query: { queryKey: getListClassesQueryKey() } });
  const teaches = TEACHING_ROLES.includes(role);
  const [isLoading, setIsLoading] = useState(false);

  const handleSave = async () => {
    if (!fullName.trim() || !login.trim()) {
      toast({ variant: "destructive", title: "Xatolik", description: "Ism va login to'ldirilsin" });
      return;
    }
    setIsLoading(true);
    try {
      const res = await fetch(`${API_BASE}/staff/${member.id}`, {
        method: "PATCH",
        headers: authHeaders(),
        body: JSON.stringify({
          full_name: fullName.trim(),
          login: login.trim(),
          ...(password.trim() ? { password: password.trim() } : {}), // faqat kiritilsa o'zgaradi
          birthday: birthday || null,
          ...(role !== member.role ? { role } : {}),
          class_id: teaches && classId !== NO_CLASS ? classId : null,
        }),
      });
      if (res.ok) {
        toast({ title: "Saqlandi", description: `${fullName} ma'lumotlari yangilandi` });
        onSaved();
        onClose();
      } else {
        const d = await res.json() as { error?: string };
        toast({ variant: "destructive", title: "Xatolik", description: d.error ?? "Saqlashda xatolik" });
      }
    } catch {
      toast({ variant: "destructive", title: "Xatolik", description: "Server bilan bog'lanib bo'lmadi" });
    }
    setIsLoading(false);
  };

  return (
    <Dialog open={open} onOpenChange={(o) => !o && onClose()}>
      <DialogContent className="max-w-sm">
        <DialogHeader>
          <DialogTitle>Xodim ma'lumotlarini tahrirlash</DialogTitle>
        </DialogHeader>
        <div className="space-y-3 py-2">
          <div className="space-y-1.5">
            <Label>Ism Familiya</Label>
            <Input value={fullName} onChange={e => setFullName(e.target.value)} placeholder="Ism Familiya" />
          </div>
          <div className="space-y-1.5">
            <Label>Lavozimi</Label>
            <Select value={role} onValueChange={setRole}>
              <SelectTrigger><SelectValue /></SelectTrigger>
              <SelectContent>
                {Object.entries(ROLE_LABELS).filter(([v]) => v !== "admin").map(([v, label]) => <SelectItem key={v} value={v}>{label}</SelectItem>)}
              </SelectContent>
            </Select>
          </div>
          {teaches && (
            <div className="space-y-1.5">
              <Label>Rahbarlik sinfi</Label>
              <Select value={classId} onValueChange={setClassId}>
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>
                  <SelectItem value={NO_CLASS}>Sinf rahbari emas</SelectItem>
                  {classes?.map((c) => <SelectItem key={c.id} value={c.id}>{c.name}</SelectItem>)}
                </SelectContent>
              </Select>
            </div>
          )}
          <div className="space-y-1.5">
            <Label>Login</Label>
            <Input value={login} onChange={e => setLogin(e.target.value)} placeholder="login123" />
          </div>
          <div className="space-y-1.5">
            <Label>Yangi parol <span className="text-xs text-muted-foreground font-normal">(bo'sh qoldirsangiz — o'zgarmaydi)</span></Label>
            <Input value={password} onChange={e => setPassword(e.target.value)} placeholder="••••••" />
          </div>
          <div className="space-y-1.5">
            <Label>Tug'ilgan sana</Label>
            <Input type="date" value={birthday} onChange={e => setBirthday(e.target.value)} />
          </div>
        </div>
        <DialogFooter>
          <Button variant="outline" onClick={onClose}>Bekor qilish</Button>
          <Button onClick={handleSave} disabled={isLoading}>
            {isLoading && <Loader2 className="w-4 h-4 animate-spin mr-2" />}
            Saqlash
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

export default function StaffList() {
  const { user } = useAuth();
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const [search, setSearch] = useState("");
  const [filterSubject, setFilterSubject] = useState<string>("all");
  const [editMember, setEditMember] = useState<StaffMember | null>(null);
  const [subjectsMember, setSubjectsMember] = useState<StaffMember | null>(null);
  const [togglingId, setTogglingId] = useState<string | null>(null);

  const [creds, setCreds] = useState<Credentials[] | null>(null);

  const { data: staff, isLoading, isError } = useListStaff({
    query: { queryKey: getListStaffQueryKey() }
  });

  const deleteMutation = useDeleteStaff();

  const handleDelete = (id: string) => {
    deleteMutation.mutate(
      { id },
      {
        onSuccess: () => {
          toast({ title: "Muvaffaqiyatli", description: "Xodim o'chirildi" });
          queryClient.invalidateQueries({ queryKey: getListStaffQueryKey() });
        },
        onError: () => {
          toast({ variant: "destructive", title: "Xatolik", description: "O'chirishda xatolik yuz berdi" });
        },
      }
    );
  };

  const handleNewPassword = async (member: StaffMember) => {
    if (!confirm(`${member.full_name} uchun yangi parol berilsinmi?\n\nEski parol ishlamay qoladi.`)) return;
    try {
      setCreds([await api<Credentials>(`/staff/${member.id}/new-password`, { method: "POST" })]);
      void queryClient.invalidateQueries({ queryKey: getListStaffQueryKey() });
    } catch (e) {
      toast({ variant: "destructive", title: "Xatolik", description: (e as Error).message });
    }
  };

  const handleOpenSignup = async (member: StaffMember) => {
    if (!confirm(`${member.full_name} parolni o'zi yaratsinmi?\n\nHozirgi paroli ishlamay qoladi. ID ni o'ziga berasiz.`)) return;
    try {
      setCreds([await api<Credentials>(`/staff/${member.id}/open-signup`, { method: "POST" })]);
      void queryClient.invalidateQueries({ queryKey: getListStaffQueryKey() });
    } catch (e) {
      toast({ variant: "destructive", title: "Xatolik", description: (e as Error).message });
    }
  };

  const handleToggleCanTeach = async (member: StaffMember) => {
    setTogglingId(member.id);
    try {
      const res = await fetch(`${API_BASE}/staff/${member.id}`, {
        method: "PATCH",
        headers: authHeaders(),
        body: JSON.stringify({ can_teach: !member.can_teach }),
      });
      if (res.ok) {
        toast({
          title: !member.can_teach ? "Dars o'tish faollashtirildi" : "Dars o'tish o'chirildi",
          description: `${member.full_name} uchun dars jadvali ${!member.can_teach ? "yoqildi" : "o'chirildi"}`,
        });
        queryClient.invalidateQueries({ queryKey: getListStaffQueryKey() });
      } else {
        const d = await res.json() as { error?: string };
        toast({ variant: "destructive", title: "Xatolik", description: d.error ?? "Yangilashda xatolik" });
      }
    } catch {
      toast({ variant: "destructive", title: "Xatolik", description: "Server bilan bog'lanib bo'lmadi" });
    }
    setTogglingId(null);
  };

  // Direktor va rahbariyat ham o'z maktabi xodimlarini boshqaradi (qo'shish/tahrir/o'chirish)
  const isAdmin = ["admin", "mudir", "director", "zam_direktor", "zavuch"].includes(user?.role ?? "");

  // Barcha fanlar ro'yxatini yig'ish (o'qituvchilarning subjects dan)
  const allSubjects = Array.from(new Set(
    (staff ?? [])
      .flatMap((s) => (s as StaffMember).subjects ?? [])
      .filter(Boolean)
  )).sort();

  const filteredStaff = (staff ?? []).filter(s => {
    const nameMatch = s.full_name.toLowerCase().includes(search.toLowerCase()) ||
      (ROLE_LABELS[s.role] || "").toLowerCase().includes(search.toLowerCase());
    if (!nameMatch) return false;
    if (filterSubject === "all") return true;
    return ((s as StaffMember).subjects ?? []).includes(filterSubject);
  });

  // Parolni o'zi yaratadigan xodimlar va ulardan hali o'tmaganlari
  const selfSignup = ((staff ?? []) as StaffMember[]).filter((s) => SELF_SIGNUP_ROLES.includes(s.role) && s.login_id);
  const waiting = selfSignup.filter((s) => !s.self_password);

  const managementRoles = ["director", "zam_direktor", "zavuch"];

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">Xodimlar</h1>
          <p className="text-muted-foreground mt-1">Maktab xodimlari ro'yxati</p>
        </div>
        {isAdmin && (
          <div className="flex flex-wrap gap-2">
            <Button variant="outline" asChild>
              <Link href="/staff/bulk-new">
                <Users className="w-4 h-4 mr-2" />
                Ommaviy qo'shish
              </Link>
            </Button>
            <Button asChild>
              <Link href="/staff/new">
                <Plus className="w-4 h-4 mr-2" />
                Yangi xodim
              </Link>
            </Button>
          </div>
        )}
      </div>

      {isAdmin && selfSignup.length > 0 && (
        <div className="flex flex-col gap-3 rounded-xl border p-4 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <div className="font-semibold">Ro'yxatdan o'tgan o'qituvchilar: {selfSignup.length - waiting.length} / {selfSignup.length}</div>
            <div className="text-sm text-muted-foreground">
              {waiting.length ? "Qolganlari saytda \"Ro'yxatdan o'tish\" → \"O'qituvchiman\" ni bosib, ID bilan o'ziga parol yaratadi." : "Hamma o'z parolini yaratgan."}
            </div>
          </div>
          {waiting.length > 0 && (
            <Button variant="outline" onClick={() => setCreds(waiting.map((s) => ({ full_name: s.full_name, login_id: s.login_id!, password: "" })))}>
              ID varaqalari ({waiting.length})
            </Button>
          )}
        </div>
      )}

      <div className="flex flex-col sm:flex-row items-start sm:items-center gap-3">
        <div className="relative flex-1 max-w-sm">
          <Search className="absolute left-2.5 top-2.5 h-4 w-4 text-muted-foreground" />
          <Input
            placeholder="Izlash (ism, lavozim)..."
            className="pl-8"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
        </div>
        {allSubjects.length > 0 && (
          <div className="flex items-center gap-2">
            <Filter className="w-4 h-4 text-muted-foreground flex-shrink-0" />
            <Select value={filterSubject} onValueChange={setFilterSubject}>
              <SelectTrigger className="w-48">
                <SelectValue placeholder="Fan bo'yicha filter..." />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">Barcha fanlar</SelectItem>
                {allSubjects.map(s => (
                  <SelectItem key={s} value={s}>{s}</SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
        )}
      </div>

      <div className="border rounded-md bg-card">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>F.I.O</TableHead>
              <TableHead>Lavozim</TableHead>
              <TableHead>Fanlar</TableHead>
              <TableHead>Biriktirilgan sinf</TableHead>
              <TableHead>Kirish ID</TableHead>
              {isAdmin && <TableHead className="w-[130px]"></TableHead>}
            </TableRow>
          </TableHeader>
          <TableBody>
            {isLoading ? (
              <TableRow>
                <TableCell colSpan={isAdmin ? 6 : 5} className="h-24 text-center">
                  <Loader2 className="w-6 h-6 animate-spin mx-auto text-primary" />
                </TableCell>
              </TableRow>
            ) : filteredStaff?.length === 0 ? (
              <TableRow>
                <TableCell colSpan={isAdmin ? 6 : 5} className="h-24 text-center text-muted-foreground">
                  {isError ? "Ro'yxatni yuklab bo'lmadi. Sahifani yangilang." : "Ma'lumot topilmadi"}
                </TableCell>
              </TableRow>
            ) : (
              (filteredStaff as StaffMember[])?.map((member) => (
                <TableRow key={member.id}>
                  <TableCell className="font-medium">
                    <div>{member.full_name}</div>
                    {managementRoles.includes(member.role) && member.can_teach && (
                      <Badge variant="outline" className="mt-0.5 text-xs border-green-400 text-green-700 bg-green-50">
                        Dars o'tadi
                      </Badge>
                    )}
                  </TableCell>
                  <TableCell>
                    <span className="inline-flex items-center px-2 py-0.5 rounded text-xs font-medium bg-secondary text-secondary-foreground border">
                      {ROLE_LABELS[member.role] || member.role}
                    </span>
                  </TableCell>
                  <TableCell>
                    {(member.subjects ?? []).length > 0 ? (
                      <div className="flex flex-wrap gap-1 max-w-[200px]">
                        {(member.subjects ?? []).map(s => (
                          <span key={s} className="inline-flex items-center px-1.5 py-0.5 rounded text-xs font-medium bg-blue-50 text-blue-700 border border-blue-200">
                            {s}
                          </span>
                        ))}
                      </div>
                    ) : (
                      <span className="text-muted-foreground text-xs italic">-</span>
                    )}
                  </TableCell>
                  <TableCell>
                    {member.class_name ? (
                      <span className="inline-flex items-center px-2 py-0.5 rounded text-xs font-medium bg-primary/10 text-primary border border-primary/20">
                        {member.class_name}
                      </span>
                    ) : (
                      <span className="text-muted-foreground text-xs italic">-</span>
                    )}
                  </TableCell>
                  <TableCell>
                    <div className="font-mono font-bold">{member.login_id || "—"}</div>
                    {isAdmin && SELF_SIGNUP_ROLES.includes(member.role) && (
                      <div className={`text-xs ${member.self_password ? "text-emerald-600" : "text-amber-600"}`}>{member.self_password ? "Ro'yxatdan o'tgan" : "Hali o'tmagan"}</div>
                    )}
                  </TableCell>
                  {isAdmin && (
                    <TableCell>
                      {(member.role as string) !== "admin" && (
                        <div className="flex items-center gap-1 flex-wrap">
                          {managementRoles.includes(member.role) && (
                            <Button
                              variant={member.can_teach ? "default" : "outline"}
                              size="sm"
                              className={`text-xs h-7 px-2 ${member.can_teach ? "bg-green-600 hover:bg-green-700 text-white" : "border-green-400 text-green-700 hover:bg-green-50"}`}
                              disabled={togglingId === member.id}
                              onClick={() => void handleToggleCanTeach(member)}
                              title="Dars o'tish ruxsatini boshqarish"
                            >
                              {togglingId === member.id
                                ? <Loader2 className="w-3 h-3 animate-spin" />
                                : member.can_teach ? "✓ Dars o'tadi" : "Dars o'tish"
                              }
                            </Button>
                          )}
                          {(TEACHING_ROLES.includes(member.role) || member.can_teach) && (
                            <Button
                              variant="ghost"
                              size="icon"
                              className="text-blue-600 hover:text-blue-700 hover:bg-blue-50 h-8 w-8"
                              onClick={() => setSubjectsMember(member)}
                              title="Fanlarni boshqarish"
                            >
                              <BookOpen className="w-4 h-4" />
                            </Button>
                          )}
                          <Button
                            variant="ghost"
                            size="icon"
                            className="h-8 w-8"
                            onClick={() => void handleNewPassword(member)}
                            title="Yangi parol berish"
                          >
                            <KeyRound className="w-4 h-4" />
                          </Button>
                          {SELF_SIGNUP_ROLES.includes(member.role) && (
                            <Button
                              variant="ghost"
                              size="icon"
                              className="h-8 w-8"
                              onClick={() => void handleOpenSignup(member)}
                              title="Parolni o'zi yaratsin"
                            >
                              <UserPlus className="w-4 h-4" />
                            </Button>
                          )}
                          <Button
                            variant="ghost"
                            size="icon"
                            className="text-muted-foreground hover:text-foreground h-8 w-8"
                            title="Tahrirlash"
                            onClick={() => setEditMember(member)}
                          >
                            <Pencil className="w-4 h-4" />
                          </Button>
                          <AlertDialog>
                            <AlertDialogTrigger asChild>
                              <Button variant="ghost" size="icon" className="text-destructive hover:text-destructive hover:bg-destructive/10 h-8 w-8">
                                <Trash2 className="w-4 h-4" />
                              </Button>
                            </AlertDialogTrigger>
                            <AlertDialogContent>
                              <AlertDialogHeader>
                                <AlertDialogTitle>Haqiqatan ham o'chirmoqchimisiz?</AlertDialogTitle>
                                <AlertDialogDescription>
                                  Bu amalni ortga qaytarib bo'lmaydi. {member.full_name} tizimdan o'chiriladi.
                                </AlertDialogDescription>
                              </AlertDialogHeader>
                              <AlertDialogFooter>
                                <AlertDialogCancel>Bekor qilish</AlertDialogCancel>
                                <AlertDialogAction
                                  onClick={() => handleDelete(member.id)}
                                  className="bg-destructive hover:bg-destructive/90"
                                >
                                  O'chirish
                                </AlertDialogAction>
                              </AlertDialogFooter>
                            </AlertDialogContent>
                          </AlertDialog>
                        </div>
                      )}
                    </TableCell>
                  )}
                </TableRow>
              ))
            )}
          </TableBody>
        </Table>
      </div>

      {creds && (
        <Dialog open onOpenChange={(o) => !o && setCreds(null)}>
          <DialogContent className="max-w-lg max-h-[85dvh] overflow-y-auto">
            <DialogHeader><DialogTitle>{creds.length > 1 ? "ID varaqalari" : creds[0]?.password ? "Yangi parol berildi" : "Parolni o'zi yaratadi"}</DialogTitle></DialogHeader>
            <StaffCredentials items={creds} />
          </DialogContent>
        </Dialog>
      )}

      {editMember && (
        <EditStaffDialog
          member={editMember}
          open={!!editMember}
          onClose={() => setEditMember(null)}
          onSaved={() => queryClient.invalidateQueries({ queryKey: getListStaffQueryKey() })}
        />
      )}

      {subjectsMember && (
        <ManageSubjectsDialog
          member={subjectsMember}
          open={!!subjectsMember}
          onClose={() => setSubjectsMember(null)}
          onSaved={() => queryClient.invalidateQueries({ queryKey: getListStaffQueryKey() })}
        />
      )}
    </div>
  );
}
