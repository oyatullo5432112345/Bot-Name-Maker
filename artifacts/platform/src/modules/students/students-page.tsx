import { BolimSarlavha } from "@/components/bolim-sarlavha";
import { SinfSurati } from "@/components/sinf-surati";
import { useRasmlar } from "@/lib/rasmlar";
import { KetdiOynasi, type Ketuvchi } from "@/modules/arxiv/ketdi-oynasi";
import { Qarindoshlar } from "@/modules/oila/qarindoshlar";
import { toqqizmi, useKollej } from "@/modules/oquv-yili/kollej";
import { AmalMenyu, Harflar, Karta, Royxat, Yorliq } from "@/components/royxat";
import { useState, useEffect } from "react";
import { Link, useSearch } from "wouter";
import { useAuth } from "@/lib/use-auth";
import {
  useListStudents,
  getListStudentsQueryKey,
  useListClasses,
  getListClassesQueryKey
} from "@workspace/api-client-react";
import { useQueryClient } from "@tanstack/react-query";
import { api } from "@/lib/face";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Plus, Search, Users, IdCard, Crown, ImageOff, LogOut, School, Phone, ScanFace } from "lucide-react";
import { useToast } from "@/hooks/use-toast";
import { YashirinId } from "./yashirin-id";
import { tasdiqla } from "@/lib/tasdiq";

/** Bir martada chiqadigan kartalar soni */
const QADAM = 60;

