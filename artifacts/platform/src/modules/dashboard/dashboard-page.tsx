import { useAuth } from "@/lib/use-auth";
import { useQuery } from "@tanstack/react-query";
import {
  useGetDashboardStats,
  getGetDashboardStatsQueryKey,
} from "@workspace/api-client-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Users, School, GraduationCap, Loader2, Megaphone, Pin, ChevronRight, Trophy } from "lucide-react";
import { Link } from "wouter";
import { ConfirmCard } from "@/modules/activity/confirm-card";
import { DashboardHero } from "@/components/dashboard-hero";
import { API_BASE } from "./dashboard-shared";
import { StudentDashboard } from "./student-dashboard";
import { TeacherDashboard } from "./teacher-dashboard";

function getMorningGreeting(name: string): string {
  const h = new Date().getHours();
  if (h < 6) return `Hurmatli ${name}, erta tongda ham mehnat — buni qadrlaymiz! 🌙`;
  if (h < 12) return `Xayrli tong, ${name}! 🌤️`;
  if (h < 18) return `Xayrli kun, ${name}! ☀️`;
  return `Xayrli kech, ${name}! 🌆`;
}

type Announcement = {
  id: string; title: string; content: string;
  author_name: string; pinned: boolean; created_at: string;
};

interface OlimpiyadaAnnouncement {
  id: string; title: string; start_time: string; end_time: string | null;
}

function OlimpiyadaBanner() {
  const { data, dataUpdatedAt } = useQuery<OlimpiyadaAnnouncement | null>({
    queryKey: ["olimpiada-announce-dashboard"],
    queryFn: async () => {
      const t = localStorage.getItem("talim_auth_token");
      const r = await fetch(`${API_BASE}/olimpiada-announce`, {
        headers: t ? { Authorization: `Bearer ${t}` } : {},
      });
      if (!r.ok) return null;
      const text = await r.text();
      return text === "null" || !text ? null : (JSON.parse(text) as OlimpiyadaAnnouncement);
    },
    staleTime: 30_000,
    refetchInterval: 60_000,
  });

  if (!data) return null;
  void dataUpdatedAt;

  const endTime = data.end_time ? new Date(data.end_time) : null;
  const now = new Date();
  const isEnded = endTime && endTime < now;
  if (isEnded) return null;

  return (
    <Link href="/olimpiada">
      <div
        className="rounded-2xl overflow-hidden cursor-pointer hover:scale-[1.01] transition-transform duration-200"
        style={{
          background: "linear-gradient(135deg, #f59e0b 0%, #f97316 40%, #ef4444 100%)",
          boxShadow: "0 4px 20px rgba(245,158,11,0.4)",
        }}
      >
        <div className="flex items-center gap-3 px-4 py-3">
          <div className="relative">
            <div className="w-10 h-10 bg-white/20 rounded-xl flex items-center justify-center">
              <Trophy className="w-5 h-5 text-white" />
            </div>
            <span className="absolute -top-1 -right-1 w-3 h-3 bg-white rounded-full animate-ping opacity-75" />
            <span className="absolute -top-1 -right-1 w-3 h-3 bg-white rounded-full" />
          </div>
          <div className="flex-1 min-w-0">
            <p className="text-white font-black text-sm uppercase tracking-wide">🏆 OLIMPIADA BOSHLANDI!</p>
            <p className="text-white/90 text-xs font-medium truncate">{data.title}</p>
          </div>
          <div className="text-white/80 shrink-0">
            <ChevronRight className="w-5 h-5" />
          </div>
        </div>
      </div>
    </Link>
  );
}

function AnnouncementsBanner() {
  const { data } = useQuery<Announcement[]>({
    queryKey: ["announcements-dashboard"],
    queryFn: async () => {
      const t = localStorage.getItem("talim_auth_token");
      const r = await fetch(`${API_BASE}/announcements`, {
        headers: t ? { Authorization: `Bearer ${t}` } : {},
      });
      if (!r.ok) return [];
      return r.json() as Promise<Announcement[]>;
    },
    staleTime: 60_000,
  });

  const items = (data ?? []).slice(0, 3);
  if (items.length === 0) return null;

  return (
    <Card className="border-primary/30 bg-primary/5">
      <CardHeader className="pb-2">
        <CardTitle className="text-sm font-medium flex items-center gap-2 text-primary">
          <Megaphone className="w-4 h-4" />
          So'nggi e'lonlar
          <Link href="/announcements" className="ml-auto text-xs text-primary/70 hover:text-primary flex items-center gap-0.5">
            Barchasi <ChevronRight className="w-3 h-3" />
          </Link>
        </CardTitle>
      </CardHeader>
      <CardContent className="space-y-2 pt-0">
        {items.map(a => (
          <div key={a.id} className="flex items-start gap-2 text-sm">
            {a.pinned && <Pin className="w-3.5 h-3.5 text-primary mt-0.5 shrink-0" />}
            <div className="min-w-0">
              <span className="font-medium">{a.title}</span>
              <span className="text-muted-foreground ml-2 text-xs line-clamp-1">{a.content}</span>
            </div>
          </div>
        ))}
      </CardContent>
    </Card>
  );
}

