// Kirish IDlari: o'quvchilar (4 xonali) va xodimlar (5 xonali).
// Ekranda kartalar, "Chop etish" esa rasmiy A4 varaqni chiqaradi.

import { useMemo, useState, useEffect } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { KeyRound, Loader2, Printer, RefreshCw, Search, Wand2 } from "lucide-react";
import { BolimSarlavha } from "@/components/bolim-sarlavha";
import { Eslatma, Sorov, Tanlov } from "@/components/forma";
import { AmalMenyu, Harflar, Karta, Royxat } from "@/components/royxat";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { api } from "@/lib/face";
import { useAuth } from "@/lib/use-auth";
import { useToast } from "@/hooks/use-toast";
import { PrintSheet } from "./print-sheet";
import { StudentIdsSection } from "./student-ids-section";
import { HavolalarSection } from "@/modules/ota-ona/havolalar-section";

interface StaffIdRow {
  id: string;
  full_name: string;
  login: string;
  role: string;
  login_id: string | null;
  subjects?: string[] | null;
}

const ROLE_LABELS: Record<string, string> = {
  director: "Direktor",
  zam_direktor: "MMTB",
  zavuch: "O'quv ishlari mudiri",
  sinf_rahbari: "Sinf rahbari",
  teacher: "O'qituvchi",
  kutubxonachi: "Kutubxonachi",
  boshlangich_oqituvchi: "Boshlang'ich o'qituvchi",
};

// Ro'yxatdagi tartib: avval rahbariyat, keyin o'qituvchilar
const ROLE_ORDER = [
  "director", "zam_direktor", "zavuch", "sinf_rahbari",
  "teacher", "boshlangich_oqituvchi", "kutubxonachi",
];

const roleRank = (role: string) => {
  const i = ROLE_ORDER.indexOf(role);
  return i === -1 ? 99 : i;
};

// Lavozim matni: fan bor bo'lsa "Matematika o'qituvchisi" ko'rinishida
function positionLabel(r: StaffIdRow): string {
  const subjects = (r.subjects ?? []).filter(Boolean);
  if (subjects.length > 0) {
    if (r.role === "teacher") return `${subjects.join(", ")} o'qituvchisi`;
    if (r.role === "sinf_rahbari") return `Sinf rahbari (${subjects.join(", ")} o'qituvchisi)`;
  }
  return ROLE_LABELS[r.role] ?? r.role;
}

const bor = (r: StaffIdRow) => r.login_id?.length === 5;

function todayStr(): string {
  const d = new Date();
  const dd = String(d.getDate()).padStart(2, "0");
  const mm = String(d.getMonth() + 1).padStart(2, "0");
  return `${dd}.${mm}.${d.getFullYear()}`;
}

// Chop etiladigan rasmiy varaq jadvali
function StaffTable({ rows }: { rows: StaffIdRow[] }) {
  return (
    <table className="w-full border-collapse text-sm text-slate-900 bg-white">
      <thead>
        <tr className="bg-[#1e2a5a] text-white">
          <th className="px-3 py-2.5 text-left font-semibold w-10">№</th>
          <th className="px-3 py-2.5 text-left font-semibold">F.I.O</th>
          <th className="px-3 py-2.5 text-left font-semibold">Lavozim</th>
          <th className="px-3 py-2.5 text-center font-semibold w-36">Kirish ID</th>
        </tr>
      </thead>
      <tbody>
        {rows.map((r, i) => {
          const hasId = bor(r);
          return (
            <tr
              key={r.id}
              className={`${i % 2 ? "bg-slate-50" : "bg-white"} border-b border-slate-200`}
              style={{ pageBreakInside: "avoid" }}
            >
              <td className="px-3 py-2.5 text-slate-500 tabular-nums">{i + 1}</td>
              <td className="px-3 py-2.5 font-semibold">{r.full_name}</td>
              <td className="px-3 py-2.5">{positionLabel(r)}</td>
              <td className="px-3 py-2.5 text-center">
                {hasId ? (
                  <span className="font-mono text-lg font-black tracking-[0.25em] text-[#1e2a5a]">
                    {r.login_id}
                  </span>
                ) : (
                  <span className="text-xs font-semibold text-rose-500">Berilmagan</span>
                )}
              </td>
            </tr>
          );
        })}
      </tbody>
    </table>
  );
}

const MANAGERS = ["admin", "director", "zam_direktor", "zavuch"];