export default function StudentsList() {
  const { user } = useAuth();
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const [search, setSearch] = useState("");
  const [limit, setLimit] = useState(QADAM);
  const searchParams = new URLSearchParams(useSearch());
  const classFromUrl = searchParams.get("class");

  const isSinfRahbari = user?.role === "sinf_rahbari";
  const classFilter = classFromUrl
    ? { class_name: classFromUrl }
    : (isSinfRahbari && user?.class_name ? { class_name: user.class_name } : {});

  const { data: students, isLoading } = useListStudents(classFilter, {
    query: {
      queryKey: getListStudentsQueryKey(classFilter),
      staleTime: 15_000,
      refetchOnWindowFocus: true,
    }
  });

  const kollej = useKollej(user?.role !== "student");
  const [ketdi, setKetdi] = useState<Ketuvchi | null>(null);


  const isAdmin = user?.role === "admin";
  // Direktor va rahbariyat ham o'z maktabiga o'quvchi qo'sha oladi
  const canManage = ["admin", "director", "zam_direktor", "zavuch"].includes(user?.role ?? "");

  // #3: sinf rahbari ham o'z sinfidagi o'quvchini butunlay o'chira oladi
  const canDelete = canManage || isSinfRahbari;

  // Sinf nomini tabiiy tartiblash: avval raqam (1..11), keyin harf (A, B...)
  const gradeNum = (c: string): number => { const m = c.match(/^\s*(\d{1,2})/); return m ? parseInt(m[1]!, 10) : 999; };
  const classCmp = (a: string, b: string): number => { const ga = gradeNum(a), gb = gradeNum(b); return ga !== gb ? ga - gb : a.localeCompare(b, "uz"); };

  // #4/#5: rahbariyat va super-admin uchun qulay filtr (smena / bo'lim / sinf)
  const showFilters = !classFromUrl && !isSinfRahbari && canManage;
  const [isTwoShift, setIsTwoShift] = useState(false);
  const [smenaByClass, setSmenaByClass] = useState<Record<string, number | null>>({});
  const [classNames, setClassNames] = useState<string[]>([]);
  const [smenaSel, setSmenaSel] = useState("all");
  const [bolimSel, setBolimSel] = useState("all");
  const [classSel, setClassSel] = useState("all");
  useEffect(() => {
    if (!showFilters) return;
    void (async () => {
      try {
        const mine = await api<{ ikki_smena?: boolean }>("/maktablar/mine");
        setIsTwoShift(!!mine.ikki_smena);
        const rows = await api<{ name: string; smena: number | null }[]>("/classes/smenalar");
        const map: Record<string, number | null> = {};
        for (const r of rows) map[r.name] = r.smena;
        setSmenaByClass(map);
        setClassNames(rows.map((r) => r.name).sort(classCmp));
      } catch { /* jim */ }
    })();
  }, [showFilters]); // eslint-disable-line react-hooks/exhaustive-deps

  const classMatches = (cn: string): boolean => {
    if (classSel !== "all" && cn !== classSel) return false;
    if (bolimSel === "boshlangich" && !(gradeNum(cn) >= 1 && gradeNum(cn) <= 4)) return false;
    if (bolimSel === "yuqori" && gradeNum(cn) < 5) return false;
    if (smenaSel !== "all") { const sm = smenaByClass[cn]; if (sm != null && sm !== Number(smenaSel)) return false; }
    return true;
  };
  // tanlangan smena/bo'lim bo'yicha sinf ro'yxati (dropdown uchun)
  const classOptions = classNames.filter((cn) => {
    if (bolimSel === "boshlangich" && !(gradeNum(cn) >= 1 && gradeNum(cn) <= 4)) return false;
    if (bolimSel === "yuqori" && gradeNum(cn) < 5) return false;
    if (smenaSel !== "all") { const sm = smenaByClass[cn]; if (sm != null && sm !== Number(smenaSel)) return false; }
    return true;
  });

  const [grantingLogin, setGrantingLogin] = useState<string | null>(null);
  const getToken = () => localStorage.getItem("talim_auth_token");
  const handleGrantPro = async (login: string) => {
    setGrantingLogin(login);
    try {
      const t = getToken();
      const r = await fetch(`${import.meta.env.BASE_URL.replace(/\/$/, "")}/api/admin/grant-pro`, {
        method: "POST",
        headers: { "Content-Type": "application/json", ...(t ? { Authorization: `Bearer ${t}` } : {}) },
        body: JSON.stringify({ login, is_student: true, months: 12 }),
      });
      if (!r.ok) {
        const j = await r.json().catch(() => ({}));
        toast({ variant: "destructive", title: "Xatolik", description: j.error ?? "Pro berishda xatolik" });
        return;
      }
      toast({ title: "Pro versiya berildi", description: "1 yillik Pro faollashtirildi" });
      queryClient.invalidateQueries({ queryKey: getListStudentsQueryKey({}) });
    } finally {
      setGrantingLogin(null);
    }
  };

  // O'quvchi Face ID (yuz ma'lumoti) ni o'chirish — direktor/rahbariyat uchun
  const [fidBusy, setFidBusy] = useState<string | null>(null);
  const handleDeleteFaceId = async (login: string, name: string) => {
    if (!(await tasdiqla({ savol: "Yuz ma'lumoti o'chirilsinmi?", matn: `${name} keyin qayta ro'yxatdan o'tishi mumkin.`, tugma: "O'chirish" }))) return;
    setFidBusy(login);
    try {
      const t = getToken();
      const r = await fetch(`${import.meta.env.BASE_URL.replace(/\/$/, "")}/api/faceid/enroll/${encodeURIComponent(login)}`, {
        method: "DELETE",
        headers: t ? { Authorization: `Bearer ${t}` } : {},
      });
      if (r.ok) toast({ title: "Face ID o'chirildi", description: name });
      else { const j = await r.json().catch(() => ({})); toast({ variant: "destructive", title: "Xatolik", description: (j as { error?: string }).error ?? "Face ID o'chirishda xatolik" }); }
    } finally { setFidBusy(null); }
  };

  // Bitta sinf ko'rilayotgan bo'lsa, yuqorida shu sinfning surati turadi
  const rasmlar = useRasmlar();
  const { data: sinflar } = useListClasses({ query: { queryKey: getListClassesQueryKey(), enabled: !!classFilter.class_name } });
  const sinf = sinflar?.find((c) => c.name === classFilter.class_name);
  const suratniOlish = async (login: string, name: string) => {
    if (!(await tasdiqla({ savol: "Profil surati olib tashlansinmi?", matn: `${name} keyin boshqa surat qo'yishi mumkin.`, tugma: "Olib tashlash" }))) return;
    try {
      await api(`/rasmlar/oquvchi/${encodeURIComponent(login)}`, { method: "DELETE" });
      await queryClient.invalidateQueries({ queryKey: ["rasmlar"] });
      toast({ title: "Surat olib tashlandi", description: name });
    } catch (e) { toast({ variant: "destructive", title: "Xatolik", description: (e as Error).message }); }
  };

  const filteredStudents = (students ?? [])
    .filter((s) =>
      (s.full_name.toLowerCase().includes(search.toLowerCase()) ||
        s.class_name.toLowerCase().includes(search.toLowerCase())) &&
      (!showFilters || classMatches(s.class_name))
    )
    .sort((a, b) => {
      const c = classCmp(a.class_name, b.class_name);
      return c !== 0 ? c : a.full_name.localeCompare(b.full_name, "uz");
    });

  const pageTitle = classFromUrl
    ? `${classFromUrl} sinfi o'quvchilari`
    : isSinfRahbari && user?.class_name
    ? `${user.class_name} sinfi o'quvchilari`
    : "O'quvchilar";

  return (
    <div className="space-y-6">
      {classFromUrl && (
        <Link href="/classes" className="flex items-center gap-1.5 text-sm text-muted-foreground hover:text-foreground w-fit">
          ← Sinflar ro'yxatiga qaytish
        </Link>
      )}
      {sinf && classFilter.class_name ? <SinfSurati bosh sinf={{ id: sinf.id, nom: sinf.name }} sarlavha={pageTitle} izoh={sinf.teacher_name ? `Sinf rahbari: ${sinf.teacher_name}` : undefined} /> : <BolimSarlavha rasm="oquvchi" nom={pageTitle} izoh={classFromUrl ? "To'liq ro'yxatdan o'tgan o'quvchilarning ma'lumotlari" : isSinfRahbari ? "Sinfingiz o'quvchilari ro'yxati" : "Barcha o'quvchilar ro'yxati"} />}
      <div className="empty:hidden flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
        
        {canManage && (
          <div className="grid w-full grid-cols-2 gap-2 sm:flex sm:w-auto [&_a]:h-11 [&_a]:px-2 [&>button]:h-11 [&>button]:px-2 max-sm:text-[13px] sm:[&_a]:px-4 sm:[&>button]:px-4">
            <Button variant="outline" asChild>
              <Link href="/students/bulk-new">
                <Users className="w-4 h-4" />
                Ommaviy qo'shish
              </Link>
            </Button>
            <Button asChild>
              <Link href="/students/new">
                <Plus className="w-4 h-4" />
                Yangi o'quvchi
              </Link>
            </Button>
          </div>
        )}
      </div>

      {(canManage || ["sinf_rahbari", "boshlangich_oqituvchi"].includes(user?.role ?? "")) && !classFromUrl && <Qarindoshlar />}

      <div className="flex flex-wrap items-center gap-2">
        <div className="relative flex-1 min-w-[180px] max-w-sm">
          <Search className="absolute left-2.5 top-2.5 h-4 w-4 text-muted-foreground" />
          <Input
            placeholder="Izlash (ism, sinf)..."
            className="pl-8"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
        </div>
        {showFilters && (
          <>
            {isTwoShift && (
              <Select value={smenaSel} onValueChange={(v) => { setSmenaSel(v); setClassSel("all"); }}>
                <SelectTrigger className="w-[150px]" aria-label="Smena"><SelectValue placeholder="Smena" /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">Barcha smena</SelectItem>
                  <SelectItem value="1">1-smena</SelectItem>
                  <SelectItem value="2">2-smena</SelectItem>
                </SelectContent>
              </Select>
            )}
            <Select value={bolimSel} onValueChange={(v) => { setBolimSel(v); setClassSel("all"); }}>
              <SelectTrigger className="w-[150px]" aria-label="Bo'lim"><SelectValue placeholder="Bo'lim" /></SelectTrigger>
              <SelectContent>
                <SelectItem value="all">Barcha bo'lim</SelectItem>
                <SelectItem value="boshlangich">Boshlang'ich (1–4)</SelectItem>
                <SelectItem value="yuqori">Yuqori (5–11)</SelectItem>
              </SelectContent>
            </Select>
            <Select value={classSel} onValueChange={setClassSel}>
              <SelectTrigger className="w-[130px]" aria-label="Sinf"><SelectValue placeholder="Sinf" /></SelectTrigger>
              <SelectContent>
                <SelectItem value="all">Barcha sinf</SelectItem>
                {classOptions.map((cn) => <SelectItem key={cn} value={cn}>{cn}</SelectItem>)}
              </SelectContent>
            </Select>
          </>
        )}
      </div>

      {!isLoading && filteredStudents.length > 0 && <p className="text-sm text-muted-foreground tabular-nums">{filteredStudents.length} o'quvchi</p>}
      <Royxat rasm="oquvchi" yuklanmoqda={isLoading} bosh={filteredStudents.length === 0 && "Ma'lumot topilmadi"}>
        {filteredStudents.slice(0, limit).map((student) => (
          <Karta key={student.telegram_id} belgi={<Harflar ism={student.full_name} rasm={rasmlar.oquvchi(student.login)} />}
            menyu={
              <AmalMenyu kim={student.full_name}
                amallar={[
                  { nom: "Shaxsiy varaqa", icon: IdCard, href: `/varaqa?o=${student.telegram_id}` },
                  ...(isAdmin ? [{ nom: "Pro berish (1 yil)", icon: Crown, bajar: () => void handleGrantPro(student.login), band: grantingLogin === student.login }] : []),
                  ...(canDelete ? [{ nom: "Face ID yuzini o'chirish", icon: ScanFace, bajar: () => void handleDeleteFaceId(student.login, student.full_name), band: fidBusy === student.login }] : []),
                  ...((canDelete || user?.role === "boshlangich_oqituvchi") && rasmlar.oquvchi(student.login) ? [{ nom: "Profil suratini olib tashlash", icon: ImageOff, bajar: () => void suratniOlish(student.login, student.full_name) }] : []),
                  ...((canDelete || user?.role === "boshlangich_oqituvchi") && toqqizmi(student.class_name) ? [{ nom: kollej.chiqadi(student.login) ? "10-sinfda qoladi" : "Kollej yoki litseyga chiqadi", icon: School, bajar: () => void kollej.belgila(student.login, !kollej.chiqadi(student.login)) }] : []),
                  ...(canDelete ? [{ nom: "Maktabdan ketdi", icon: LogOut, bajar: () => setKetdi({ tur: "oquvchi", id: String(student.telegram_id), ism: student.full_name }) }] : []),
                ]} />
            }>
            <p className="break-words font-semibold leading-snug">{student.full_name}</p>
            <div className="mt-1.5 flex flex-wrap items-center gap-x-3 gap-y-1.5 text-sm">
              <Yorliq>{student.class_name}</Yorliq>
              {toqqizmi(student.class_name) && kollej.chiqadi(student.login) && <span className="font-medium text-amber-700 dark:text-amber-400">Kollej yoki litseyga</span>}
              {(canManage || user?.class_name === student.class_name) && <YashirinId login={student.login} sinf={student.class_name} ism={student.full_name} />}
              {student.phone_number && (
                <a href={`tel:${student.phone_number}`} className="inline-flex items-center gap-1.5 py-0.5 text-muted-foreground hover:text-foreground">
                  <Phone className="h-3.5 w-3.5" /> {student.phone_number}
                </a>
              )}
            </div>
          </Karta>
        ))}
      </Royxat>
      {!isLoading && filteredStudents.length > limit && (
        <Button variant="outline" className="h-11 w-full" onClick={() => setLimit(limit + QADAM)}>
          Yana ko'rsatish ({filteredStudents.length - limit} ta qoldi)
        </Button>
      )}
      {ketdi && <KetdiOynasi kim={ketdi} yop={() => setKetdi(null)} />}
    </div>
  );
}
