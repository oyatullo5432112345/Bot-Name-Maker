import { createContext, useContext, useState, useEffect } from "react";
import { Link, useLocation } from "wouter";
import { currentViewMaktab } from "@/lib/view-school";
import { useAuth } from "@/lib/use-auth";
import { useTheme } from "@/lib/theme";
import { useLogout } from "@workspace/api-client-react";
import { useQuery } from "@tanstack/react-query";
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
  CreditCard,
  ChevronRight,
  Settings,
  AlertTriangle,
  ScanFace,
  Building2,
  Eye,
  Lock,
  Activity,
  Palette,
  Menu,
} from "lucide-react";
import { Archazor, Guirlanda } from "@/components/qish-bezak";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { backgroundStyle, frameStyle, type Look } from "@/modules/games/player-look";
import { useDailyRewards } from "@/modules/games/use-daily-rewards";

const API_BASE = import.meta.env.BASE_URL.replace(/\/$/, "") + "/api";
const getToken = () => localStorage.getItem("talim_auth_token");

// Joriy foydalanuvchining maktabi — oddiy foydalanuvchi uchun yorliq ("Toshloq tumani · 3-maktab").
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
  return <p className={`text-xs font-semibold text-primary/80 truncate ${className}`}>🏫 {mine.tuman ? `${mine.tuman} tumani · ${mine.nom}` : mine.nom}</p>;
}

const roleDisplay: Record<string, string> = {
  admin: "Admin", director: "Direktor", mudir: "Obidov Boburjon",
  zam_direktor: "MMTB", zavuch: "O'quv ishlari mudiri",
  teacher: "Fan o'qituvchisi", sinf_rahbari: "Sinf rahbari",
  boshlangich_oqituvchi: "Boshlang'ich sinf o'qituvchisi",
  student: "O'quvchi", kutubxonachi: "Kutubxonachi",
};

function useUnreadAnnouncements() {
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
    staleTime: 60_000,
  });
  return data?.count ?? 0;
}

interface TangaInfo {
  look?: Look; total: number; unvon: { title: string; emoji: string; color: string } }