export default function LoginIdsPage() {
  const { user } = useAuth();
  const isManager = MANAGERS.includes(user?.role ?? "");
  const hasStudents = isManager || ["sinf_rahbari", "boshlangich_oqituvchi"].includes(user?.role ?? "") || (user?.role === "teacher" && !!user.class_name);
  const [tab, setTab] = useState<"students" | "parents" | "staff">(() => (new URLSearchParams(window.location.search).get("bolim") === "ota-ona" ? "parents" : "students"));
  const active = hasStudents ? tab : "staff";

  return (
    <div className="mx-auto max-w-3xl space-y-4 pb-12">
      <BolimSarlavha rasm={active === "staff" ? "xodim" : "oquvchi"} nom="Kirish IDlari" izoh={active === "students" ? "O'quvchilar 4 xonali ID bilan kiradi" : active === "parents" ? "Ota-onalar QR kod orqali botga ulanadi" : "Xodimlar 5 xonali ID va parol bilan kiradi"} />
      {hasStudents && (
        <Tanlov nom="Kimlarniki" qiymat={active} tanla={(v) => setTab(v)} variantlar={[["students", "O'quvchilar"], ["parents", "Ota-onalar"], ["staff", isManager ? "Xodimlar" : "Mening ID raqamim"]]} />
      )}
      {active === "students"
        ? <StudentIdsSection pickClass={isManager} />
        : active === "parents" ? <HavolalarSection pickClass={isManager} /> : <StaffIds />}
    </div>
  );
}

