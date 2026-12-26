import { lazy, Suspense } from "react";
import { SeasonProvider } from "@/lib/season";
import { SahifaXatosi } from "@/components/sahifa-xatosi";
import { WinterScene } from "@/components/winter-scene";
import { Switch, Route, Router as WouterRouter, Redirect, useLocation } from "wouter";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { Toaster } from "@/components/ui/toaster";
import { TooltipProvider } from "@/components/ui/tooltip";
import { AuthProvider } from "@/lib/auth";
import { TelegramLinkDialog, captureTelegramLink } from "@/modules/auth/telegram-link-dialog";
import { ThemeProvider } from "@/lib/theme";
import { YangilashOynasi } from "@/components/yangilash-oynasi";
import { useAuth } from "@/lib/use-auth";
import { AuthGuard } from "@/components/auth-guard";
import { AppLayout, FaceLockGuard } from "@/components/layout";
import { SkeletonPage } from "@/components/skeleton-page";
import { TasdiqOyna } from "@/lib/tasdiq";
import { OyinDarvozasi, type OyinId } from "@/modules/games/oyin-qulfi";

captureTelegramLink();

const Login = lazy(() => import("@/modules/auth/login-page"));
const Dashboard = lazy(() => import("@/modules/dashboard/dashboard-page"));
const StudentsList = lazy(() => import("@/modules/students/students-page"));
const NewStudent = lazy(() => import("@/modules/students/student-new-page"));
const BulkNewStudents = lazy(() => import("@/modules/students/students-bulk-page"));
const ClassesList = lazy(() => import("@/modules/students/classes-page"));
const StaffList = lazy(() => import("@/modules/staff/staff-page"));
const NewStaff = lazy(() => import("@/modules/staff/staff-new-page"));
const BulkNewStaff = lazy(() => import("@/modules/staff/staff-bulk-page"));
const StaffSubjectsPage = lazy(() => import("@/modules/staff/staff-subjects-page"));
const BoardGameList = lazy(() => import("@/modules/games/board-list-page"));
const BoardGameNew = lazy(() => import("@/modules/games/board-new-page"));
const BoardGamePlay = lazy(() => import("@/modules/games/board-play-page"));
const WheelList = lazy(() => import("@/modules/games/wheel-list-page"));
const WheelSpin = lazy(() => import("@/modules/games/wheel-play-page"));
const MaktabOlami = lazy(() => import("@/modules/games/town-page"));
const MergeGame = lazy(() => import("@/modules/games/merge-page"));
const BrainPlay = lazy(() => import("@/modules/brain/brain-play-page"));
const Intellektual = lazy(() => import("@/modules/games/brain-games-page"));
const SayohatIndex = lazy(() => import("@/modules/journey/journey-map-page"));
const SayohatPlay = lazy(() => import("@/modules/journey/journey-play-page"));
const SayohatAdmin = lazy(() => import("@/modules/journey/journey-admin-page"));
const SayohatAdminQuestions = lazy(() => import("@/modules/journey/journey-questions-page"));
const SababliSahifa = lazy(() => import("@/modules/ariza/sababli-page"));
const TolovSahifa = lazy(() => import("@/modules/tolov/tolov-page"));
const Videolar = lazy(() => import("@/modules/videolar/videolar-page"));
const AvtoXabarSahifa = lazy(() => import("@/modules/avto/avto-xabar-page"));
const VideolarBoshqaruv = lazy(() => import("@/modules/videolar/boshqaruv-page"));
const ReklamaBoshqaruv = lazy(() => import("@/modules/reklama/boshqaruv-page"));
const TolovBoshqaruv = lazy(() => import("@/modules/tolov/boshqaruv-page"));
const BaholashPage = lazy(() => import("@/modules/grades/grades-page"));
const DarsJadvaliPage = lazy(() => import("@/modules/timetable/timetable-page"));
const AnalyticsPage = lazy(() => import("@/modules/activity/activity-page"));
const RozilikPage = lazy(() => import("@/modules/faceid/consent-form-page"));
const KitobOqish = lazy(() => import("@/modules/library/oqish/oqish-page"));
const Kutubxona = lazy(() => import("@/modules/library/library-page"));