export default function Dashboard() {
  const { user } = useAuth();
  if (!user) return null;

  const isAdminOrDir = ["admin", "director", "zam_direktor", "zavuch"].includes(user.role);
  const isTeacher = ["teacher", "sinf_rahbari", "boshlangich_oqituvchi"].includes(user.role);
  const isStudent = user.role === "student";
  const isClassTeacher = user.role === "sinf_rahbari" || user.role === "boshlangich_oqituvchi";

  const canUseFaceId = ["admin", "director", "zam_direktor", "zavuch", "sinf_rahbari", "boshlangich_oqituvchi"].includes(user.role);
  const faceIdHref = isClassTeacher ? "/faceid/enroll" : "/faceid";
  const faceIdSub = isClassTeacher
    ? "O'z sinfingiz o'quvchilarini ro'yxatdan o'tkazing"
    : "Kirish-chiqish davomati va hisobotlar";

  return (
    <div className="space-y-6">
      <DashboardHero
        greeting={getMorningGreeting(user.full_name ?? "")}
        canUseFaceId={canUseFaceId}
        faceIdHref={faceIdHref}
        faceIdSub={faceIdSub}
      />

      {/* Oylik "o'zimman" tasdiqlash — bosilgach yo'qoladi */}
      <ConfirmCard />

      <OlimpiyadaBanner />
      <AnnouncementsBanner />
      {isAdminOrDir && <AdminDashboard />}
      {isTeacher && <TeacherDashboard />}
      {isStudent && <StudentDashboard />}
    </div>
  );
}

function AdminDashboard() {
  const { data: stats, isLoading, isError, refetch } = useGetDashboardStats({
    query: { queryKey: getGetDashboardStatsQueryKey(), retry: 2 }
  });

  if (isLoading) return <div className="flex justify-center py-12"><Loader2 className="w-8 h-8 animate-spin text-primary" /></div>;
  if (isError || !stats) return (
    <div className="flex flex-col items-center py-12 gap-4 text-muted-foreground">
      <p>Statistikani yuklashda xatolik yuz berdi.</p>
      <button onClick={() => refetch()} className="text-primary underline text-sm">Qayta urinish</button>
    </div>
  );

  const statCards = [
    {
      title: "Jami O'quvchilar", value: stats.total_students,
      icon: GraduationCap, color: "text-blue-400", bg: "bg-blue-400/10",
      trend: "Ro'yxatda", trendUp: null, href: "/classes",
    },
    {
      title: "Jami Sinflar", value: stats.total_classes,
      icon: School, color: "text-indigo-400", bg: "bg-indigo-400/10",
      trend: "Ro'yxatda", trendUp: null, href: "/classes",
    },
    {
      title: "Xodimlar", value: stats.total_staff,
      icon: Users, color: "text-purple-400", bg: "bg-purple-400/10",
      trend: "Ro'yxatga olingan", trendUp: null, href: "/staff",
    },
  ];

  return (
    <div className="space-y-6">
      <div className="grid gap-3 sm:gap-4 grid-cols-3">
        {statCards.map(({ title, value, icon: Icon, color, bg, trend, href }) => {
          const card = (
            <Card className={`h-full relative overflow-hidden hover-lift ${href ? "cursor-pointer" : ""}`}>
              <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-1 pt-4 px-3 sm:px-4">
                <CardTitle className="text-[11px] sm:text-xs font-medium text-muted-foreground leading-tight">{title}</CardTitle>
                <div className={`w-8 h-8 sm:w-9 sm:h-9 rounded-xl ${bg} flex items-center justify-center shrink-0`}>
                  <Icon className={`h-4 w-4 ${color}`} />
                </div>
              </CardHeader>
              <CardContent className="px-3 sm:px-4 pb-4 pt-1">
                <div className={`text-xl sm:text-3xl font-bold ${color} tabular-nums`}>{value}</div>
                <p className="text-[10px] sm:text-[11px] mt-1 font-medium text-muted-foreground truncate">{trend}</p>
              </CardContent>
            </Card>
          );
          return href ? <Link key={title} href={href} className="block">{card}</Link> : <div key={title}>{card}</div>;
        })}
      </div>
    </div>
  );
}