function StaffIds() {
  const { user } = useAuth();
  const { toast } = useToast();
  const qc = useQueryClient();
  const [myId, setMyId] = useState<string | null>(null);
  const [regenerating, setRegenerating] = useState(false);
  const [izla, setIzla] = useState("");
  const [sorov, setSorov] = useState<StaffIdRow | "hamma" | null>(null);

  const isAdmin = user?.role === "admin";
  const canSeeAll = MANAGERS.includes(user?.role ?? "");

  useEffect(() => {
    api<{ login_id: string }>("/auth/my-id")
      .then((d) => setMyId(d.login_id))
      .catch(() => {});
  }, []);

  const staffList = useQuery<StaffIdRow[]>({
    queryKey: ["staff-ids-all"],
    queryFn: () => api<StaffIdRow[]>("/admin/staff-ids"),
    enabled: canSeeAll,
  });

  // Admin akkaunti ro'yxatga kirmaydi; qolganlari lavozim tartibida chiqadi
  const rows = useMemo(() => {
    return (staffList.data ?? [])
      .filter((r) => r.role !== "admin")
      .sort(
        (a, b) =>
          roleRank(a.role) - roleRank(b.role) ||
          a.full_name.localeCompare(b.full_name, "uz")
      );
  }, [staffList.data]);

  const yoq = rows.filter((r) => !bor(r)).length;
  const korinadi = rows.filter((r) => r.full_name.toLowerCase().includes(izla.trim().toLowerCase()));

  const handleRegenerateAll = async () => {
    setRegenerating(true);
    try {
      const r = await api<{ updated: number }>("/admin/staff-ids/regenerate-all", { method: "POST" });
      toast({ title: `${r.updated} ta xodimga yangi ID berildi` });
      await qc.invalidateQueries({ queryKey: ["staff-ids-all"] });
    } catch (e) {
      toast({ variant: "destructive", title: "Xatolik", description: (e as Error).message });
    } finally {
      setRegenerating(false);
    }
  };

  const regenerateOne = async (staffId: string) => {
    try {
      await api<{ login_id: string }>("/admin/staff-ids/regenerate", {
        method: "POST",
        body: JSON.stringify({ staff_id: staffId }),
      });
      toast({ title: "Yangi ID berildi" });
      await qc.invalidateQueries({ queryKey: ["staff-ids-all"] });
    } catch (e) {
      toast({ variant: "destructive", title: "Xatolik", description: (e as Error).message });
    }
  };

  return (
    <div className="space-y-4">
      {myId && (
        <div className="flex items-center gap-4 rounded-2xl border bg-card p-4">
          <KeyRound className="h-6 w-6 shrink-0 text-primary" />
          <p className="min-w-0 flex-1 text-sm text-muted-foreground">Sizning Kirish ID raqamingiz</p>
          <b className="font-mono text-2xl tracking-[0.2em]">{myId}</b>
        </div>
      )}

      {isAdmin && yoq > 0 && (
        <div className="space-y-3 rounded-2xl border bg-card p-4">
          <Eslatma tus="sariq">{yoq} ta xodimda ID yo'q. Bittasiga ro'yxatdan "Yangi ID berish" bilan bering. "Hammaga yangi ID" esa bor IDlarni ham almashtiradi.</Eslatma>
          <Button variant="outline" onClick={() => setSorov("hamma")} disabled={regenerating} className="h-11 w-full">
            {regenerating ? <Loader2 className="h-4 w-4 animate-spin" /> : <Wand2 className="h-4 w-4" />} Hammaga yangi ID
          </Button>
        </div>
      )}
      {staffList.isError && <p role="alert" className="text-sm text-destructive">{(staffList.error as Error).message}</p>}

      {canSeeAll && !staffList.isError && (
        <>
          <div className="flex gap-2">
            <label className="relative min-w-0 flex-1">
              <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
              <Input className="h-11 pl-9" placeholder="Ism bo'yicha izlash" aria-label="Ism bo'yicha izlash" value={izla} onChange={(e) => setIzla(e.target.value)} />
            </label>
            <Button className="h-11 shrink-0" onClick={() => window.print()} disabled={rows.length === 0}><Printer className="h-4 w-4" /> Chop etish</Button>
          </div>
          <p className="text-sm text-muted-foreground">{rows.length} xodim{yoq > 0 && `, ${yoq} tasida ID yo'q`}</p>
          <Royxat rasm="xodim" yuklanmoqda={staffList.isLoading} bosh={korinadi.length === 0 && "Xodim topilmadi"}>
            {korinadi.map((r) => (
              <Karta key={r.id} belgi={<Harflar ism={r.full_name} />}
                menyu={isAdmin && <AmalMenyu kim={r.full_name} amallar={[{ nom: "Yangi ID berish", icon: RefreshCw, bajar: () => setSorov(r) }]} />}>
                <p className="break-words font-semibold leading-snug">{r.full_name}</p>
                <p className="text-sm text-muted-foreground">{positionLabel(r)}</p>
                {bor(r) ? <b className="font-mono text-xl tracking-[0.2em]">{r.login_id}</b> : <span className="text-sm font-semibold text-destructive">ID berilmagan</span>}
              </Karta>
            ))}
          </Royxat>
        </>
      )}
      <Sorov savol={sorov === null ? null : sorov === "hamma" ? "Hamma xodimga yangi ID berilsinmi?" : `${sorov.full_name}: yangi ID berilsinmi?`}
        matn={sorov === "hamma" ? "Barcha xodimlarning eski IDlari ishlamay qoladi. Ortga qaytarib bo'lmaydi." : "Eski ID ishlamay qoladi."}
        tugma="Yangi ID berish" yop={() => setSorov(null)} bajar={() => { if (sorov === "hamma") void handleRegenerateAll(); else if (sorov) void regenerateOne(sorov.id); }} />

      {/* Chop etish varag'i (faqat chop etishda ko'rinadi) */}
      <PrintSheet>
        <div className="flex items-center justify-between gap-4 border-b-4 border-[#1e2a5a] pb-3 mb-4">
          <img src="/tuman-logo.jpg" alt="" className="h-20 w-20 object-contain" />
          <div className="text-center flex-1">
            <div className="text-xs uppercase tracking-[0.25em] text-slate-500">Toshloq tumani</div>
            <div className="text-lg font-black text-[#1e2a5a] leading-tight">
              Maktabgacha va maktab ta'limi bo'limi
            </div>
            <div className="text-sm font-bold mt-1 text-slate-700">
              TA'LIM PLATFORM — XODIMLAR KIRISH IDLARI
            </div>
          </div>
          <img src="/kelajak-logo.jpg" alt="" className="h-20 w-20 object-contain rounded-lg" />
        </div>

        <div className="rounded-lg overflow-hidden border border-slate-300">
          <StaffTable rows={rows} />
        </div>

        <div className="mt-3 text-xs text-slate-600 flex justify-between">
          <span>Jami: <b>{rows.length}</b> ta xodim</span>
          <span>Sana: <b>{todayStr()}</b></span>
        </div>

        <div className="mt-10 grid grid-cols-2 gap-16 text-sm">
          <div>
            <div className="border-b border-slate-700 h-8" />
            <div className="mt-1 text-slate-600">Direktor (imzo)</div>
          </div>
          <div>
            <div className="border-b border-slate-700 h-8" />
            <div className="mt-1 text-slate-600">M.O.</div>
          </div>
        </div>

        <div className="mt-8 rounded-lg border border-rose-300 bg-rose-50 px-3 py-2 text-xs text-rose-800">
          <b>Diqqat:</b> ushbu kirish IDlari maxfiy. Har bir ID faqat tegishli xodimga beriladi
          va uchinchi shaxslarga berilmaydi.
        </div>
      </PrintSheet>
    </div>
  );
}