const AdminResetPage = lazy(() => import("@/modules/admin/reset-page"));
const RolPage = lazy(() => import("@/modules/admin/rol-page"));
const TumanRahbariPage = lazy(() => import("@/modules/admin/tuman-rahbari-page"));
const TumanUmumiy = lazy(() => import("@/modules/tuman/tuman-dashboard"));
const OquvMarkazPage = lazy(() => import("@/modules/markaz/oquv-markaz-page"));
const MarkazPanel = lazy(() => import("@/modules/markaz/markaz-panel"));
const MaktabJoyiPage = lazy(() => import("@/modules/joylashuv/maktab-joyi-page"));
const KameralarPage = lazy(() => import("@/modules/faceid/watch/kameralar-page"));
const KuzatuvPage = lazy(() => import("@/modules/faceid/watch/kuzatuv-page"));
const TumanMaktab = lazy(() => import("@/modules/tuman/maktab-page"));
const MaktablarPage = lazy(() => import("@/modules/admin/schools-page"));
const ReytingPage = lazy(() => import("@/modules/rating/rating-page"));
const QollanmalarPage = lazy(() => import("@/modules/courses/guide-videos-page"));
const OlimpiyadaPage = lazy(() => import("@/modules/olympiad/olympiad-page"));
const KursPage = lazy(() => import("@/modules/courses/course-page"));
const ModulPage = lazy(() => import("@/modules/courses/modul-page"));
const KursHisobotPage = lazy(() => import("@/modules/courses/course-report-page"));
const SertifikatTekshir = lazy(() => import("@/modules/courses/tekshir-page"));
const OrinbosarSahifa = lazy(() => import("@/modules/orinbosar/orinbosar-page"));
const ChorakSahifa = lazy(() => import("@/modules/chorak/chorak-page"));
const UyVazifaSahifa = lazy(() => import("@/modules/uy-vazifa/uy-vazifa-page"));
const OtaOnaSahifa = lazy(() => import("@/modules/ota-ona/ota-ona-page"));
const AnnouncementsPage = lazy(() => import("@/modules/announcements/announcements-page"));
const ChatPage = lazy(() => import("@/modules/announcements/support-chat-page"));
const OquvYiliSahifa = lazy(() => import("@/modules/oquv-yili/oquv-yili-page"));
const EtiborSahifa = lazy(() => import("@/modules/etibor/etibor"));
const ArxivSahifa = lazy(() => import("@/modules/arxiv/arxiv-page"));
const VaraqaSahifa = lazy(() => import("@/modules/varaqa/varaqa-page"));
const TangaPage = lazy(() => import("@/modules/games/coins-page"));
const MonitoringIndex = lazy(() => import("@/modules/monitoring/student-home-page"));
const MonitoringAdmin = lazy(() => import("@/modules/monitoring/manage-page"));
const MonitoringTake = lazy(() => import("@/modules/monitoring/take-page"));
const MonitoringAnalytics = lazy(() => import("@/modules/monitoring/analytics-page"));
const FaceIdPage = lazy(() => import("@/modules/faceid/overview-page"));
const FaceEnrollPage = lazy(() => import("@/modules/faceid/enroll-page"));
const FaceKioskPage = lazy(() => import("@/modules/faceid/kiosk-page"));
const FaceTodayPage = lazy(() => import("@/modules/faceid/today-page"));
const FaceHisobotPage = lazy(() => import("@/modules/faceid/report-page"));
const FaceOquvchiPage = lazy(() => import("@/modules/faceid/student-history-page"));
const FaceSorovPage = lazy(() => import("@/modules/faceid/requests-page"));
const LoginIdsPage = lazy(() => import("@/modules/auth/login-ids-page"));
const NotFound = lazy(() => import("@/pages/not-found"));

const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      staleTime: 5 * 60 * 1000,
      gcTime: 10 * 60 * 1000,
      refetchOnWindowFocus: false,
      retry: 1,
    },
  },
});

