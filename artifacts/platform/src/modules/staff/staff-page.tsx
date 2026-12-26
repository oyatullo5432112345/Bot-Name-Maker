import { useRasmlar } from "@/lib/rasmlar";
import { BolimSarlavha } from "@/components/bolim-sarlavha";
import { KetdiOynasi, type Ketuvchi } from "@/modules/arxiv/ketdi-oynasi";
import { AmalMenyu, Harflar, Karta, Royxat, Yorliq } from "@/components/royxat";
import { useState } from "react";
import { Link } from "wouter";
import { sahifasiniOch } from "@/lib/korish";
import { useAuth } from "@/lib/use-auth";
import {
  useListStaff,
  useListClasses,
  getListClassesQueryKey,
  getListStaffQueryKey,
} from "@workspace/api-client-react";
import { useQueryClient } from "@tanstack/react-query";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { Eye, Loader2, Plus, GraduationCap, Search, Pencil, BookOpen, Filter, Users, X, KeyRound, IdCard, UserPlus, ImageOff, LogOut } from "lucide-react";
import { useToast } from "@/hooks/use-toast";
import { api } from "@/lib/face";
import { COMMON_SUBJECTS, ROLE_LABELS, SELF_SIGNUP_ROLES, TEACHING_ROLES } from "./staff-common";
import { StaffCredentials, type Credentials } from "./staff-credentials";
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
import { YashirinQiymat } from "@/modules/students/yashirin-id";
import { tasdiqla } from "@/lib/tasdiq";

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
      <DialogContent className="max-h-[85dvh] max-w-xl overflow-y-auto">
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
      <DialogContent className="max-h-[85dvh] max-w-sm overflow-y-auto">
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
  /** Sinf rahbari "Sinflar" sahifasida ham ko'rinadi — ikkalasi birga yangilanadi */
  const refresh = () => {
    void queryClient.invalidateQueries({ queryKey: getListStaffQueryKey() });
    void queryClient.invalidateQueries({ queryKey: getListClassesQueryKey() });
  };
  const [search, setSearch] = useState("");
  const [filterSubject, setFilterSubject] = useState<string>("all");
  const [editMember, setEditMember] = useState<StaffMember | null>(null);
  const [subjectsMember, setSubjectsMember] = useState<StaffMember | null>(null);
  const [togglingId, setTogglingId] = useState<string | null>(null);

  const [creds, setCreds] = useState<Credentials[] | null>(null);

  const { data: staff, isLoading, isError } = useListStaff({
    query: { queryKey: getListStaffQueryKey() }
  });

  const rasmlar = useRasmlar();
  const suratniOlish = async (m: StaffMember) => {
    if (!(await tasdiqla({ savol: "Profil surati olib tashlansinmi?", matn: `${m.full_name} keyin boshqa surat qo'yishi mumkin.`, tugma: "Olib tashlash" }))) return;
    try {
      await api(`/rasmlar/xodim/${m.id}`, { method: "DELETE" });
      await queryClient.invalidateQueries({ queryKey: ["rasmlar"] });
      toast({ title: "Surat olib tashlandi", description: m.full_name });
    } catch (e) { toast({ variant: "destructive", title: "Xatolik", description: (e as Error).message }); }
  };
  const [ketdi, setKetdi] = useState<Ketuvchi | null>(null);

  const handleNewPassword = async (member: StaffMember) => {
    if (!(await tasdiqla({ savol: "Yangi parol berilsinmi?", matn: `${member.full_name}ning eski paroli ishlamay qoladi.`, tugma: "Yangi parol berish", xavfsiz: true }))) return;
    try {
      setCreds([await api<Credentials>(`/staff/${member.id}/new-password`, { method: "POST" })]);
      refresh();
    } catch (e) {
      toast({ variant: "destructive", title: "Xatolik", description: (e as Error).message });
    }
  };

  const handleOpenSignup = async (member: StaffMember) => {
    if (!(await tasdiqla({ savol: `${member.full_name} parolni o'zi yaratsinmi?`, matn: "Hozirgi paroli ishlamay qoladi. ID raqamni o'ziga berasiz.", tugma: "Ha, o'zi yaratsin", xavfsiz: true }))) return;
    try {
      setCreds([await api<Credentials>(`/staff/${member.id}/open-signup`, { method: "POST" })]);
      refresh();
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
        refresh();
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
      <BolimSarlavha rasm="xodim" nom="Xodimlar" izoh="Maktab xodimlari ro'yxati" />
      <div className="empty:hidden flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
        {isAdmin && (
          <div className="grid w-full grid-cols-2 gap-2 sm:flex sm:w-auto [&_a]:h-11 [&_a]:px-2 [&>button]:h-11 [&>button]:px-2 max-sm:text-[13px] sm:[&_a]:px-4 sm:[&>button]:px-4">
            <Button variant="outline" asChild>
              <Link href="/staff/bulk-new">
                <Users className="w-4 h-4" />
                Ommaviy qo'shish
              </Link>
            </Button>
            <Button asChild>
              <Link href="/staff/new">
                <Plus className="w-4 h-4" />
                Yangi xodim
              </Link>
            </Button>
          </div>
        )}
      </div>

      {isAdmin && selfSignup.length > 0 && (
        <div className="flex flex-col gap-3 rounded-xl border p-4 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <div className="font-semibold">Ro'yxatdan o'tgan xodimlar: {selfSignup.length - waiting.length} / {selfSignup.length}</div>
            <div className="text-sm text-muted-foreground">
              {waiting.length ? "Qolganlari saytda \"Ro'yxatdan o'tish\" → \"O'qituvchi yoki rahbarman\" ni bosib, ID bilan o'ziga parol yaratadi." : "Hamma o'z parolini yaratgan."}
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

      {!isLoading && filteredStaff.length > 0 && <p className="text-sm text-muted-foreground tabular-nums">{filteredStaff.length} xodim</p>}
      <Royxat rasm="xodim" yuklanmoqda={isLoading}
        bosh={filteredStaff.length === 0 && (isError ? "Ro'yxatni yuklab bo'lmadi. Sahifani yangilang." : "Ma'lumot topilmadi")}>
        {(filteredStaff as StaffMember[]).map((member) => {
          const rahbar = managementRoles.includes(member.role);
          const ozi = SELF_SIGNUP_ROLES.includes(member.role);
          return (
            <Karta key={member.id} belgi={<Harflar ism={member.full_name} rasm={rasmlar.xodim(member.id)} />}
              menyu={isAdmin && member.role !== "admin" && (
                <AmalMenyu kim={member.full_name}
                  amallar={[
                    { nom: "Shaxsiy varaqa", icon: IdCard, href: `/varaqa?x=${member.id}` },
                    ...(user?.role === "admin" ? [{ nom: "Sahifasini ko'rish", icon: Eye, bajar: () => void sahifasiniOch({ id: member.id }) }] : []),
                    { nom: "Tahrirlash", icon: Pencil, bajar: () => setEditMember(member) },
                    ...(TEACHING_ROLES.includes(member.role) || member.can_teach ? [{ nom: "Fanlarni boshqarish", icon: BookOpen, bajar: () => setSubjectsMember(member) }] : []),
                    ...(rahbar ? [{ nom: member.can_teach ? "Dars o'tishini o'chirish" : "Dars o'tishini yoqish", icon: GraduationCap, bajar: () => void handleToggleCanTeach(member), band: togglingId === member.id }] : []),
                    { nom: "Yangi parol berish", icon: KeyRound, bajar: () => void handleNewPassword(member) },
                    ...(ozi ? [{ nom: "Parolni o'zi yaratsin", icon: UserPlus, bajar: () => void handleOpenSignup(member) }] : []),
                    ...(rasmlar.xodim(member.id) ? [{ nom: "Profil suratini olib tashlash", icon: ImageOff, bajar: () => void suratniOlish(member) }] : []),
                    ...(member.id !== user?.id ? [{ nom: "Ishdan ketdi", icon: LogOut, bajar: () => setKetdi({ tur: "xodim", id: member.id, ism: member.full_name }) }] : []),
                  ]} />
              )}>
              <p className="break-words font-semibold leading-snug">{member.full_name}</p>
              <div className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-1 text-sm text-muted-foreground">
                {ROLE_LABELS[member.role] || member.role}
                {member.class_name && <Yorliq>{member.class_name}</Yorliq>}
                {rahbar && member.can_teach && <Yorliq>Dars o'tadi</Yorliq>}
              </div>
              {(member.subjects ?? []).length > 0 && <p className="mt-1 text-sm">{member.subjects!.join(", ")}</p>}
              <div className="mt-1.5 flex flex-wrap items-center gap-x-3 text-sm">
                <YashirinQiymat qiymat={member.login_id} ism={member.full_name} />
                {isAdmin && ozi && (
                  <span className={member.self_password ? "text-emerald-700 dark:text-emerald-400" : "text-amber-700 dark:text-amber-400"}>{member.self_password ? "Ro'yxatdan o'tgan" : "Hali o'tmagan"}</span>
                )}
              </div>
            </Karta>
          );
        })}
      </Royxat>

      {creds && (
        <Dialog open onOpenChange={(o) => !o && setCreds(null)}>
          <DialogContent className="max-w-lg max-h-[85dvh] overflow-y-auto">
            <DialogHeader><DialogTitle>{creds.length > 1 ? "ID varaqalari" : creds[0]?.password ? "Yangi parol berildi" : "Parolni o'zi yaratadi"}</DialogTitle></DialogHeader>
            <StaffCredentials items={creds} />
          </DialogContent>
        </Dialog>
      )}

      {ketdi && <KetdiOynasi kim={ketdi} yop={() => setKetdi(null)} />}

      {editMember && (
        <EditStaffDialog
          member={editMember}
          open={!!editMember}
          onClose={() => setEditMember(null)}
          onSaved={refresh}
        />
      )}

      {subjectsMember && (
        <ManageSubjectsDialog
          member={subjectsMember}
          open={!!subjectsMember}
          onClose={() => setSubjectsMember(null)}
          onSaved={refresh}
        />
      )}
    </div>
  );
}
