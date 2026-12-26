import { AmalMenyu, Karta, Royxat, Yorliq } from "@/components/royxat";
import { BolimSarlavha } from "@/components/bolim-sarlavha";
import { useEffect, useState } from "react";
import { useAuth } from "@/lib/use-auth";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { getListClassesQueryKey, useListClasses } from "@workspace/api-client-react";
import { Plus, Search } from "lucide-react";
import { toast } from "@/hooks/use-toast";
import { Tanlov } from "@/components/forma";
import { api } from "@/lib/face";
import { currentViewMaktab } from "@/lib/view-school";
import { HaftaKundaligi } from "@/modules/mezon/hafta-kundaligi";
import { MaktabTanlash } from "@/modules/mezon/maktab-tanlash";
import { SinfJadvali } from "@/modules/mezon/sinf-jadvali";
import { YillikJadval } from "@/modules/mezon/yillik-jadval";
import { ClassPick } from "@/modules/students/class-pick";
import { MezonJurnal } from "@/modules/mezon/mezon-jurnal";
import { MezonMaktablar } from "@/modules/mezon/mezon-maktablar";
import { ChorakTanlov, MezonOquvchi } from "@/modules/mezon/mezon-oquvchi";
import { EmaktabYuklash } from "@/modules/mezon/emaktab-yuklash";
import { MezonSozlama } from "@/modules/mezon/mezon-sozlama";
import { COMMON_SUBJECTS, TEACHING_ROLES } from "@/modules/staff/staff-common";

const API_BASE = import.meta.env.BASE_URL.replace(/\/$/, "") + "/api";
const TOKEN_KEY = "talim_auth_token";
function getToken() {
  return localStorage.getItem(TOKEN_KEY);
}

type Grade = {
  id: string;
  student_login: string;
  student_name: string;
  class_name: string;
  subject: string;
  grade: number;
  comment: string;
  teacher_name: string;
  teacher_login: string;
  created_at: string;
};

type Student = {
  login: string;
  full_name: string;
  class_name: string | null;
};

const SUBJECTS = [...COMMON_SUBJECTS, "Tasviriy san'at", "Boshqa"];
const GRADING_ROLES = ["admin", "director", "zam_direktor", "zavuch", ...TEACHING_ROLES];

const RANG: Record<number, string> = {
  5: "from-emerald-500 to-emerald-800", 4: "from-blue-500 to-blue-800", 3: "from-amber-500 to-amber-700",
  2: "from-red-500 to-red-800", 1: "from-slate-500 to-slate-700",
};
const BAHOLAR: [number, string][] = [[5, "A'lo"], [4, "Yaxshi"], [3, "Qoniqarli"], [2, "Qoniqarsiz"], [1, "Juda yomon"]];
type Bolim = "kundalik" | "fanlar" | "yil" | "davomat" | "jurnal" | "baho" | "tizim";
/** Bir martada chiqadigan baholar soni */
const QADAM = 60;

const sana = (iso: string) => new Date(iso).toLocaleDateString("ru-RU", { timeZone: "Asia/Tashkent" });

function BahoBelgi({ baho }: { baho: number }) {
  return <span aria-label={`Baho ${baho}`} className={`flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-gradient-to-br text-2xl font-extrabold text-white shadow-[inset_0_1px_1px_rgba(255,255,255,.45),0_3px_6px_rgba(0,0,0,.3)] ${RANG[baho] ?? RANG[1]}`}>{baho}</span>;
}