/** Tuman rahbariga ochiq sahifalar. Qolgan hammasidan bosh sahifaga qaytariladi */
const TUMAN_SAHIFA = /^\/(dashboard|kuzatuv(\/\d+)?|tuman(\/maktab\/\d+)?)\/?$/;

function ProtectedRoute({ component: Component, roles, faceLock, oyin }: { component: React.ComponentType; roles?: string[]; faceLock?: boolean; oyin?: OyinId }) {
  const { user } = useAuth();
  const [yol] = useLocation();
  if (user?.role === "tuman_rahbari" && !TUMAN_SAHIFA.test(yol)) return <Redirect replace to="/dashboard" />;
  const inner = (
    <SahifaXatosi>
      <Suspense fallback={<SkeletonPage />}>
        {oyin ? <OyinDarvozasi id={oyin}><Component /></OyinDarvozasi> : <Component />}
      </Suspense>
    </SahifaXatosi>
  );
  return (
    <AuthGuard roles={roles}>
      <AppLayout>
        {faceLock ? <FaceLockGuard>{inner}</FaceLockGuard> : inner}
      </AppLayout>
    </AuthGuard>
  );
}

// To'liq ekran sahifa (menyusiz) — Face ID kiosk uchun
function KioskRoute({ component: Component, roles, faceLock }: { component: React.ComponentType; roles?: string[]; faceLock?: boolean }) {
  const inner = (
    <SahifaXatosi>
      <Suspense fallback={<div className="fixed inset-0 bg-[#05070F]" />}>
        <Component />
      </Suspense>
    </SahifaXatosi>
  );
  return (
    <AuthGuard roles={roles}>
      {faceLock ? <FaceLockGuard>{inner}</FaceLockGuard> : inner}
    </AuthGuard>
  );
}

function LoadingSpinner() {
  return (
    <div className="flex min-h-screen items-center justify-center bg-background">
      <div className="w-8 h-8 border-2 border-primary border-t-transparent rounded-full animate-spin" />
    </div>
  );
}

/** Menyusiz sahifa: kirish, ota-ona, sertifikat tekshiruvi */
function Ochiq({ sahifa: Sahifa }: { sahifa: React.ComponentType }) {
  return <SahifaXatosi><Suspense fallback={<LoadingSpinner />}><Sahifa /></Suspense></SahifaXatosi>;
}

