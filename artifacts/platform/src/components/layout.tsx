import { TangaSoni, UnvonMedal } from "@/components/unvon-medal";
import { KorishQatori } from "@/components/korish-qatori";
import { korishda } from "@/lib/korish";
import { createContext, useContext, useState, useEffect } from "react";
import { Link, useLocation } from "wouter";
import { hisobgaOt, useOila } from "@/modules/oila/oila-bolimi";
import { ProfilRasmi } from "@/components/profil-rasmi";
import { currentViewMaktab } from "@/lib/view-school";
import { useAuth } from "@/lib/use-auth";
import { useTheme } from "@/lib/theme";
import { useLogout } from "@workspace/api-client-react";
import { useQuery } from "@tanstack/react-query";
import { addDays, uzToday } from "@/lib/uz-date";
import { MuddatYaqin, TolovKerak } from "@/modules/tolov/tolov-kerak";
import {
  LayoutDashboard,
  Users,
  GraduationCap,
  School,
  LogOut,
  Home,
  Gamepad2,
  Trophy,
  BookOpen,
  ClipboardList,
  ClipboardCheck,
  CalendarDays,
  MessageSquare,
  KeyRound,
  Megaphone, NotebookPen, FileSpreadsheet, UserRoundCheck,
  Sun,
  Moon,
  X,
  Search,
  Archive,
  HeartHandshake,
  UserSearch, UsersRound,
  IdCard,
  ChevronLeft, ChevronRight,
  AlertTriangle,
  ScanFace,
  Building2, Cctv,
  Lock,
  Activity,
  Palette,
  Menu,
  Landmark,
  CreditCard, MonitorPlay, Video, BellRing,
  FileCheck,
} from "lucide-react";
import { bolimRasmi } from "@/components/bolim-sarlavha";
import { useOrqaga, useOrqagaQaytish } from "@/lib/orqaga";
import { MenyuTili } from "@/components/til-tanlash";
import { PastkiQator } from "@/components/pastki-qator";
import { Archazor, Guirlanda } from "@/components/qish-bezak";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { ProBelgi, backgroundStyle, rasmliFon, type Look } from "@/modules/games/player-look";
import { useDailyRewards } from "@/modules/games/use-daily-rewards";

const API_BASE = import.meta.env.BASE_URL.replace(/\/$/, "") + "/api";
const getToken = () => localStorage.getItem("talim_auth_token");

// Joriy foydalanuvchining maktabi — oddiy foydalanuvchi uchun yorliq ("3-maktab, Toshloq tumani").
// BOSH ADMIN uchun — maktab tanlagich (dropdown): bitta maktabni tanlab, faqat o'shani ko'radi,
// yoki "Barcha maktablar" (aralash). Tanlov tokenga yoziladi, sahifa yangilanadi.
function SchoolBadge({ className = "" }: { className?: string }) {
  const [mine, setMine] = useState<{ nom?: string; tuman?: string; is_admin?: boolean } | null>(null);
  const [schools, setSchools] = useState<{ id: number; nom: string }[]>([]);
  const [view] = useState<string>(() => currentViewMaktab());
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    let alive = true;
    fetch(`${API_BASE}/maktablar/mine`, { headers: { Authorization: `Bearer ${getToken() ?? ""}` } })
      .then((r) => (r.ok ? r.json() : null))
      .then((d: { nom?: string; tuman?: string; is_admin?: boolean } | null) => { if (alive) setMine(d); })
      .catch(() => { /* jim */ });
    return () => { alive = false; };
  }, []);

  useEffect(() => {
    if (!mine?.is_admin) return;
    fetch(`${API_BASE}/maktablar`, { headers: { Authorization: `Bearer ${getToken() ?? ""}` } })
      .then((r) => (r.ok ? r.json() : []))
      .then((d: { id: number; nom: string }[]) => setSchools(Array.isArray(d) ? d : []))
      .catch(() => { /* jim */ });
  }, [mine?.is_admin]);

  const switchSchool = async (val: string) => {
    setBusy(true);
    try {
      const r = await fetch(`${API_BASE}/auth/view-school`, {
        method: "POST",
        headers: { "Content-Type": "application/json", Authorization: `Bearer ${getToken() ?? ""}` },
        body: JSON.stringify({ maktab_id: val === "" ? null : Number(val) }),
      });
      const j = (await r.json().catch(() => ({}))) as { token?: string };
      if (r.ok && j.token) {
        try { localStorage.setItem("talim_auth_token", j.token); } catch { /* jim */ }
        window.location.reload();
      } else { setBusy(false); }
    } catch { setBusy(false); }
  };

  if (mine?.is_admin) {
    return (
      <select
        value={view}
        disabled={busy}
        onChange={(e) => switchSchool(e.target.value)}
        title="Ko'rilayotgan maktab (tuman admini)"
        className={`text-xs font-bold text-primary bg-secondary border border-border rounded-lg px-2 py-1 cursor-pointer max-w-[180px] disabled:opacity-50 ${className}`}
      >
        <option value="">🏫 Barcha maktablar</option>
        {schools.map((s) => <option key={s.id} value={String(s.id)}>🏫 {s.nom}</option>)}
      </select>
    );
  }

  if (!mine?.nom) return null;
  return <p className={`text-xs font-semibold text-primary/80 truncate ${className}`}>🏫 {mine.tuman ? `${mine.nom}, ${mine.tuman} tumani` : mine.nom}</p>;
}