function AddGradeDialog({ onAdded }: { onAdded: () => void }) {
  const { user } = useAuth();
  const [open, setOpen] = useState(false);
  const [studentLogin, setStudentLogin] = useState("");
  const [studentName, setStudentName] = useState("");
  const [className, setClassName] = useState(user?.class_name ?? "");
  const [subject, setSubject] = useState("");
  const [grade, setGrade] = useState<string>("");
  const [comment, setComment] = useState("");
  const [studentSearch, setStudentSearch] = useState("");

  const { data: students = [] } = useQuery<Student[]>({
    queryKey: ["students-for-grade"],
    queryFn: async () => {
      const res = await fetch(`${API_BASE}/students`, {
        headers: { Authorization: `Bearer ${getToken()}` },
      });
      if (!res.ok) return [];
      return res.json();
    },
    enabled: open,
  });

  const filteredStudents = students.filter((s) =>
    s.full_name.toLowerCase().includes(studentSearch.toLowerCase()) ||
    (s.class_name ?? "").toLowerCase().includes(studentSearch.toLowerCase())
  );

  const mutation = useMutation({
    mutationFn: async () => {
      const res = await fetch(`${API_BASE}/grades`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${getToken()}`,
        },
        body: JSON.stringify({
          student_login: studentLogin,
          student_name: studentName,
          class_name: className,
          subject,
          grade: Number(grade),
          comment,
        }),
      });
      if (!res.ok) {
        const err = await res.json();
        throw new Error(err.error ?? "Xatolik");
      }
      return res.json();
    },
    onSuccess: () => {
      toast({ title: "Baho qo'yildi!" });
      setOpen(false);
      setStudentLogin("");
      setStudentName("");
      setStudentSearch("");
      setGrade("");
      setSubject("");
      setComment("");
      onAdded();
    },
    onError: (err: Error) => {
      toast({ title: err.message, variant: "destructive" });
    },
  });

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button className="h-11 w-full sm:w-auto">
          <Plus className="w-4 h-4" />
          Baho qo'yish
        </Button>
      </DialogTrigger>
      <DialogContent className="max-w-md">
        <DialogHeader>
          <DialogTitle>O'quvchiga baho qo'yish</DialogTitle>
        </DialogHeader>
        <div className="space-y-4">
          <div className="space-y-1.5">
            <Label>O'quvchini qidirish</Label>
            <Input
              placeholder="Ism bo'yicha qidirish..."
              value={studentSearch}
              onChange={(e) => {
                setStudentSearch(e.target.value);
                setStudentLogin(""); // ism o'zgarsa, eski tanlov bekor: baho boshqa o'quvchiga ketmasin
              }}
            />
            {studentSearch && !studentLogin && filteredStudents.length > 0 && (
              <div className="border rounded-md max-h-40 overflow-y-auto">
                {filteredStudents.slice(0, 10).map((s) => (
                  <button
                    key={s.login}
                    type="button"
                    className="w-full text-left px-3 py-2 text-sm hover:bg-muted flex justify-between items-center"
                    onClick={() => {
                      setStudentLogin(s.login);
                      setStudentName(s.full_name);
                      setClassName(s.class_name ?? "");
                      setStudentSearch(s.full_name);
                    }}
                  >
                    <span className="font-medium">{s.full_name}</span>
                    <span className="text-muted-foreground text-xs">{s.class_name} sinf</span>
                  </button>
                ))}
              </div>
            )}
            {studentLogin && (
              <p className="text-sm font-medium text-emerald-700 dark:text-emerald-400">
                ✓ Tanlandi: {studentName} ({className} sinf)
              </p>
            )}
          </div>

          <div className="space-y-1.5">
            <Label>Fan <span className="text-destructive">*</span></Label>
            <Select value={subject} onValueChange={setSubject}>
              <SelectTrigger><SelectValue placeholder="Fanni tanlang" /></SelectTrigger>
              <SelectContent>{SUBJECTS.map((s) => <SelectItem key={s} value={s}>{s}</SelectItem>)}</SelectContent>
            </Select>
          </div>

          <div className="space-y-1.5">
            <Label>Baho <span className="text-destructive">*</span></Label>
            <div className="grid grid-cols-5 gap-2">
              {BAHOLAR.map(([b, nom]) => (
                <button key={b} type="button" aria-label={`${b}, ${nom}`} aria-pressed={grade === String(b)} onClick={() => setGrade(String(b))}
                  className={`h-12 rounded-xl text-xl font-extrabold transition active:scale-95 ${grade === String(b) ? `bg-gradient-to-br text-white ring-2 ring-offset-2 ring-offset-background ring-blue-500 ${RANG[b]}` : "bg-muted text-muted-foreground"}`}>{b}</button>
              ))}
            </div>
            <p className="h-5 text-sm text-muted-foreground">{BAHOLAR.find(([b]) => String(b) === grade)?.[1]}</p>
          </div>

          <div className="space-y-1.5">
            <Label>Izoh (ixtiyoriy)</Label>
            <Input
              placeholder="Baho haqida qo'shimcha izoh..."
              value={comment}
              onChange={(e) => setComment(e.target.value)}
            />
          </div>

          <Button
            className="w-full"
            disabled={mutation.isPending || !studentLogin || !subject || !grade}
            onClick={() => mutation.mutate()}
          >
            {mutation.isPending ? "Saqlanmoqda..." : "Saqlash"}
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}

export default function BaholashPage() {
  const [limit, setLimit] = useState(QADAM);
  useEffect(() => localStorage.setItem("talim_kundalik_ochildi", "1"), []); // bosh sahifadagi "Yangi" belgisi o'chadi
  const { user } = useAuth();
  const queryClient = useQueryClient();
  const [search, setSearch] = useState("");

  const isTeacher = !!user && GRADING_ROLES.includes(user.role);
  const isStudent = user?.role === "student";

  // BSB va CHSB: yoqilgan maktabda jurnal birinchi turadi, 5 ballik baholar yonida qoladi
  const rahbariyat = ["admin", "director", "zam_direktor", "zavuch"].includes(user?.role ?? "");
  const { data: mezon, isLoading: mezonYuklanmoqda } = useQuery<{ dan: number | null; chorak: number; yoqilgan: boolean }>({ queryKey: ["mezon-holat"], queryFn: () => api("/mezon/holat"), enabled: isTeacher || isStudent, retry: false });
  const [tur, setTur] = useState<"mezon" | "besh">("mezon");

  // Bo'limlar: o'quvchida kundalik birinchi, xodimda jurnal
  const maktabsiz = user?.role === "admin" && !currentViewMaktab();
  const tablar: [Bolim, string][] = isStudent ? [["kundalik", "Hafta"], ["fanlar", "Fanlar"], ...(mezon?.yoqilgan ? [["yil", "Chorak"], ["davomat", "Davomat"]] as [Bolim, string][] : [])]
    : mezon ? [["jurnal", "Jurnal"], ...(mezon.yoqilgan ? [["baho", "Baholar"], ["davomat", "Davomat"]] as [Bolim, string][] : []), ...(rahbariyat ? [["tizim", "Tizim"]] as [Bolim, string][] : [])] : [["jurnal", "Jurnal"]];
  const [bolim, setBolim] = useState<Bolim | null>(null), faol = tablar.some(([k]) => k === bolim) ? bolim! : tablar[0]![0];
  const [sinfQ, setSinf] = useState(""), [chorakQ, setChorakQ] = useState("");
  const { data: sinflar = [] } = useListClasses({ query: { queryKey: getListClassesQueryKey(), enabled: isTeacher && !!mezon?.yoqilgan } });
  const birinchi = sinflar.map((c) => c.name).filter((n) => (parseInt(n, 10) || 0) >= (mezon?.dan ?? 1)).sort((a, b) => a.localeCompare(b, undefined, { numeric: true }))[0];
  // Fan o'qituvchisi faqat o'zi dars beradigan sinfni ko'radi
  const { data: darslarim } = useQuery<{ darslar: { sinf: string }[] }>({ queryKey: ["uy-vazifa-tanlov"], queryFn: () => api("/uy-vazifa/tanlov"), enabled: isTeacher && !!mezon });
  const sinf = sinfQ || (rahbariyat ? "" : user?.class_name) || (rahbariyat ? birinchi : darslarim?.darslar[0]?.sinf) || "", chorak = chorakQ || String(mezon?.chorak ?? 1);

  const { data: grades = [], isLoading } = useQuery<Grade[]>({
    queryKey: ["grades"],
    queryFn: async () => {
      const res = await fetch(`${API_BASE}/grades`, {
        headers: { Authorization: `Bearer ${getToken()}` },
      });
      if (!res.ok) throw new Error("Xatolik");
      return res.json();
    },
  });

  const deleteMutation = useMutation({
    mutationFn: async (id: string) => {
      const res = await fetch(`${API_BASE}/grades/${id}`, {
        method: "DELETE",
        headers: { Authorization: `Bearer ${getToken()}` },
      });
      if (!res.ok) throw new Error("O'chirishda xatolik");
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["grades"] });
      toast({ title: "Baho o'chirildi" });
    },
    onError: () => {
      toast({ title: "Xatolik yuz berdi", variant: "destructive" });
    },
  });

  const filtered = grades.filter((g) =>
    g.student_name.toLowerCase().includes(search.toLowerCase()) ||
    g.subject.toLowerCase().includes(search.toLowerCase()) ||
    g.class_name.toLowerCase().includes(search.toLowerCase())
  );

  const avgGrade = grades.length > 0
    ? (grades.reduce((sum, g) => sum + g.grade, 0) / grades.length).toFixed(1)
    : null;

  const subjectStats = grades.reduce<Record<string, { total: number; count: number }>>((acc, g) => {
    if (!acc[g.subject]) acc[g.subject] = { total: 0, count: 0 };
    acc[g.subject]!.total += g.grade;
    acc[g.subject]!.count += 1;
    return acc;
  }, {});

  return (
    <div className="space-y-6">
      <BolimSarlavha rasm="baho" nom="Kundalik.com" izoh={isStudent ? "Baholarim va qoldirgan darslarim" : "Baholar, BSB va CHSB, qoldirilgan darslar"} />
      {isTeacher && (mezon ? <EmaktabYuklash yoqaOladi={rahbariyat} /> : maktabsiz && <><MaktabTanlash /><div className="rounded-2xl border bg-card"><MezonMaktablar /></div></>)}
      {tablar.length > 1 && (
        <div role="tablist" aria-label="Kundalik.com bo'limlari" className="grid auto-cols-fr grid-flow-col gap-1 rounded-2xl bg-muted p-1">
          {tablar.map(([k, nom]) => <button key={k} type="button" role="tab" aria-selected={faol === k} onClick={() => setBolim(k)} className={`min-h-11 rounded-xl px-1 text-sm font-semibold transition-colors ${faol === k ? "bg-card text-foreground shadow" : "text-muted-foreground"}`}>{nom}</button>)}
        </div>
      )}
      {isStudent && faol === "kundalik" && <HaftaKundaligi />}
      {isStudent && faol === "yil" && <YillikJadval tur="baho" />}
      {isStudent && faol === "davomat" && <YillikJadval tur="davomat" />}
      {isTeacher && mezon && (faol === "baho" || faol === "davomat") && (
        <div className="space-y-4">
          <div className="grid gap-3 rounded-2xl border bg-card p-4 sm:grid-cols-2">
            <div className="space-y-1.5"><Label htmlFor="kd-sinf">Sinf</Label><ClassPick id="kd-sinf" value={sinf} onChange={setSinf} /></div>
            <div className="self-end"><ChorakTanlov qiymat={chorak} tanla={setChorakQ} /></div>
          </div>
          <SinfJadvali sinf={sinf} chorak={chorak} tur={faol} />
        </div>
      )}
      {isTeacher && mezon && faol === "tizim" && (
        <div className="divide-y rounded-2xl border bg-card"><MezonSozlama dan={mezon.dan} />{user?.role === "admin" && <MezonMaktablar />}</div>
      )}
      {(faol === "jurnal" || faol === "fanlar") && <>
      {mezonYuklanmoqda ? <Royxat rasm="baho" yuklanmoqda>{null}</Royxat> : mezon?.yoqilgan && (tur === "mezon" || (!isTeacher && !grades.length))
        ? (isStudent ? <MezonOquvchi joriy={mezon.chorak} /> : <MezonJurnal joriy={mezon.chorak} dan={mezon.dan ?? 1} boshSinf={sinf} />) : <>
      <div className="empty:hidden flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        {isTeacher && (
          <AddGradeDialog onAdded={() => queryClient.invalidateQueries({ queryKey: ["grades"] })} />
        )}
      </div>

      {grades.length > 0 && (
        <Card>
          <CardContent className="space-y-4 p-4">
            <dl className="grid grid-cols-4 gap-2 text-center">
              {([["Jami", grades.length], ["4 va 5", grades.filter((g) => g.grade >= 4).length], ["3", grades.filter((g) => g.grade === 3).length], ["O'rtacha", avgGrade ?? "—"]] as const).map(([k, v]) => (
                <div key={k} className="flex flex-col-reverse"><dt className="text-xs text-muted-foreground">{k}</dt><dd className="text-2xl font-bold tabular-nums">{v}</dd></div>
              ))}
            </dl>
            <div className="border-t pt-3">
              <h2 className="text-sm text-muted-foreground">Fanlar bo'yicha o'rtacha</h2>
              <div className="mt-2 flex flex-wrap gap-2">
                {Object.entries(subjectStats).map(([subj, stat]) => (
                  <span key={subj} className="rounded-xl border px-3 py-1.5 text-sm">{subj} <b className="tabular-nums">{(stat.total / stat.count).toFixed(1)}</b></span>
                ))}
              </div>
            </div>
          </CardContent>
        </Card>
      )}

      <div className="relative">
        <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
        <Input
          placeholder="Ism, fan yoki sinf..."
          className="pl-9"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
        />
      </div>

      <Royxat rasm="baho" yuklanmoqda={isLoading}
        bosh={filtered.length === 0 && (
          <>
            <p className="text-base font-medium">{search ? "Qidiruv bo'yicha baho topilmadi" : "Hozircha baho yo'q"}</p>
            {isTeacher && !search && <p className="mt-1">Baho qo'yish uchun yuqoridagi tugmani bosing</p>}
          </>
        )}>
        {filtered.slice(0, limit).map((g) => (
          <Karta key={g.id} belgi={<BahoBelgi baho={g.grade} />}
            menyu={isTeacher && (user?.role === "admin" || g.teacher_login === user?.login) && (
              <AmalMenyu kim={`${g.student_name}, ${g.subject}`} amallar={[]}
                ochirish={{ matn: `${g.student_name}: ${g.subject} fanidan ${g.grade} baho o'chiriladi.`, bajar: () => deleteMutation.mutate(g.id) }} />
            )}>
            <p className="break-words font-semibold leading-snug">{isStudent ? g.subject : g.student_name}</p>
            {!isStudent && <p className="mt-1 flex flex-wrap items-center gap-2 text-sm"><Yorliq>{g.class_name}</Yorliq>{g.subject}</p>}
            {g.comment && <p className="mt-1 break-words text-sm">{g.comment}</p>}
            <p className="mt-1 text-sm text-muted-foreground tabular-nums">{sana(g.created_at)} · {g.teacher_name}</p>
          </Karta>
        ))}
      </Royxat>
      {!isLoading && filtered.length > limit && (
        <Button variant="outline" className="h-11 w-full" onClick={() => setLimit(limit + QADAM)}>
          Yana ko'rsatish ({filtered.length - limit} ta qoldi)
        </Button>
      )}
      </>}
      {/* Boshlang'ich sinflar va eski baholar 5 ballikda qoladi */}
      {mezon?.yoqilgan && (isTeacher || grades.length > 0) && <Tanlov nom="Baholash turi" qiymat={tur} tanla={(v) => setTur(v)} variantlar={[["mezon", "BSB va CHSB"], ["besh", "5 ballik"]]} />}
      </>}
    </div>
  );
}