function Router() {
  const { user, isLoading } = useAuth();

  if (isLoading) return <LoadingSpinner />;

  return (
    <Switch>
      <Route path="/login">
        {user ? <Redirect replace to="/dashboard" /> : (
          <Ochiq sahifa={Login} />
        )}
      </Route>
      {/* Sertifikatdagi QR kod shu sahifani ochadi, kirish shart emas */}
      <Route path="/markaz"><Ochiq sahifa={MarkazPanel} /></Route>
      <Route path="/ota-ona"><Ochiq sahifa={OtaOnaSahifa} /></Route>
      <Route path="/tekshir/:kod"><Ochiq sahifa={SertifikatTekshir} /></Route>
      {/* Ro'yxatdan o'tish oynasi kirish sahifasining ichida */}
      <Route path="/register">
        <Redirect replace to={user ? "/dashboard" : "/login?register=1"} />
      </Route>
      <Route path="/">
        {user
          ? (user.role === "mudir" ? <Redirect replace to="/olimpiada" /> : <Redirect replace to="/dashboard" />)
          : <Redirect replace to="/login" />}
      </Route>

      <Route path="/dashboard">
        {user?.role === "mudir" ? <Redirect replace to="/olimpiada" /> : <ProtectedRoute component={Dashboard} />}
      </Route>

      <Route path="/students"><ProtectedRoute component={StudentsList} roles={["admin","director","mudir","zam_direktor","zavuch","sinf_rahbari","boshlangich_oqituvchi"]} /></Route>
      <Route path="/oquv-yili"><ProtectedRoute component={OquvYiliSahifa} roles={["admin", "mudir", "director", "zam_direktor", "zavuch"]} /></Route>
      <Route path="/arxiv"><ProtectedRoute component={ArxivSahifa} roles={["admin", "mudir", "director", "zam_direktor", "zavuch"]} /></Route>
      <Route path="/varaqa"><ProtectedRoute component={VaraqaSahifa} /></Route>
      <Route path="/students/id-card"><Redirect replace to="/varaqa" /></Route>
      <Route path="/students/new"><ProtectedRoute component={NewStudent} roles={["admin","director","zam_direktor","zavuch"]} /></Route>
      <Route path="/students/bulk-new"><ProtectedRoute component={BulkNewStudents} roles={["admin","director","zam_direktor","zavuch"]} /></Route>

      <Route path="/classes"><ProtectedRoute component={ClassesList} roles={["admin","director","mudir","zam_direktor","zavuch"]} /></Route>

      <Route path="/staff"><ProtectedRoute component={StaffList} roles={["admin","director","zam_direktor","zavuch"]} /></Route>
      <Route path="/staff/new"><ProtectedRoute component={NewStaff} roles={["admin","director","zam_direktor","zavuch"]} /></Route>
      <Route path="/staff/bulk-new"><ProtectedRoute component={BulkNewStaff} roles={["admin","director","zam_direktor","zavuch"]} /></Route>
      <Route path="/staff/:id/subjects"><ProtectedRoute component={StaffSubjectsPage} roles={["admin","director","zam_direktor","zavuch"]} /></Route>

      <Route path="/orinbosar"><ProtectedRoute component={OrinbosarSahifa} roles={["admin","director","zam_direktor","zavuch"]} /></Route>
      <Route path="/avto-xabarlar"><ProtectedRoute component={AvtoXabarSahifa} roles={["admin","director","zam_direktor","zavuch"]} /></Route>
      <Route path="/etibor"><ProtectedRoute component={EtiborSahifa} roles={["admin","director","zam_direktor","zavuch","sinf_rahbari","boshlangich_oqituvchi"]} /></Route>
      <Route path="/chorak"><ProtectedRoute component={ChorakSahifa} roles={["admin","director","zam_direktor","zavuch","sinf_rahbari","boshlangich_oqituvchi"]} /></Route>
      <Route path="/uy-vazifa"><ProtectedRoute component={UyVazifaSahifa} roles={["student","admin","director","zam_direktor","zavuch","teacher","sinf_rahbari","boshlangich_oqituvchi"]} /></Route>
      <Route path="/baholash"><ProtectedRoute component={BaholashPage} /></Route>
      <Route path="/dars-jadvali"><ProtectedRoute component={DarsJadvaliPage} /></Route>
      <Route path="/rozilik"><ProtectedRoute component={RozilikPage} /></Route>
      <Route path="/analytics"><ProtectedRoute component={AnalyticsPage} roles={["admin","director","zam_direktor","zavuch"]} /></Route>
      <Route path="/kutubxona/oqish/:id"><ProtectedRoute component={KitobOqish} /></Route>
      <Route path="/kutubxona"><ProtectedRoute component={Kutubxona} /></Route>
      <Route path="/olimpiada"><ProtectedRoute component={OlimpiyadaPage} /></Route>
      <Route path="/kurs"><ProtectedRoute component={KursPage} /></Route>
      <Route path="/kurs/modul/:id"><ProtectedRoute component={ModulPage} /></Route>
      <Route path="/kurs/hisobot"><ProtectedRoute component={KursHisobotPage} roles={["admin","director","zam_direktor","zavuch","sinf_rahbari","boshlangich_oqituvchi"]} /></Route>

      {/* Mahfiy kodlar bekor qilindi — Kirish IDlari sahifasiga yo'naltiramiz */}
      <Route path="/admin/codes"><Redirect replace to="/admin/login-ids" /></Route>
      <Route path="/admin/reset"><ProtectedRoute component={AdminResetPage} roles={["admin"]} /></Route>
      <Route path="/kuzatuv/:id"><ProtectedRoute component={KameralarPage} roles={["admin","tuman_rahbari","director"]} /></Route>
      <Route path="/kuzatuv"><ProtectedRoute component={KuzatuvPage} roles={["tuman_rahbari"]} /></Route>
      <Route path="/admin/kuzatuv"><Redirect replace to="/admin/maktablar" /></Route>
      <Route path="/admin/maktablar"><ProtectedRoute component={MaktablarPage} roles={["admin"]} /></Route>
      <Route path="/admin/rol"><ProtectedRoute component={RolPage} roles={["admin"]} /></Route>
      <Route path="/admin/tuman-rahbari"><ProtectedRoute component={TumanRahbariPage} roles={["admin"]} /></Route>
      <Route path="/tuman/maktab/:id"><ProtectedRoute component={TumanMaktab} roles={["admin","tuman_rahbari"]} /></Route>
      <Route path="/tuman"><ProtectedRoute component={TumanUmumiy} roles={["admin","tuman_rahbari"]} /></Route>
      <Route path="/reyting"><ProtectedRoute component={ReytingPage} /></Route>
      <Route path="/tanga"><ProtectedRoute component={TangaPage} /></Route>

      <Route path="/monitoring/analytics"><ProtectedRoute component={MonitoringAnalytics} roles={["admin","director","zam_direktor","zavuch"]} /></Route>
      <Route path="/monitoring/admin"><ProtectedRoute component={MonitoringAdmin} roles={["admin","director","zam_direktor","zavuch","teacher","sinf_rahbari","boshlangich_oqituvchi"]} /></Route>
      <Route path="/monitoring/:id"><ProtectedRoute component={MonitoringTake} /></Route>
      <Route path="/monitoring"><ProtectedRoute component={MonitoringIndex} /></Route>

      <Route path="/qollanmalar"><ProtectedRoute component={QollanmalarPage} /></Route>
      <Route path="/announcements"><ProtectedRoute component={AnnouncementsPage} /></Route>
      <Route path="/maktab-joyi"><ProtectedRoute component={MaktabJoyiPage} roles={["admin","director","zam_direktor","zavuch"]} /></Route>
      <Route path="/faceid/kiosk"><KioskRoute component={FaceKioskPage} roles={["admin","director","zam_direktor","zavuch"]} faceLock /></Route>
      <Route path="/faceid/enroll"><ProtectedRoute component={FaceEnrollPage} roles={["admin","director","zam_direktor","zavuch","sinf_rahbari","boshlangich_oqituvchi"]} faceLock /></Route>
      <Route path="/faceid/today"><ProtectedRoute component={FaceTodayPage} roles={["admin","director","zam_direktor","zavuch","sinf_rahbari","boshlangich_oqituvchi"]} faceLock /></Route>
      <Route path="/faceid/hisobot"><ProtectedRoute component={FaceHisobotPage} roles={["admin","director","zam_direktor","zavuch","sinf_rahbari","boshlangich_oqituvchi"]} faceLock /></Route>
      <Route path="/faceid/oquvchi"><ProtectedRoute component={FaceOquvchiPage} roles={["admin","director","zam_direktor","zavuch","sinf_rahbari","boshlangich_oqituvchi"]} faceLock /></Route>
      <Route path="/faceid/sorov"><ProtectedRoute component={FaceSorovPage} roles={["admin","director","zam_direktor","zavuch","sinf_rahbari","boshlangich_oqituvchi"]} faceLock /></Route>
      <Route path="/faceid"><ProtectedRoute component={FaceIdPage} roles={["admin","director","zam_direktor","zavuch"]} faceLock /></Route>
      <Route path="/admin/login-ids"><ProtectedRoute component={LoginIdsPage} roles={["admin","director","zam_direktor","zavuch","teacher","sinf_rahbari","boshlangich_oqituvchi"]} /></Route>
      <Route path="/chat"><ProtectedRoute component={ChatPage} /></Route>

      <Route path="/games/board/new"><ProtectedRoute oyin="jamoa" component={BoardGameNew} roles={["admin","director","zam_direktor","zavuch","teacher","sinf_rahbari","boshlangich_oqituvchi"]} /></Route>
      <Route path="/games/board/:id"><ProtectedRoute oyin="jamoa" component={BoardGamePlay} roles={["admin","director","zam_direktor","zavuch","teacher","sinf_rahbari","boshlangich_oqituvchi"]} /></Route>
      <Route path="/games/board"><ProtectedRoute oyin="jamoa" component={BoardGameList} roles={["admin","director","zam_direktor","zavuch","teacher","sinf_rahbari","boshlangich_oqituvchi"]} /></Route>
      <Route path="/games/wheel/:id"><ProtectedRoute oyin="charx" component={WheelSpin} roles={["admin","director","zam_direktor","zavuch","teacher","sinf_rahbari","boshlangich_oqituvchi"]} /></Route>
      <Route path="/games/wheel"><ProtectedRoute oyin="charx" component={WheelList} roles={["admin","director","zam_direktor","zavuch","teacher","sinf_rahbari","boshlangich_oqituvchi"]} /></Route>
      <Route path="/sayohat/admin/savollar"><ProtectedRoute component={SayohatAdminQuestions} roles={["admin"]} /></Route>
      <Route path="/sayohat/admin"><ProtectedRoute component={SayohatAdmin} roles={["admin","director","zam_direktor","zavuch"]} /></Route>
      <Route path="/sayohat/:region"><ProtectedRoute component={SayohatPlay} /></Route>
      <Route path="/sayohat"><ProtectedRoute component={SayohatIndex} /></Route>
      <Route path="/pro"><Redirect replace to="/dashboard" /></Route>
      <Route path="/oquv-markaz"><ProtectedRoute component={OquvMarkazPage} roles={["student","admin","director","zam_direktor","zavuch","sinf_rahbari","boshlangich_oqituvchi"]} /></Route>
      <Route path="/sababli"><ProtectedRoute component={SababliSahifa} roles={["student","admin","director","zam_direktor","zavuch","sinf_rahbari","boshlangich_oqituvchi"]} /></Route>
      <Route path="/tolov"><ProtectedRoute component={TolovSahifa} roles={["student","admin","director","zam_direktor","zavuch","sinf_rahbari","boshlangich_oqituvchi"]} /></Route>
      <Route path="/videolar"><ProtectedRoute component={Videolar} roles={["student"]} /></Route>
      <Route path="/admin/videolar"><ProtectedRoute component={VideolarBoshqaruv} roles={["admin"]} /></Route>
      <Route path="/admin/reklama"><ProtectedRoute component={ReklamaBoshqaruv} roles={["admin"]} /></Route>
      <Route path="/admin/tolov"><ProtectedRoute component={TolovBoshqaruv} roles={["admin"]} /></Route>
      <Route path="/intellektual/:game"><ProtectedRoute component={BrainPlay} /></Route>
      <Route path="/intellektual"><ProtectedRoute component={Intellektual} /></Route>
      <Route path="/oyin/merge"><ProtectedRoute oyin="hunar" component={MergeGame} /></Route>
      <Route path="/oyin"><ProtectedRoute oyin="olam" component={MaktabOlami} /></Route>
      <Route path="/games"><Redirect replace to="/intellektual" /></Route>

      <Route><Ochiq sahifa={NotFound} /></Route>
    </Switch>
  );
}

function App() {
  return (
    <QueryClientProvider client={queryClient}>
      <ThemeProvider>
        <SeasonProvider>
        <AuthProvider>
          <TooltipProvider>
            <WouterRouter base={import.meta.env.BASE_URL.replace(/\/$/, "")}>
              <Router />
              <WinterScene />
              <YangilashOynasi />
            </WouterRouter>
            <TelegramLinkDialog />
            <Toaster />
            <TasdiqOyna />
          </TooltipProvider>
        </AuthProvider>
        </SeasonProvider>
      </ThemeProvider>
    </QueryClientProvider>
  );
}

export default App;
