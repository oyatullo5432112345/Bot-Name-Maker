import { useAuth } from "@/lib/use-auth";
import { useQuery } from "@tanstack/react-query";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Megaphone, Pin, ChevronRight, Trophy } from "lucide-react";
import { Link } from "wouter";
import { EtiborKartasi } from "@/modules/etibor/etibor";
import { ArizalarKartasi } from "@/modules/ariza/arizalar";
import { OtaOnaKartasi } from "@/modules/ota-ona/botga-ulash";
import { BirthdayBanner } from "@/modules/announcements/birthday-banner";
import { SertifikatBanner } from "@/modules/courses/sertifikat-banner";
import { DashboardHero } from "@/components/dashboard-hero";
import { Sovgalarim } from "@/components/sovgalarim";
import { useSeason } from "@/lib/season";
import { AdminDashboard } from "./admin-dashboard";
import { SuratTugma } from "./surat-tugma";
import { BolimTugmalar } from "./bolim-tugmalar";
import { CoinCard } from "./coin-card";
import { TangaChorlov } from "./tanga-chorlov";
import { API_BASE } from "./dashboard-shared";
import { Iqtiboslar } from "./iqtiboslar";
import { GiftSpot } from "./gift-spot";
import { StudentDashboard } from "./student-dashboard";
import { TeacherDashboard } from "./teacher-dashboard";
import { MaktabKameralari } from "@/modules/faceid/watch/maktab-kameralari";
import { bolimRasmi } from "@/components/bolim-sarlavha";
import { Yolak } from "./yolak";
import TumanDashboard from "@/modules/tuman/tuman-dashboard";

function getMorningGreeting(name: string): string {
  const h = new Date().getHours();
  if (h < 6) return `Erta tongingiz xayrli, ${name}!\u00a0🌙`;
  if (h < 12) return `Xayrli tong, ${name}!\u00a0🌤️`;
  if (h < 18) return `Xayrli kun, ${name}!\u00a0☀️`;
  return `Xayrli kech, ${name}!\u00a0🌆`;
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
  const { winter } = useSeason();
  if (!user) return null;
  if (user.role === "tuman_rahbari") return (
    <div className="space-y-4">
      <DashboardHero greeting={getMorningGreeting(user.full_name.split(/\s+/).slice(0, 2).join(" "))} badge="Toshloq tumani" />
      <Iqtiboslar />
      <TumanDashboard />
    </div>
  );

  const isAdminOrDir = ["admin", "director", "zam_direktor", "zavuch"].includes(user.role);
  const isTeacher = ["teacher", "sinf_rahbari", "boshlangich_oqituvchi"].includes(user.role);
  const isStudent = user.role === "student";
  const isClassTeacher = user.role === "sinf_rahbari" || user.role === "boshlangich_oqituvchi";

  const canUseFaceId = ["admin", "director", "zam_direktor", "zavuch", "sinf_rahbari", "boshlangich_oqituvchi"].includes(user.role);

  return (
    <div className="space-y-4">
      {isStudent && <GiftSpot place="top" />}
      <DashboardHero
        greeting={getMorningGreeting((user.full_name ?? "").split(/\s+/).slice(0, 2).join(" "))}
        badge={user.class_name && `${user.class_name} sinf`}
        burchak={user.role === "admin" && <SuratTugma />}
      />

      <Iqtiboslar />

      <div className="flex flex-wrap gap-2.5">
        {(isStudent || isTeacher || isAdminOrDir) && (
          <Yolak href="/baholash" rang="kok" nom="Kundalik.com" izoh={isStudent ? "Baholarim va qoldirgan darslarim" : "Baholar, BSB va CHSB, qoldirilgan darslar"} yangi={!localStorage.getItem("talim_kundalik_ochildi")}
            rasm={<img src={bolimRasmi("emaktab")} alt="" className="h-full w-full object-contain" />} />
        )}
        {isStudent && <TangaChorlov />}
        {isStudent && <CoinCard />}
        {winter && <Sovgalarim className={`grow basis-full ${isStudent ? "md:basis-[42%]" : "lg:basis-[42%]"}`} />}
        {canUseFaceId && (
          <Yolak href={isClassTeacher ? "/faceid/enroll" : "/faceid"} rang="kok" nom="Face ID" izoh={isClassTeacher ? "O'quvchilar yuzini olish" : "Davomat va hisobotlar"}
            rasm={<img src={bolimRasmi("faceid")} alt="" className="h-full w-full object-contain" />} />
        )}
        <SertifikatBanner />
        {isStudent && <GiftSpot place="below" />}
      </div>

      <BolimTugmalar role={user.role} />
      {user.role === "director" && <MaktabKameralari />}
      {canUseFaceId && <ArizalarKartasi />}
      {canUseFaceId && <OtaOnaKartasi />}
      {canUseFaceId && <EtiborKartasi />}

      <BirthdayBanner />
      <OlimpiyadaBanner />
      <AnnouncementsBanner />
      {isAdminOrDir && <AdminDashboard />}
      {isTeacher && <TeacherDashboard />}
      {isStudent && <StudentDashboard />}
    </div>
  );
}