const roleDisplay: Record<string, string> = {
  admin: "Admin", director: "Direktor", mudir: "Obidov Boburjon",
  zam_direktor: "MMTB", zavuch: "O'quv ishlari mudiri",
  teacher: "Fan o'qituvchisi", sinf_rahbari: "Sinf rahbari",
  boshlangich_oqituvchi: "Boshlang'ich sinf o'qituvchisi",
  student: "O'quvchi", kutubxonachi: "Kutubxonachi", tuman_rahbari: "Xalq ta'limi bo'limi rahbari",
};

function useUnreadAnnouncements(enabled: boolean) {
  const { data } = useQuery<{ count: number }>({
    queryKey: ["announcements-unread-count"],
    queryFn: async () => {
      const t = getToken();
      const r = await fetch(`${API_BASE}/announcements`, {
        headers: t ? { Authorization: `Bearer ${t}` } : {},
      });
      if (!r.ok) return { count: 0 };
      const items = await r.json() as Array<{ created_at: string; mine: boolean }>;
      const lastSeen = localStorage.getItem("announcements_last_seen") ?? "0";
      const unread = items.filter(a => !a.mine && new Date(a.created_at).getTime() > Number(lastSeen));
      return { count: unread.length };
    },
    enabled,
    staleTime: 60_000,
  });
  return data?.count ?? 0;
}

interface TangaInfo {
  look?: Look; total: number; unvon: { id: string; title: string; emoji: string; color: string } }

function useSupportUnread(enabled: boolean) {
  const { data } = useQuery<{ count: number }>({
    queryKey: ["support-unread-count"],
    queryFn: async () => {
      const t = getToken();
      const r = await fetch(`${API_BASE}/support/unread`, {
        headers: t ? { Authorization: `Bearer ${t}` } : {},
      });
      if (!r.ok) return { count: 0 };
      return r.json() as Promise<{ count: number }>;
    },
    enabled,
    staleTime: 30_000,
    refetchInterval: 30_000,
  });
  return data?.count ?? 0;
}
function useTangaInfo(enabled: boolean) {
  const { data } = useQuery<TangaInfo>({
    queryKey: ["tanga-layout"],
    queryFn: async () => {
      const t = getToken();
      const r = await fetch(`${API_BASE}/tanga/my`, { headers: t ? { Authorization: `Bearer ${t}` } : {} });
      if (!r.ok) throw new Error("err");
      return r.json() as Promise<TangaInfo>;
    },
    enabled,
    staleTime: 60_000,
  });
  return data ?? null;
}