function useSupportUnread() {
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

type NavItem = {
  href: string;
  icon: React.ElementType;
  label: string;
  badge?: number;
};

/** Yon menyudagi qidiruv matni. Bo'sh bo'lsa hamma bo'lim ko'rinadi */
const NavQidiruv = createContext("");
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
  if (q ? !soda(`${label} ${kalit}`).includes(q) : faqatQidiruvda) return null;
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

// Pastki menyu tugmalari uchun har biriga alohida rang (jozibali ko'rinish uchun)
const TAB_ACCENTS = ["#3b82f6", "#8b5cf6", "#ec4899", "#f59e0b", "#22c55e"];


function NavSection({ label, children }: { label?: string; children: React.ReactNode }) {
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
function Brand({ compact = false }: { compact?: boolean }) {
  return (
    <Link href="/dashboard" aria-label="Ta'lim Platform, bosh sahifa" className="flex min-w-0 select-none items-center gap-2">
      <img
        src={`${import.meta.env.BASE_URL}imagine/belgi.webp`} alt="" width={40} height={40}
        className="h-10 w-10 shrink-0 rounded-xl bg-white object-cover shadow-[0_2px_6px_rgba(0,0,0,0.35),inset_0_0_0_1px_rgba(0,0,0,0.08)] ring-1 ring-amber-400/60"
      />
      <span className={`min-w-0 leading-none ${compact ? "max-[349px]:hidden" : ""}`}>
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
  unreadCount,
  handleLogout,
  logoutPending,
  onSkin,
}: {
  open: boolean;
  onClose: () => void;
  onOpenSidebar: () => void;
  user: { full_name?: string | null; role: string; class_name?: string | null; login?: string | null } | null;
  tanga: TangaInfo | null;
  unreadCount: number;
  handleLogout: () => void;
  logoutPending: boolean;
  onSkin: () => void;
}) {
  const [location] = useLocation();
  const initials = user?.full_name?.[0]?.toUpperCase() ?? "U";

  useEffect(() => { if (open) onClose(); }, [location]);

  const quickLinks = [
    { href: "/dashboard", icon: LayoutDashboard, label: "Bosh sahifa", emoji: "🏠" },
    { href: "/baholash", icon: ClipboardList, label: "Baholar", emoji: "📝" },
    { href: "/dars-jadvali", icon: CalendarDays, label: "Jadval", emoji: "📅" },
    { href: "/announcements", icon: Megaphone, label: "E'lonlar", emoji: "📢", badge: unreadCount },
    { href: "/intellektual", icon: Gamepad2, label: "Intellektual o'yinlar", emoji: "🧠" },
    { href: "/olimpiada", icon: Trophy, label: "Olimpiada", emoji: "🏆" },
    { href: "/kurs", icon: BookOpen, label: "Onlayn kurs", emoji: "🎓" },
  ];

  if (!open) return null;

  return (
    <>
      {/* Backdrop */}
      <div
        className="fixed inset-0 z-40 bg-black/50 backdrop-blur-sm"
        onClick={onClose}
      />
      {/* Bottom sheet */}
      <div className="fixed bottom-0 left-0 right-0 z-50 bg-background rounded-t-3xl shadow-2xl border-t">
        {/* Drag handle */}
        <div className="flex justify-center pt-3 pb-1">
          <div className="w-10 h-1 rounded-full bg-muted-foreground/30" />
        </div>

        <div className="px-4 pb-6 space-y-4 max-h-[80vh] overflow-y-auto">
          {/* Profile card */}
          <div
            className="rounded-2xl p-4 flex items-center gap-3"
            style={{
              backgroundColor: tanga ? tanga.unvon.color + "20" : "hsl(var(--muted))",
              ...backgroundStyle(tanga?.look?.bg),
              border: `1px solid ${tanga ? tanga.unvon.color + "40" : "transparent"}`,
            }}
          >
            <div
              className="w-12 h-12 rounded-2xl flex items-center justify-center text-white font-black text-lg shrink-0 shadow"
              style={{ background: tanga ? tanga.unvon.color : "#6366f1", ...frameStyle(tanga?.look?.frame) }}
            >
              {initials}
            </div>
            <div className="flex-1 min-w-0">
              <p className="font-bold text-sm truncate">{user?.full_name} {tanga?.look?.emoji}</p>
              <p className="text-xs text-muted-foreground truncate">{roleDisplay[user?.role ?? ""] || user?.role}</p>
              <SchoolBadge />
              {user?.class_name && <p className="text-xs text-muted-foreground">{user.class_name} sinf</p>}
            </div>
            {tanga && (
              <div className="text-right shrink-0">
                <p className="text-lg font-black" style={{ color: tanga.unvon.color }}>{tanga.total}</p>
                <p className="text-xs text-muted-foreground">🪙 tanga</p>
                <p className="text-xs" style={{ color: tanga.unvon.color }}>{tanga.unvon.emoji} {tanga.unvon.title}</p>
              </div>
            )}
          </div>

          {/* Quick navigation grid */}
          <div className="grid grid-cols-3 gap-2">
            {quickLinks.map(item => (
              <Link
                key={item.href}
                href={item.href}
                onClick={onClose}
                className="relative flex flex-col items-center gap-1.5 p-3 rounded-2xl bg-muted hover:bg-accent transition-colors"
              >
                <span className="text-2xl">{item.emoji}</span>
                <span className="text-xs font-medium text-center leading-tight">{item.label}</span>
                {item.badge && item.badge > 0 ? (
                  <span className="absolute top-1 right-1 w-4 h-4 bg-red-500 text-white rounded-full text-[10px] font-bold flex items-center justify-center">
                    {item.badge > 9 ? "9+" : item.badge}
                  </span>
                ) : null}
              </Link>
            ))}
          </div>

          <button
            onClick={onSkin}
            className="flex w-full items-center gap-3 rounded-2xl border px-4 py-3 text-sm font-medium transition-colors hover:bg-accent"
          >
            <Palette className="h-4 w-4 text-primary" /> Rang mavzusini almashtirish
          </button>

          {/* Actions */}
          <div className="flex gap-2">
            <button
              onClick={() => { onClose(); onOpenSidebar(); }}
              className="flex-1 flex items-center justify-center gap-2 py-3 rounded-2xl bg-primary text-primary-foreground font-semibold text-sm transition-all hover:opacity-90"
            >
              <Settings className="w-4 h-4" />
              To'liq menyu
            </button>
            <button
              onClick={handleLogout}
              disabled={logoutPending}
              className="flex items-center justify-center gap-2 px-4 py-3 rounded-2xl border text-muted-foreground font-medium text-sm hover:bg-accent transition-colors disabled:opacity-50"
            >
              <LogOut className="w-4 h-4" />
              Chiqish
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

// #5: maktab obunasi holati (PRO). /maktablar/mine dan.
interface SubState {
  locked?: boolean; is_mgmt?: boolean; is_admin?: boolean; nom?: string; deleted?: boolean;
  sub?: { active?: boolean; days_left?: number | null; warn?: boolean };
}
function useSubscription(): SubState | null {
  const [s, setS] = useState<SubState | null>(null);
  useEffect(() => {
    let alive = true;
    fetch(`${API_BASE}/maktablar/mine`, { headers: { Authorization: `Bearer ${getToken() ?? ""}` } })
      .then((r) => (r.ok ? r.json() : null))
      .then((d: SubState | null) => { if (alive) setS(d); })
      .catch(() => { /* jim */ });
    return () => { alive = false; };
  }, []);
  return s;
}

// To'liq qulf ekrani: obuna tugagan (to'lov) yoki maktab o'chirilgan (arxiv)
function LockedScreen({ nom, onLogout, deleted }: { nom?: string; onLogout: () => void; deleted?: boolean }) {
  return (
    <div className="fixed inset-0 z-[60] flex items-center justify-center p-6 bg-background">
      <div className="max-w-md w-full text-center space-y-5">
        <div className="w-16 h-16 mx-auto rounded-2xl bg-rose-500/15 flex items-center justify-center">
          <Lock className="w-8 h-8 text-rose-500" />
        </div>
        {deleted ? (
          <>
            <h1 className="text-xl font-extrabold">Maktab o'chirilgan</h1>
            <p className="text-sm text-muted-foreground">
              {nom ? `${nom} — ` : ""}bu maktab tuman administratori tomonidan o'chirilgan va arxivga olingan. Savollar bo'lsa rahbariyatga murojaat qiling.
            </p>
          </>
        ) : (
          <>
            <h1 className="text-xl font-extrabold">1 oylik bepul versiya tugadi</h1>
            <p className="text-sm text-muted-foreground">
              {nom ? `${nom} — ` : ""}platformadan foydalanishni davom ettirish uchun to'lovni amalga oshiring.
            </p>
            <div className="rounded-2xl border border-border bg-card p-4 text-left text-sm space-y-1">
              <p className="font-bold flex items-center gap-1.5"><CreditCard className="w-4 h-4" /> To'lov</p>
              <p className="text-muted-foreground">To'lov ma'lumotlari (YaTT hisob raqami) tez kunda shu yerda ko'rsatiladi. Maktab rahbariyatiga murojaat qiling.</p>
            </div>
          </>
        )}
        <button onClick={onLogout} className="text-xs text-muted-foreground underline">Chiqish</button>
      </div>
    </div>
  );
}

// Face ID qulfi: obuna tugagan (yoki maktab arxivga olingan) bo'lsa — rahbariyat uchun
// Face ID (va kiosk) butunlay yopiladi. Super-admin (admin) hech qachon qulflanmaydi.
export function FaceLockGuard({ children }: { children: React.ReactNode }) {
  const { user } = useAuth();
  const sub = useSubscription();
  if (!user || user.role === "admin") return <>{children}</>;
  const locked = !!sub?.deleted || !!sub?.locked;
  if (!locked) return <>{children}</>;
  return (
    <div className="fixed inset-0 z-[70] flex items-center justify-center p-6 bg-background">
      <div className="max-w-md w-full text-center space-y-5">
        <div className="w-16 h-16 mx-auto rounded-2xl bg-rose-500/15 flex items-center justify-center">
          <Lock className="w-8 h-8 text-rose-500" />
        </div>
        <h1 className="text-xl font-extrabold">Face ID yopiq</h1>
        <p className="text-sm text-muted-foreground">
          {sub?.deleted ? "Maktab o'chirilgan (arxivda)." : "1 oylik bepul versiya tugadi."}{" "}
          Face ID va davomat vaqtincha ishlamaydi. To'lovdan so'ng qayta ochiladi.
        </p>
        <Link href="/dashboard" className="inline-block text-xs text-primary underline">Bosh sahifaga</Link>
      </div>
    </div>
  );
}

export function AppLayout({ children }: { children: React.ReactNode }) {
  const { user, logout: authLogout } = useAuth();
  const [location] = useLocation();
  const { theme, toggleTheme, cycleSkin } = useTheme();
  const logoutMutation = useLogout();
  const unreadCount = useUnreadAnnouncements();
  const supportUnread = useSupportUnread();
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [qidiruv, setQidiruv] = useState("");
  const [quickSheetOpen, setQuickSheetOpen] = useState(false);
  const isStudent = user?.role === "student";
  const tanga = useTangaInfo(isStudent ?? false);
  useDailyRewards(isStudent ? user?.login : null);
  const subState = useSubscription();

  useEffect(() => { setDrawerOpen(false); setQuickSheetOpen(false); setQidiruv(""); }, [location]);

  const handleLogout = () => {
    setQuickSheetOpen(false);
    setDrawerOpen(false);
    logoutMutation.mutate(undefined, { onSuccess: () => authLogout() });
  };

  if (!user) return <>{children}</>;

  // #4/#5: Obuna / arxiv qulfi
  const subDeleted = !!subState?.deleted;         // #4: maktab o'chirilgan (arxivda)
  const subExpired = !subDeleted && !!subState?.locked; // #5: obuna tugagan (o'chirilmagan)
  const isAdminUser = user.role === "admin";
  // Obuna BIR XIL: o'quvchi, o'qituvchi, rahbariyat — hammasi bir maktab obunasiga bo'ysunadi.
  // Obuna tugasa yoki maktab o'chirilsa — admindan boshqa HAMMA (rahbariyat ham) qulflanadi.
  if (!isAdminUser && (subDeleted || subExpired)) {
    return <LockedScreen deleted={subDeleted} nom={subState?.nom} onLogout={handleLogout} />;
  }
  const subWarn = !!subState?.sub?.warn;          // 3 kundan kam qoldi
  const faceLockedForMgmt = false;                // obuna tugasa hamma qulflanadi — alohida Face-ID grace yo'q

  const isMudir = user.role === "mudir";
  // Super-admin: Sinflar/Xodimlar/Face ID faqat biror maktab tanlab ICHIGA kirganda ko'rinadi.
  // Maktab "Tuman boshqaruvi → Maktablar" dan tanlanadi (yoki yuqoridagi almashtirgichdan).
  const isAdminRole = user.role === "admin";
  const adminInSchool = isAdminRole && currentViewMaktab() !== "";
  const mgmtSchoolRoles = ["director","zam_direktor","zavuch"];
  const canSeeAnalytics = mgmtSchoolRoles.includes(user.role) || isAdminRole;
  const canViewStaff = !isMudir && (mgmtSchoolRoles.includes(user.role) || adminInSchool);
  const canViewClasses = !isMudir && (mgmtSchoolRoles.includes(user.role) || adminInSchool);
  const canUseFaceId = !isMudir && !faceLockedForMgmt && (["director","zam_direktor","zavuch","sinf_rahbari","boshlangich_oqituvchi"].includes(user.role) || adminInSchool);
  const canSeeLoginIds = !isMudir && ["admin","director","zam_direktor","zavuch","teacher","sinf_rahbari","boshlangich_oqituvchi"].includes(user.role);
  const initials = user.full_name?.[0]?.toUpperCase() ?? "U";
  const isDark = theme === "dark";

  const onHome = location === "/dashboard" || location === "/";
  const isActive = (href: string) =>
    href === "/dashboard" ? location === href || location === "/" : location.startsWith(href);

  const isGames = ["/intellektual", "/oyin", "/games"].some(isActive);

  const mobileNavItems: NavItem[] = !isMudir ? [
    { href: "/monitoring", icon: ClipboardCheck, label: "Monitoring" },
    { href: "/dars-jadvali", icon: CalendarDays, label: "Jadval" },
    { href: "/intellektual", icon: Gamepad2, label: "O'yinlar" },
    { href: "/announcements", icon: Megaphone, label: "E'lonlar", badge: unreadCount },
    { href: "/olimpiada", icon: Trophy, label: "Olimpiada" },
  ] : [
    { href: "/olimpiada", icon: Trophy, label: "Olimpiada" },
  ];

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
        <p className="px-3 py-4 text-center text-sm text-muted-foreground group-has-[a]/menyu:hidden">Bunday bo'lim topilmadi</p>
        <NavSection>
          {!isMudir && <NavLink href="/dashboard" icon={LayoutDashboard} label="Bosh sahifa" active={isActive("/dashboard")} />}
          <NavLink href="/monitoring" icon={ClipboardCheck} label="Monitoring" kalit="test" active={isActive("/monitoring")} />
          {canSeeAnalytics && <NavLink href="/analytics" icon={Activity} label="Faollik" kalit="statistika hisobot" active={isActive("/analytics")} />}
          {/* O'quvchilar ro'yxati — faqat sinf rahbari/boshlang'ich o'qituvchiga. Rahbariyat Sinflar → sinf ichidan topadi. */}
          {["sinf_rahbari","boshlangich_oqituvchi"].includes(user.role) && <NavLink href="/students" icon={GraduationCap} label="O'quvchilar" active={isActive("/students")} />}
          {canViewClasses && <NavLink href="/classes" icon={School} label="Sinflar" active={isActive("/classes")} />}
          {canViewStaff && <NavLink href="/staff" icon={Users} label="Xodimlar" active={isActive("/staff")} />}
          <NavLink href="/intellektual" icon={Gamepad2} label="Intellektual o'yinlar" kalit="zakovat sayohat" active={isGames} />
          <NavLink href="/kutubxona" icon={BookOpen} label="Kutubxona" kalit="kitob" active={isActive("/kutubxona")} />
        </NavSection>

        {!isMudir && (
          <NavSection label="Ta'lim">
            <NavLink href="/baholash" icon={ClipboardList} label="Baholash" kalit="baho kundalik" active={isActive("/baholash")} />
            {user.role !== "kutubxonachi" && (!isAdminRole || adminInSchool) && <NavLink href="/uy-vazifa" icon={NotebookPen} label="Uy vazifasi" kalit="topshiriq mashq" active={isActive("/uy-vazifa")} />}
            {canViewStaff && <NavLink href="/orinbosar" icon={UserRoundCheck} label="O'rinbosar o'qituvchi" kalit="almashtirish kelmagan ustoz bosh dars" active={isActive("/orinbosar")} />}
            {(canViewStaff || ["sinf_rahbari", "boshlangich_oqituvchi"].includes(user.role)) && <NavLink href="/chorak" icon={FileSpreadsheet} label="Chorak hisoboti" kalit="excel pdf baho davomat" active={isActive("/chorak")} />}
            {canUseFaceId && <NavLink href={(user.role === "sinf_rahbari" || user.role === "boshlangich_oqituvchi") ? "/faceid/enroll" : "/faceid"} icon={ScanFace} label="Face ID" kalit="davomat yuz" active={isActive("/faceid")} />}
            {canSeeLoginIds && <NavLink href="/admin/login-ids" icon={KeyRound} label="Kirish IDlari" kalit="parol login raqam ota-ona havola qr" active={isActive("/admin/login-ids")} />}
            {(!isAdminRole || adminInSchool) && <NavLink href="/dars-jadvali" icon={CalendarDays} label="Dars jadvali" kalit="soat" active={isActive("/dars-jadvali")} />}
            <NavLink href="/olimpiada" icon={Trophy} label="Olimpiada.Uz" active={isActive("/olimpiada")} />
            <NavLink href="/kurs" icon={BookOpen} label="Onlayn kurs" kalit="sertifikat modul" active={isActive("/kurs")} />
          </NavSection>
        )}

        <NavSection label="Boshqa">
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
          {!isMudir && <NavLink href="/chat" icon={MessageSquare} label="Qo'llab-quvvatlash" badge={supportUnread} active={isActive("/chat")} />}
        </NavSection>

        {!isMudir && user.role === "admin" && (
          <NavSection label="Tuman boshqaruvi">
            <NavLink href="/admin/maktablar" icon={Building2} label="Maktablar" active={isActive("/admin/maktablar")} />
            <NavLink href="/admin/kuzatuv" icon={Eye} label="Jonli kuzatuv" active={isActive("/admin/kuzatuv")} />
            <NavLink href="/admin/reset" icon={AlertTriangle} label="Xavfli zona" active={isActive("/admin/reset")} />
          </NavSection>
        )}

        {isStudent && (
          <NavSection label="Mening ma'lumotlarim">
            <NavLink href="/students/id-card" icon={CreditCard} label="Mening ID kartam" active={isActive("/students/id-card")} />
          </NavSection>
        )}

        {/* Ichkaridagi sahifalar: faqat qidirilganda chiqadi */}
        <NavSection label="Ichki sahifalar">
          {!isMudir && <NavLink faqatQidiruvda href="/qollanmalar" icon={BookOpen} label="Video qo'llanmalar" kalit="yordam dars" active={false} />}
          {isStudent && <NavLink faqatQidiruvda href="/tanga" icon={Trophy} label="Tangalarim" kalit="dokon sovga reyting" active={false} />}
          {canUseFaceId && <NavLink faqatQidiruvda href="/faceid/enroll" icon={ScanFace} label="Yuz qo'shish" kalit="face id royxat" active={false} />}
          {canUseFaceId && <NavLink faqatQidiruvda href="/faceid/hisobot" icon={ScanFace} label="Davomat hisoboti" kalit="face id excel kelmagan kechikkan" active={false} />}
          {(canViewStaff || isAdminRole || ["sinf_rahbari", "boshlangich_oqituvchi"].includes(user.role)) && <NavLink faqatQidiruvda href="/kurs/hisobot" icon={BookOpen} label="Kurs hisoboti" kalit="sertifikat olgan olmagan" active={false} />}
          {canViewStaff && <NavLink faqatQidiruvda href="/students/new" icon={GraduationCap} label="O'quvchi qo'shish" active={false} />}
          {canViewStaff && <NavLink faqatQidiruvda href="/staff/new" icon={Users} label="Xodim qo'shish" kalit="oqituvchi" active={false} />}
        </NavSection>
      </div>
      </NavQidiruv.Provider>

      {/* Footer */}
      <div className="border-t px-3 py-3 space-y-2">
        {/* Tanga info for students */}
        {isStudent && tanga && (
          <Link href="/tanga">
            <div
              className="flex items-center gap-2 px-3 py-2 rounded-xl mb-2 cursor-pointer hover:opacity-90 transition-opacity"
              style={{ background: tanga.unvon.color + "20", border: `1px solid ${tanga.unvon.color}40` }}
            >
              <span className="text-lg">{tanga.unvon.emoji}</span>
              <div className="flex-1 min-w-0">
                <p className="text-xs font-bold" style={{ color: tanga.unvon.color }}>{tanga.unvon.title}</p>
                <p className="text-xs text-muted-foreground">{tanga.total} 🪙 tanga</p>
              </div>
              <ChevronRight className="w-3 h-3 text-muted-foreground" />
            </div>
          </Link>
        )}
        <div className="flex items-center gap-3 px-2 py-2 rounded-lg bg-accent" style={backgroundStyle(tanga?.look?.bg)}>
          <div className="w-8 h-8 rounded-full bg-primary flex items-center justify-center text-primary-foreground font-bold text-sm shrink-0" style={frameStyle(tanga?.look?.frame)}>
            {initials}
          </div>
          <div className="min-w-0 flex-1">
            <p className="text-sm font-semibold truncate">{user.full_name} {tanga?.look?.emoji}</p>
            <p className="text-xs text-muted-foreground truncate">{roleDisplay[user.role] || user.role}</p>
            <SchoolBadge />
            {user.class_name && <p className="text-xs text-muted-foreground">{user.class_name} sinf</p>}
          </div>
        </div>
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
      <aside className="hidden lg:flex w-64 border-r flex-col shrink-0">
        {sidebarContent}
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
        unreadCount={unreadCount}
        handleLogout={handleLogout}
        logoutPending={logoutMutation.isPending}
        onSkin={cycleSkin}
      />

      {/* Main content */}
      <div className="flex-1 flex flex-col min-w-0">
        {/* Mobile header */}
        <header className="h-16 flex items-center gap-2 px-3 border-b bg-background shadow-[0_4px_16px_-10px_rgba(0,0,0,0.6)] lg:hidden sticky top-0 z-30">
          <MenuButton onClick={() => setQuickSheetOpen(true)} unread={unreadCount} />
          <div className="min-w-0 flex-1"><Brand compact /></div>
          {/* Bosh sahifada — "shu yerdasiz" belgisi, boshqa sahifalarda — qaytish tugmasi */}
          <Link
            href="/dashboard"
            aria-current={onHome ? "page" : undefined}
            className={`flex h-10 shrink-0 items-center gap-1.5 whitespace-nowrap rounded-xl px-3 text-[13px] font-bold transition active:scale-95 ${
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
        </header>

        <Guirlanda />
        {/* Page content */}
        <main className="flex-1 overflow-y-auto p-4 md:p-6 lg:p-8 pb-36 lg:pb-20">
          <div className="mx-auto max-w-6xl">
            {faceLockedForMgmt ? (
              <div className="mb-4 rounded-xl border border-rose-400/40 bg-rose-500/10 px-4 py-3 flex items-start gap-2.5">
                <Lock className="w-5 h-5 text-rose-500 shrink-0 mt-0.5" />
                <div className="text-sm">
                  <p className="font-bold text-rose-600 dark:text-rose-300">Bepul versiya tugadi — Face ID yopiq</p>
                  <p className="text-muted-foreground text-xs mt-0.5">To'lovni amalga oshiring. To'lov ma'lumotlari (YaTT hisob raqami) tez kunda qo'shiladi.</p>
                </div>
              </div>
            ) : subWarn ? (
              <div className="mb-4 rounded-xl border border-amber-400/40 bg-amber-500/10 px-4 py-3 flex items-start gap-2.5">
                <AlertTriangle className="w-5 h-5 text-amber-500 shrink-0 mt-0.5" />
                <div className="text-sm">
                  <p className="font-bold text-amber-600 dark:text-amber-300">Bepul versiya {subState?.sub?.days_left} kundan keyin tugaydi</p>
                  <p className="text-muted-foreground text-xs mt-0.5">Davom ettirish uchun to'lovni oldindan amalga oshiring.</p>
                </div>
              </div>
            ) : null}
          </div>
          <div key={location} className="mx-auto max-w-6xl page-fade">
            {children}
          </div>
          <Archazor path={location} />
        </main>

        {/* Mobile bottom tab bar */}
        <nav className="lg:hidden fixed bottom-0 left-0 right-0 z-30">
          <div className="mx-2 mb-2 rounded-2xl border bg-background/95 backdrop-blur shadow-[0_-4px_24px_-8px_rgba(0,0,0,0.25)]">
            <div className="flex items-center justify-around px-1 py-2">
              {mobileNavItems.map(({ href, icon: Icon, label, badge }, i) => {
                const active = href === "/intellektual" ? isGames : isActive(href);
                const accent = TAB_ACCENTS[i % TAB_ACCENTS.length];
                return (
                  <Link
                    key={href}
                    href={href}
                    onClick={() => {
                      if (href === "/announcements") {
                        localStorage.setItem("announcements_last_seen", String(Date.now()));
                      }
                    }}
                    className="flex flex-col items-center gap-0.5 px-1 min-[360px]:px-2.5 py-1 rounded-xl transition-all duration-150 active:scale-90"
                  >
                    <div
                      className={`relative flex items-center justify-center w-10 h-8 rounded-xl transition-all duration-200 ${
                        active ? "scale-105" : "scale-100"
                      }`}
                      style={active ? { background: `${accent}20` } : undefined}
                    >
                      <Icon className="w-5 h-5 relative" style={{ color: active ? accent : "hsl(var(--muted-foreground))" }} />
                      {badge && badge > 0 ? (
                        <span className="absolute -top-1 -right-1 w-4 h-4 bg-red-500 text-white rounded-full text-[10px] font-bold flex items-center justify-center">
                          {badge > 9 ? "9+" : badge}
                        </span>
                      ) : null}
                    </div>
                    <span
                      className={`text-[11px] transition-all duration-150 ${active ? "font-bold" : "font-medium text-muted-foreground"}`}
                      style={active ? { color: accent } : undefined}
                    >
                      {label}
                    </span>
                  </Link>
                );
              })}
            </div>
          </div>
        </nav>
      </div>
    </div>
  );
        }