/** Yon menyudagi qidiruv matni. Bo'sh bo'lsa hamma bo'lim ko'rinadi */
const NavQidiruv = createContext("");
/** Planshetdagi yon panel: belgi va tagida nomi */
const NavReyka = createContext(false);
/** Kichik harf, hamma turdagi tutuq belgisi olib tashlanadi: "O'yin", "oʻyin" va "oyin" bir xil topiladi */
const soda = (matn: string) => matn.toLowerCase().replace(/['ʻʼ‘’`]/g, "");

function NavLink({ href, icon: Icon, label, badge, active, onClick, kalit = "", faqatQidiruvda }: {
  href: string; icon: React.ElementType; label: string;
  badge?: number; active: boolean; onClick?: () => void;
  /** Qidiruv shu so'zlar bo'yicha ham topadi */
  kalit?: string;
  /** Menyuda turmaydi, faqat qidirilganda chiqadi */
  faqatQidiruvda?: boolean;
}) {
  const q = soda(useContext(NavQidiruv).trim());
  const reyka = useContext(NavReyka);
  if (q ? !soda(`${label} ${kalit}`).includes(q) : faqatQidiruvda) return null;
  if (reyka) return (
    <Link href={href} onClick={onClick} aria-current={active ? "page" : undefined}
      className={`flex min-h-14 flex-col items-center justify-center gap-1 rounded-xl px-1 py-1.5 text-center text-[11px] font-semibold leading-tight transition active:scale-95 ${active ? "bg-primary/15 text-primary" : "text-muted-foreground hover:bg-accent hover:text-foreground"}`}>
      <span className="relative"><Icon className="h-6 w-6" />
        {badge && badge > 0 ? <span className="absolute -right-2.5 -top-1.5 grid h-4 min-w-4 place-items-center rounded-full bg-red-600 px-1 text-[10px] font-bold text-white">{badge > 9 ? "9+" : badge}</span> : null}
      </span>
      <span className="max-w-full break-words">{label}</span>
    </Link>
  );
  return (
    <Link
      href={href}
      onClick={onClick}
      className={`flex items-center gap-3 px-3 py-2 pointer-coarse:min-h-11 rounded-lg text-sm font-medium transition-colors relative ${
        active
          ? "bg-primary/10 text-primary"
          : "text-muted-foreground hover:bg-accent hover:text-foreground"
      }`}
    >
      <div className="relative shrink-0">
        <Icon className="w-4 h-4" />
        {badge && badge > 0 ? (
          <span className="absolute -top-1.5 -right-1.5 w-4 h-4 bg-red-500 text-white rounded-full text-[10px] font-bold flex items-center justify-center">
            {badge > 9 ? "9+" : badge}
          </span>
        ) : null}
      </div>
      <span className="flex-1">{label}</span>
      {badge && badge > 0 ? (
        <span className="text-xs bg-red-500 text-white rounded-full px-1.5 py-0.5 font-bold">{badge}</span>
      ) : null}
    </Link>
  );
}

const SECTION_COLORS: Record<string, string> = {
  "Guruh o'yinlari":   "text-pink-500",
  "Ta'lim":            "text-emerald-500",
  "Sozlamalar":        "text-slate-400",
  "Boshqa":            "text-amber-500",
  "Kutubxona boshqaruvi": "text-amber-500",
  "O'yinlar":          "text-pink-500",
  "Mening ma'lumotlarim": "text-blue-400",
};

function NavSection({ label, children }: { label?: string; children: React.ReactNode }) {
  if (useContext(NavReyka)) return <div role="group" aria-label={label} className="hidden space-y-1 border-b pb-2 last:border-0 has-[a]:block">{children}</div>;
  const labelColor = label ? (SECTION_COLORS[label] ?? "text-muted-foreground") : "";
  return (
    <div className="hidden space-y-0.5 has-[a]:block">
      {label && (
        <p className={`px-3 py-1 text-xs font-semibold uppercase tracking-wider ${labelColor}`}>
          {label}
        </p>
      )}
      {children}
    </div>
  );
}

// ===================================================
// Platforma belgisi va nomi. Bosilganda bosh sahifaga olib boradi.
// ===================================================
function Brand({ compact = false, tor }: { compact?: boolean; /** Yonida "Orqaga" ham bor: tor ekranda faqat belgi */ tor?: boolean }) {
  return (
    <Link href="/dashboard" aria-label="Ta'lim Platform, bosh sahifa" className="flex min-w-0 select-none items-center gap-2">
      <img
        src={`${import.meta.env.BASE_URL}imagine/belgi.webp`} alt="" width={40} height={40}
        className="h-10 w-10 shrink-0 rounded-xl bg-white object-cover shadow-[0_2px_6px_rgba(0,0,0,0.35),inset_0_0_0_1px_rgba(0,0,0,0.08)] ring-1 ring-amber-400/60"
      />
      <span translate="no" className={`min-w-0 leading-none ${tor ? "max-[439px]:hidden" : compact ? "max-[349px]:hidden" : ""}`}>
        <span className="block text-base font-black tracking-tight text-foreground">Ta'lim</span>
        <span className={`mt-0.5 block font-bold tracking-wide text-blue-600 dark:text-blue-400 ${compact ? "text-[11px]" : "text-xs"}`}>Platform</span>
      </span>
    </Link>
  );
}

// ===================================================
// Quick Access Bottom Sheet (mobile menu replacement)
// ===================================================
function QuickSheet({
  open,
  onClose,
  onOpenSidebar,
  user,
  tanga,
  handleLogout,
  logoutPending,
  onSkin,
}: {
  open: boolean;
  onClose: () => void;
  onOpenSidebar: () => void;
  user: { full_name?: string | null; role: string; class_name?: string | null; login?: string | null } | null;
  tanga: TangaInfo | null;
  handleLogout: () => void;
  logoutPending: boolean;
  onSkin: () => void;
}) {
  const [location] = useLocation();

  useEffect(() => { if (open) onClose(); }, [location]);

  if (!open) return null;

  return (
    <>
      {/* Backdrop */}
      <div
        className="fixed inset-0 z-40 bg-black/50 backdrop-blur-sm"
        onClick={onClose}
      />
      {/* Bottom sheet */}
      <div className="fixed inset-x-0 bottom-0 z-50 mx-auto max-w-xl bg-background rounded-t-3xl shadow-2xl border-t">
        {/* Drag handle */}
        <div className="flex justify-center pt-3 pb-1">
          <div className="w-10 h-1 rounded-full bg-muted-foreground/30" />
        </div>

        <div className="max-h-[85dvh] space-y-3 overflow-y-auto px-4 pb-5 pt-1">
          {/* Kim va qaysi maktab */}
          <div
            className={`flex items-center gap-4 rounded-2xl p-3 pl-4 ${rasmliFon(tanga?.look?.bg) ? "dark [&>*:not(:first-child)_*:not(span)]:!text-white" : ""}`}
            style={{
              backgroundColor: tanga ? tanga.unvon.color + "20" : "hsl(var(--muted))",
              ...backgroundStyle(tanga?.look?.bg),
              border: `1px solid ${tanga ? tanga.unvon.color + "40" : "transparent"}`,
            }}
          >
            <ProfilRasmi className="h-14 w-14 shrink-0 rounded-full text-lg text-white shadow" style={{ background: tanga ? tanga.unvon.color : "#6366f1" }} />
            <div className="min-w-0 flex-1">
              <p className="break-words font-bold leading-tight">{user?.full_name} {tanga?.look?.emoji}</p>
              <p className="flex items-center gap-1.5 text-sm text-muted-foreground"><span className="truncate">{user?.class_name ? `${user.class_name} sinf` : roleDisplay[user?.role ?? ""] || user?.role}</span>{tanga?.look?.pro && <ProBelgi />}</p>
              <SchoolBadge />
              {tanga && <p className="mt-1 flex items-center gap-1.5 text-sm font-semibold"><UnvonMedal id={tanga.unvon.id} className="h-7 w-7" />{tanga.unvon.title}</p>}
            </div>
            {tanga && (
              <div className="shrink-0 text-right">
                <p className="flex items-center justify-end gap-1 text-lg font-black tabular-nums" style={{ color: tanga.unvon.color }}>
                  <img src={bolimRasmi("tanga")} alt="tanga" className="h-6 w-6 object-contain" />{tanga.total}
                </p>
              </div>
            )}
          </div>

          <button
            onClick={() => { onClose(); onOpenSidebar(); }}
            className="flex h-12 w-full items-center justify-center gap-2 rounded-2xl min-[600px]:hidden bg-primary font-semibold text-primary-foreground transition hover:opacity-90 active:scale-[.98]"
          >
            <Menu className="h-5 w-5" /> Hamma bo'limlar
          </button>
          <MenyuTili />
          <div className="grid grid-cols-2 gap-2.5">
            <button onClick={onSkin} className="flex h-12 items-center justify-center gap-2 rounded-2xl border text-sm font-medium transition-colors hover:bg-accent">
              <Palette className="h-5 w-5 text-primary" /> Rangi
            </button>
            <button onClick={handleLogout} disabled={logoutPending} className="flex h-12 items-center justify-center gap-2 rounded-2xl border text-sm font-medium transition-colors hover:bg-accent disabled:opacity-50">
              <LogOut className="h-5 w-5 text-rose-500" /> Chiqish
            </button>
          </div>
        </div>
      </div>
    </>
  );
}

// Telefon panelidagi menyu tugmasi; burchagida o'qilmagan e'lonlar soni
function MenuButton({ onClick, unread }: { onClick: () => void; unread: number }) {
  return (
    <button
      onClick={onClick}
      className="relative flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-border bg-secondary text-foreground transition active:scale-95"
      aria-label={unread > 0 ? `Menyu, ${unread} ta yangi e'lon` : "Menyu"}
    >
      <Menu className="h-5 w-5" />
      {unread > 0 && (
        <span className="absolute -right-1 -top-1 flex h-4 min-w-4 items-center justify-center rounded-full bg-red-500 px-1 text-[10px] font-bold text-white">
          {unread > 9 ? "9+" : unread}
        </span>
      )}
    </button>
  );
}

// Maktab arxivda emasmi va to'lov boshlanganmi (/maktablar/mine)
interface MaktabHolati { nom?: string; deleted?: boolean; tolov?: { ishlayapti: boolean; yopiq: boolean; gacha: string | null } }
const useMaktabHolati = (login?: string) => useQuery<MaktabHolati | null>({
  queryKey: ["maktab-holati", login], enabled: !!login, staleTime: 60_000, refetchInterval: 10 * 60_000, retry: 1,
  queryFn: () => fetch(`${API_BASE}/maktablar/mine`, { headers: { Authorization: `Bearer ${getToken() ?? ""}` } }).then((r) => (r.ok ? r.json() : null)),
}).data ?? null;

/** Maktab arxivga o'tkazilgan: admindan boshqa hech kim kira olmaydi */
function ArxivEkrani({ nom, onLogout }: { nom?: string; onLogout: () => void }) {
  return (
    <div className="fixed inset-0 z-[60] flex items-center justify-center p-6 bg-background">
      <div className="max-w-md w-full text-center space-y-5">
        <div className="w-16 h-16 mx-auto rounded-2xl bg-rose-500/15 flex items-center justify-center">
          <Lock className="w-8 h-8 text-rose-500" />
        </div>
        <h1 className="text-xl font-extrabold">Maktab o'chirilgan</h1>
        <p className="text-sm text-muted-foreground">
          {nom ? `${nom} — ` : ""}bu maktab tuman administratori tomonidan o'chirilgan va arxivga olingan. Savollar bo'lsa rahbariyatga murojaat qiling.
        </p>
        <button onClick={onLogout} className="min-h-11 text-sm text-muted-foreground underline">Chiqish</button>
      </div>
    </div>
  );
}

/** Arxivdagi maktabda Face ID ham yopiq */
export function FaceLockGuard({ children }: { children: React.ReactNode }) {
  const { user } = useAuth();
  const holat = useMaktabHolati(user?.login);
  if (!user || user.role === "admin" || !holat?.deleted) return <>{children}</>;
  return (
    <div className="fixed inset-0 z-[70] flex items-center justify-center p-6 bg-background">
      <div className="max-w-md w-full text-center space-y-5">
        <Lock className="mx-auto h-10 w-10 text-rose-500" />
        <h1 className="text-xl font-extrabold">Face ID yopiq</h1>
        <p className="text-sm text-muted-foreground">Maktab o'chirilgan (arxivda).</p>
        <Link href="/dashboard" className="inline-block text-sm text-primary underline">Bosh sahifaga</Link>
      </div>
    </div>
  );
}

/** To'lov muddati tugagan o'quvchiga ham ochiq sahifalar */
const TOLOVSIZ = /^\/(tolov|tanga|sababli|oquv-markaz|monitoring|chat|announcements)(\/|$)/;

export function AppLayout({ children }: { children: React.ReactNode }) {
  const { user, logout: authLogout } = useAuth();
  const [location] = useLocation();
  const { theme, toggleTheme, cycleSkin } = useTheme();
  const logoutMutation = useLogout();
  const isTuman = user?.role === "tuman_rahbari"; // faqat tuman sahifalarini ko'radi
  const unreadCount = useUnreadAnnouncements(!isTuman);
  const supportUnread = useSupportUnread(!isTuman);
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [qidiruv, setQidiruv] = useState("");
  const [quickSheetOpen, setQuickSheetOpen] = useState(false);
  const isStudent = user?.role === "student";
  const korish = korishda(); // admin birovning sahifasini ko'ryapti
  const { data: oila } = useOila("", !!user && !isTuman && user.role !== "admin");
  const tanga = useTangaInfo(isStudent ?? false);
  useDailyRewards(isStudent && !korish ? user?.login : null);
  const maktabHolati = useMaktabHolati(user?.login);

  useEffect(() => { setDrawerOpen(false); setQuickSheetOpen(false); setQidiruv(""); }, [location]);
  const onHome = location === "/dashboard" || location === "/" || (user?.role === "mudir" && location === "/olimpiada");
  const orqaga = useOrqagaQaytish(user?.role ?? "", onHome);
  useOrqaga(drawerOpen || quickSheetOpen ? () => { setDrawerOpen(false); setQuickSheetOpen(false); } : null);

  const handleLogout = () => {
    setQuickSheetOpen(false);
    setDrawerOpen(false);
    logoutMutation.mutate(undefined, { onSuccess: () => authLogout() });
  };

  if (!user) return <>{children}</>;

  if (user.role !== "admin" && maktabHolati?.deleted) return <ArxivEkrani nom={maktabHolati.nom} onLogout={handleLogout} />;
  const tolovBoshlandi = !!maktabHolati?.tolov?.ishlayapti;
  const tolovKerak = isStudent && !!maktabHolati?.tolov?.yopiq;
  const gacha = maktabHolati?.tolov?.gacha;
  const tolovYaqin = isStudent && !tolovKerak && gacha && gacha <= addDays(uzToday(), 7) ? gacha : null;

  const isMudir = user.role === "mudir";
  // Super-admin: Sinflar/Xodimlar/Face ID faqat biror maktab tanlab ICHIGA kirganda ko'rinadi.
  // Maktab "Tuman boshqaruvi → Maktablar" dan tanlanadi (yoki yuqoridagi almashtirgichdan).
  const isAdminRole = user.role === "admin";
  const adminInSchool = isAdminRole && currentViewMaktab() !== "";
  const mgmtSchoolRoles = ["director","zam_direktor","zavuch"];
  const canSeeAnalytics = mgmtSchoolRoles.includes(user.role) || isAdminRole;
  const canViewStaff = !isMudir && (mgmtSchoolRoles.includes(user.role) || adminInSchool);
  const canViewClasses = !isMudir && (mgmtSchoolRoles.includes(user.role) || adminInSchool);
  const canUseFaceId = !isMudir && (["director","zam_direktor","zavuch","sinf_rahbari","boshlangich_oqituvchi"].includes(user.role) || adminInSchool);
  const canSeeLoginIds = !isMudir && ["admin","director","zam_direktor","zavuch","teacher","sinf_rahbari","boshlangich_oqituvchi"].includes(user.role);
  const isDark = theme === "dark";

  const isActive = (href: string) =>
    href === "/dashboard" ? location === href || location === "/" : location.startsWith(href);

  const isGames = ["/intellektual", "/oyin", "/games"].some(isActive);

  const bolimlar = (
    <>
        <p className="px-3 py-4 text-center text-sm text-muted-foreground group-has-[a]/menyu:hidden">Bunday bo'lim topilmadi</p>
        {isTuman && <NavSection><NavLink href="/dashboard" icon={LayoutDashboard} label="Tuman maktablari" active={onHome || isActive("/tuman")} /><NavLink href="/kuzatuv" icon={Cctv} label="Kuzatuv kameralari" active={isActive("/kuzatuv")} /></NavSection>}
        {!isTuman && <>
        <NavSection>
          {!isMudir && <NavLink href="/dashboard" icon={LayoutDashboard} label="Bosh sahifa" active={isActive("/dashboard")} />}
          {!isMudir && user.role !== "kutubxonachi" && <NavLink href="/monitoring" icon={ClipboardCheck} label="Monitoring" kalit="test" active={isActive("/monitoring")} />}
          {canSeeAnalytics && <NavLink href="/analytics" icon={Activity} label="Faollik" kalit="statistika hisobot" active={isActive("/analytics")} />}
          {/* O'quvchilar ro'yxati — faqat sinf rahbari/boshlang'ich o'qituvchiga. Rahbariyat Sinflar → sinf ichidan topadi. */}
          {["sinf_rahbari","boshlangich_oqituvchi"].includes(user.role) && <NavLink href="/students" icon={GraduationCap} label="O'quvchilar" active={isActive("/students")} />}
          {canViewClasses && <NavLink href="/classes" icon={School} label="Sinflar" active={isActive("/classes")} />}
          {canViewStaff && <NavLink href="/staff" icon={Users} label="Xodimlar" active={isActive("/staff")} />}
          {(canViewStaff || isAdminRole) && <NavLink href="/arxiv" icon={Archive} label="Arxiv" kalit="bitiruvchi ketgan attestat shahodatnoma" active={isActive("/arxiv")} />}
          <NavLink href="/intellektual" icon={Gamepad2} label="Intellektual o'yinlar" kalit="zakovat sayohat" active={isGames} />
          <NavLink href="/kutubxona" icon={BookOpen} label="Kutubxona" kalit="kitob" active={isActive("/kutubxona")} />
        </NavSection>

        {!isMudir && (
          <NavSection label="Ta'lim">
            <NavLink href="/baholash" icon={ClipboardList} label="Kundalik.com" kalit="baholash baho emaktab bsb chsb kundalik" active={isActive("/baholash")} />
            {user.role !== "kutubxonachi" && (!isAdminRole || adminInSchool) && <NavLink href="/uy-vazifa" icon={NotebookPen} label="Uy vazifasi" kalit="topshiriq mashq" active={isActive("/uy-vazifa")} />}
            {canViewStaff && <NavLink href="/orinbosar" icon={UserRoundCheck} label="O'rinbosar o'qituvchi" kalit="almashtirish kelmagan ustoz bosh dars" active={isActive("/orinbosar")} />}
            {(canViewStaff || ["sinf_rahbari", "boshlangich_oqituvchi"].includes(user.role)) && <NavLink href="/etibor" icon={HeartHandshake} label="E'tibor kerak" kalit="xavf kelmayotgan davomat baho tushgan" active={isActive("/etibor")} />}
            {(canViewStaff || ["sinf_rahbari", "boshlangich_oqituvchi"].includes(user.role)) && <NavLink href="/chorak" icon={FileSpreadsheet} label="Chorak hisoboti" kalit="excel pdf baho davomat" active={isActive("/chorak")} />}
            {(isStudent || isAdminRole || canViewStaff || ["sinf_rahbari", "boshlangich_oqituvchi"].includes(user.role)) && <NavLink href="/oquv-markaz" icon={GraduationCap} label="O'quv markazlari" kalit="kurs registon repetitor keldi ketdi manzil" active={isActive("/oquv-markaz")} />}
            {(isStudent || canViewStaff || ["sinf_rahbari", "boshlangich_oqituvchi"].includes(user.role)) && <NavLink href="/sababli" icon={FileCheck} label="Sababli kunlar" kalit="kasallik varaqasi ma'lumotnoma to'y pdf kelmagan" active={isActive("/sababli")} />}
            {canUseFaceId && <NavLink href={(user.role === "sinf_rahbari" || user.role === "boshlangich_oqituvchi") ? "/faceid/enroll" : "/faceid"} icon={ScanFace} label="Face ID" kalit="davomat yuz" active={isActive("/faceid")} />}
            {canSeeLoginIds && <NavLink href="/admin/login-ids" icon={KeyRound} label="Kirish IDlari" kalit="parol login raqam ota-ona havola qr" active={isActive("/admin/login-ids")} />}
            {(!isAdminRole || adminInSchool) && <NavLink href="/dars-jadvali" icon={CalendarDays} label="Dars jadvali" kalit="soat" active={isActive("/dars-jadvali")} />}
            <NavLink href="/olimpiada" icon={Trophy} label="Olimpiada.Uz" active={isActive("/olimpiada")} />
            <NavLink href="/kurs" icon={BookOpen} label="Onlayn kurs" kalit="sertifikat modul" active={isActive("/kurs")} />
          </NavSection>
        )}

        <NavSection label="Boshqa">
          {((tolovBoshlandi && (isStudent || canViewStaff || ["sinf_rahbari", "boshlangich_oqituvchi"].includes(user.role))) || adminInSchool) && <NavLink href="/tolov" icon={CreditCard} label="To'lov" kalit="obuna pul payme karta narx" active={isActive("/tolov")} />}
          {!isMudir && (
            <NavLink
              href="/announcements"
              icon={Megaphone}
              label="E'lonlar"
              badge={unreadCount}
              active={isActive("/announcements")}
              onClick={() => localStorage.setItem("announcements_last_seen", String(Date.now()))}
            />
          )}
          {canSeeAnalytics && !isMudir && <NavLink href="/avto-xabarlar" icon={BellRing} label="Avto xabarlar" kalit="telegram bot guruh statistika reyting jadval yuborish" active={isActive("/avto-xabarlar")} />}
          {!isMudir && <NavLink href="/chat" icon={MessageSquare} label="Qo'llab-quvvatlash" badge={supportUnread} active={isActive("/chat")} />}
        </NavSection>

        {!isMudir && user.role === "admin" && (
          <NavSection label="Tuman boshqaruvi">
            <NavLink href="/admin/maktablar" icon={Building2} label="Maktablar" active={isActive("/admin/maktablar")} />
            <NavLink href="/admin/rol" icon={UserSearch} label="Rol bo'yicha ko'rish" kalit="rollar profil sahifasini ochish" active={isActive("/admin/rol")} />
            <NavLink href="/admin/tuman-rahbari" icon={Landmark} label="Tuman rahbari" kalit="xalq talimi bolimi mudir telegram" active={isActive("/admin/tuman-rahbari")} />
            <NavLink href="/admin/tolov" icon={CreditCard} label={adminInSchool ? "To'lov sozlamasi" : "To'lov"} kalit="narx payme boshlash tushum obuna" active={isActive("/admin/tolov")} />
            <NavLink href="/admin/videolar" icon={Video} label="Videolar" kalit="instagram youtube havola savol tanga" active={isActive("/admin/videolar")} />
            <NavLink href="/admin/reklama" icon={MonitorPlay} label="Adsgram reklama" kalit="video tanga daromad" active={isActive("/admin/reklama")} />
            <NavLink href="/admin/reset" icon={AlertTriangle} label="Xavfli zona" active={isActive("/admin/reset")} />
          </NavSection>
        )}

        {user.role !== "admin" && user.role !== "tuman_rahbari" && (
          <NavSection label="Mening ma'lumotlarim">
            <NavLink href="/varaqa" icon={IdCard} label="Shaxsiy varaqam" kalit="id karta hujjat sertifikat attestat shahodatnoma diplom toifa" active={isActive("/varaqa")} />
          </NavSection>
        )}

        {/* Ichkaridagi sahifalar: faqat qidirilganda chiqadi */}
        <NavSection label="Ichki sahifalar">
          {!isMudir && <NavLink faqatQidiruvda href="/qollanmalar" icon={BookOpen} label="Video qo'llanmalar" kalit="yordam dars" active={false} />}
          {isStudent && <NavLink faqatQidiruvda href="/tanga" icon={Trophy} label="Tangalarim" kalit="dokon sovga reyting" active={false} />}
          {canUseFaceId && <NavLink faqatQidiruvda href="/faceid/enroll" icon={ScanFace} label="Yuz qo'shish" kalit="face id royxat" active={false} />}
          {canUseFaceId && <NavLink faqatQidiruvda href="/faceid/hisobot" icon={ScanFace} label="Davomat hisoboti" kalit="face id excel kelmagan kechikkan" active={false} />}
          {(canViewStaff || isAdminRole || ["sinf_rahbari", "boshlangich_oqituvchi"].includes(user.role)) && <NavLink faqatQidiruvda href="/kurs/hisobot" icon={BookOpen} label="Kurs hisoboti" kalit="sertifikat olgan olmagan" active={false} />}
          {canViewStaff && (!isAdminRole || adminInSchool) && <NavLink faqatQidiruvda href="/maktab-joyi" icon={Building2} label="Maktab joylashuvi" kalit="xarita manzil lokatsiya google yandex planshet" active={false} />}
          {canViewStaff && <NavLink faqatQidiruvda href="/oquv-yili" icon={GraduationCap} label="Yangi o'quv yili" kalit="sinf kotarish bitiruvchi 11-sinf kollej litsey" active={false} />}
          {canViewStaff && <NavLink faqatQidiruvda href="/students/new" icon={GraduationCap} label="O'quvchi qo'shish" active={false} />}
          {canViewStaff && <NavLink faqatQidiruvda href="/staff/new" icon={Users} label="Xodim qo'shish" kalit="oqituvchi" active={false} />}
        </NavSection>
        </>}
    </>
  );

  const sidebarContent = (
    <div className="flex flex-col h-full">
      {/* Sidebar header */}
      <div className="flex items-center justify-between px-4 py-3 border-b">
        <Brand />
        <div className="flex items-center gap-1">
          <button
            onClick={cycleSkin}
            title="Rang mavzusi" aria-label="Rang mavzusi"
            className="w-8 h-8 pointer-coarse:h-10 pointer-coarse:w-10 rounded-lg flex items-center justify-center text-muted-foreground hover:text-foreground hover:bg-accent transition-colors"
          >
            <Palette className="w-4 h-4" />
          </button>
          <button
            onClick={toggleTheme} aria-label={isDark ? "Kunduzgi rejim" : "Tungi rejim"}
            className="w-8 h-8 pointer-coarse:h-10 pointer-coarse:w-10 rounded-lg flex items-center justify-center text-muted-foreground hover:text-foreground hover:bg-accent transition-colors"
          >
            {isDark ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
          </button>
          <button
            onClick={() => setDrawerOpen(false)} aria-label="Menyuni yopish"
            className="w-8 h-8 pointer-coarse:h-10 pointer-coarse:w-10 rounded-lg flex items-center justify-center text-muted-foreground hover:text-foreground hover:bg-accent transition-colors lg:hidden"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      </div>

      {/* Nav */}
      <NavQidiruv.Provider value={qidiruv}>
      <div className="group/menyu flex-1 overflow-y-auto px-3 py-3 space-y-4">
        <label className="relative block">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
          <Input type="search" className="h-11 pl-9" placeholder="Bo'lim qidirish" aria-label="Bo'lim qidirish" value={qidiruv} onChange={(e) => setQidiruv(e.target.value)} />
        </label>
        <MenyuTili />
        {bolimlar}
      </div>
      </NavQidiruv.Provider>

      {/* Footer */}
      <div className="border-t px-3 py-3 space-y-2">
        {/* Tanga info for students */}
        {isStudent && tanga && (
          <Link href="/tanga" className="mb-2 flex min-h-16 items-center gap-3 rounded-2xl bg-amber-400/15 px-3 py-2 ring-1 ring-amber-400/60 transition-colors hover:bg-amber-400/25">
            <UnvonMedal id={tanga.unvon.id} className="h-12 w-12" />
            <span className="min-w-0 flex-1"><b className="block break-words text-sm leading-tight">{tanga.unvon.title}</b><TangaSoni n={tanga.total} className="mt-0.5" /></span>
            <ChevronRight className="h-4 w-4 shrink-0 text-muted-foreground" />
          </Link>
        )}
        <div className={`flex items-center gap-4 rounded-lg bg-accent px-3 py-3 ${rasmliFon(tanga?.look?.bg) ? "dark [&>*:not(:first-child)_*:not(span)]:!text-white" : ""}`} style={backgroundStyle(tanga?.look?.bg)}>
          <ProfilRasmi className="h-11 w-11 rounded-full bg-primary text-base text-primary-foreground" />
          <div className="min-w-0 flex-1">
            <p className="flex items-center gap-1.5 text-sm font-semibold"><span className="truncate">{user.full_name} {tanga?.look?.emoji}</span>{tanga?.look?.pro && <ProBelgi />}</p>
            <p className="text-xs text-muted-foreground truncate">{roleDisplay[user.role] || user.role}</p>
            <SchoolBadge />
            {user.class_name && <p className="text-xs text-muted-foreground">{user.class_name} sinf</p>}
          </div>
        </div>
        {oila?.azolar.filter((a) => a.kirish).map((a) => (
          <Button key={a.id} variant="ghost" size="sm" className="min-h-10 w-full justify-start" onClick={() => void hisobgaOt(a)}>
            <UsersRound className="mr-2 h-3.5 w-3.5 shrink-0 text-primary" /><span className="truncate">{a.ism}</span><span className="ml-auto text-xs text-muted-foreground">{a.izoh}</span>
          </Button>
        ))}
        <Button
          variant="ghost" size="sm"
          className="w-full justify-start text-muted-foreground"
          onClick={handleLogout}
          disabled={logoutMutation.isPending}
        >
          <LogOut className="w-3.5 h-3.5 mr-2" />
          Chiqish
        </Button>
      </div>
    </div>
  );

  return (
    <div className="flex min-h-screen w-full bg-background">
      {/* Desktop sidebar */}
      <aside className="sticky top-0 hidden h-dvh w-64 shrink-0 flex-col border-r lg:flex print:!hidden">
        {sidebarContent}
      </aside>

      {/* Planshet: hamma bo'lim chap tomonda doim ko'rinib turadi */}
      <aside className="sticky top-0 hidden h-dvh w-24 shrink-0 flex-col border-r min-[600px]:flex lg:hidden print:!hidden">
        <Link href="/dashboard" aria-label="Ta'lim Platform, bosh sahifa" className="flex h-16 shrink-0 items-center justify-center border-b">
          <img src={`${import.meta.env.BASE_URL}imagine/belgi.webp`} alt="" width={44} height={44} className="h-11 w-11 rounded-xl bg-white object-cover ring-1 ring-amber-400/60" />
        </Link>
        <NavQidiruv.Provider value={qidiruv}><NavReyka.Provider value={true}>
          <nav aria-label="Hamma bo'limlar" className="group/menyu min-h-0 flex-1 space-y-2 overflow-y-auto overscroll-contain px-1.5 py-2 [scrollbar-width:thin]">{bolimlar}</nav>
        </NavReyka.Provider></NavQidiruv.Provider>
      </aside>

      {/* Mobile drawer overlay */}
      {drawerOpen && (
        <div
          className="fixed inset-0 z-40 bg-black/50 lg:hidden"
          onClick={() => setDrawerOpen(false)}
        />
      )}

      {/* Mobile drawer panel */}
      <aside
        className={`fixed inset-y-0 left-0 z-50 w-72 bg-background border-r shadow-xl flex flex-col transition-[transform,visibility] duration-300 lg:hidden ${
          drawerOpen ? "translate-x-0" : "invisible -translate-x-full"
        }`}
      >
        {sidebarContent}
      </aside>


      {/* Quick Sheet */}
      <QuickSheet
        open={quickSheetOpen}
        onClose={() => setQuickSheetOpen(false)}
        onOpenSidebar={() => setDrawerOpen(true)}
        user={user}
        tanga={tanga}
        handleLogout={handleLogout}
        logoutPending={logoutMutation.isPending}
        onSkin={cycleSkin}
      />

      {/* Main content */}
      <div className="flex-1 flex flex-col min-w-0">
        <KorishQatori ism={user.full_name} />
        {/* Mobile header */}
        <header className={`h-16 flex items-center gap-2 px-3 border-b bg-background shadow-[0_4px_16px_-10px_rgba(0,0,0,0.6)] lg:hidden sticky ${korish ? "top-12" : "top-0"} z-30`}>
          {!onHome && (
            <button type="button" onClick={() => void orqaga()} aria-label="Orqaga"
              className="flex h-10 min-w-10 shrink-0 items-center justify-center gap-1 rounded-xl border border-border bg-secondary text-sm font-bold text-foreground transition active:scale-95 min-[520px]:pl-2 min-[520px]:pr-3">
              <ChevronLeft className="h-6 w-6" /> <span className="hidden min-[520px]:inline">Orqaga</span>
            </button>
          )}
          <div className="flex min-w-0 flex-1 items-center gap-2 min-[600px]:hidden">
            <MenuButton onClick={() => setQuickSheetOpen(true)} unread={unreadCount} />
            <Brand compact tor={!onHome} />
          </div>
          <label className="relative mr-auto hidden w-full max-w-sm min-[600px]:block">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
            <Input type="search" className="h-10 rounded-xl pl-9" placeholder="Bo'lim qidirish" aria-label="Bo'lim qidirish" value={qidiruv} onChange={(e) => setQidiruv(e.target.value)} />
          </label>
          {/* Bosh sahifada — "shu yerdasiz" belgisi, boshqa sahifalarda — qaytish tugmasi */}
          <Link
            href="/dashboard"
            aria-current={onHome ? "page" : undefined}
            className={`flex h-10 shrink-0 items-center gap-1.5 whitespace-nowrap rounded-xl min-[600px]:hidden px-3 text-[13px] font-bold transition active:scale-95 ${
              onHome
                ? "border border-primary/40 bg-primary/10 text-primary"
                : "bg-gradient-to-b from-blue-500 to-blue-700 text-white shadow-[0_3px_10px_rgba(37,99,235,0.45),inset_0_1px_0_rgba(255,255,255,0.35)]"
            }`}
          >
            <Home className="h-4 w-4" /> Bosh sahifa
          </Link>
          <button
            onClick={toggleTheme}
            aria-label={isDark ? "Kunduzgi rejim" : "Tungi rejim"}
            className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl text-muted-foreground transition-colors hover:bg-accent hover:text-foreground"
          >
            {isDark ? <Sun className="h-5 w-5" /> : <Moon className="h-5 w-5" />}
          </button>
          <div className="hidden shrink-0 min-[600px]:block"><ProfilRasmi belgi={false} bosilganda={() => setQuickSheetOpen(true)} className="h-10 w-10 rounded-full bg-primary text-base text-primary-foreground" /></div>
        </header>

        <Guirlanda ustida={onHome} />
        {/* Page content */}
        <main className="flex-1 overflow-y-auto p-4 pb-28 min-[600px]:pb-12 md:p-6 md:pb-12 lg:p-8 lg:pb-20">
          <div key={location} className="mx-auto max-w-6xl page-fade 2xl:max-w-7xl">
            {!onHome && (
              <button type="button" onClick={() => void orqaga()} className="orqaga-keng -ml-1 mb-2 min-h-11 cursor-pointer items-center gap-1 pr-3 text-sm font-medium text-primary">
                <ChevronLeft className="h-5 w-5" /> Orqaga
              </button>
            )}
            {tolovYaqin && onHome && <MuddatYaqin gacha={tolovYaqin} />}
            {tolovKerak && !TOLOVSIZ.test(location) ? <TolovKerak /> : children}
          </div>
          <Archazor path={location} />
        </main>

        <PastkiQator role={user.role} elon={unreadCount} faol={(href) => (href === "/intellektual" ? isGames : isActive(href))} />
      </div>
    </div>
  );
        }
