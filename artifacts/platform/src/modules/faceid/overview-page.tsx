// Face ID — boshqaruv sahifasi. Bugungi holat, skanerlash tugmasi va asosiy amallar.
// Ma'lumot: /faceid/overview (bugungi keldi / kechikdi / ketdi / kelmagan, so'nggi harakatlar).

import { useMemo, useState } from "react";
import { Link } from "wouter";
import { useQuery } from "@tanstack/react-query";
import { VideoQator } from "@/components/qurilma-videosi";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { CalendarOff, ChevronRight, GraduationCap, ListChecks, Loader2, MapPin, ScanFace, Send } from "lucide-react";
import { toast } from "@/hooks/use-toast";
import { useAuth } from "@/lib/use-auth";
import { bolimRasmi } from "@/components/bolim-sarlavha";
import { api } from "@/lib/face";
import { uzDayText } from "@/lib/uz-date";
import { useMaktabJoyi } from "@/modules/joylashuv/maktab-joyi";
import { tokendagiMaktab } from "@/lib/view-school";
import { SettingsPanel, type Settings } from "./settings-panel";
import { tasdiqla } from "@/lib/tasdiq";

interface Overview {
  date: string; time: string; holiday: boolean; settings: Settings;
  students: number; enrolled: number; arrived: number; late: number; left: number; early: number;
  classes: { class_name: string; total: number; enrolled: number; arrived: number; late: number; left: number; early: number }[];
  staff: { total: number; enrolled: number; arrived: number; late: number; left: number } | null;
  recent: { student_name: string; class_name: string; kind: "in" | "out"; status: string; time: string }[];
}

type Davr = Overview["recent"][number];

/** So'nggi o'tganlar yorlig'i */
function belgi(r: Davr): { nom: string; uslub: string } {
  const yashil = "bg-emerald-500/15 text-emerald-800 dark:text-emerald-300", sariq = "bg-amber-500/15 text-amber-800 dark:text-amber-300";
  if (r.kind === "in") return r.status === "late" ? { nom: "Kechikdi", uslub: sariq } : { nom: "Keldi", uslub: yashil };
  if (r.status === "excused") return { nom: "Ruxsat bilan", uslub: "bg-violet-500/15 text-violet-800 dark:text-violet-300" };
  if (r.status === "early") return { nom: "Erta ketdi", uslub: sariq };
  return { nom: "Ketdi", uslub: "bg-sky-500/15 text-sky-800 dark:text-sky-300" };
}

/** Davomat halqasi: ro'yxatga olinganlardan nechtasi kelgan */
function Halqa({ foiz, matn }: { foiz: number; matn: string }) {
  const r = 52, uzunlik = 2 * Math.PI * r;
  return (
    <div className="relative h-32 w-32 shrink-0">
      <svg viewBox="0 0 128 128" className="h-full w-full -rotate-90" aria-hidden>
        <circle cx="64" cy="64" r={r} fill="none" stroke="rgba(255,255,255,.2)" strokeWidth="12" />
        {foiz > 0 && <circle cx="64" cy="64" r={r} fill="none" stroke="#5eead4" strokeWidth="12" strokeLinecap="round" strokeDasharray={`${(uzunlik * foiz) / 100} ${uzunlik}`} className="transition-[stroke-dasharray] duration-700 motion-reduce:transition-none" />}
      </svg>
      <span className="absolute inset-0 grid place-items-center text-3xl font-extrabold tabular-nums tracking-tight">{matn}</span>
    </div>
  );
}

const AMALLAR = [
  { nom: "Yuz qo'shish", izoh: "O'quvchi va xodim", rasm: "oquvchi", yol: "/faceid/enroll" },
  { nom: "Qo'lda belgilash", izoh: "Tanilmaganlar", rasm: "monitoring", yol: "/faceid/today" },
  { nom: "Hisobot", izoh: "Excel va Word", rasm: "faollik", yol: "/faceid/hisobot" },
] as const;

export default function FaceIdPage() {
  const { user } = useAuth();

  const ov = useQuery<Overview>({
    queryKey: ["faceid-overview"],
    queryFn: () => api<Overview>("/faceid/overview"),
    refetchInterval: 30_000,
  });

  const maktab = tokendagiMaktab();
  const joy = useMaktabJoyi(maktab).data;
  const joyHolati = joy && (joy.lat === null ? "Belgilanmagan" : joy.planshetlar.some((p) => p.holat === "uzoq") ? "Planshet boshqa joyda" : "Belgilangan");

  const [sending, setSending] = useState(false);
  const [summing, setSumming] = useState(false);
  const notifyAbsent = async () => {
    if (!(await tasdiqla({ savol: "Kelmaganlar ro'yxati yuborilsinmi?", matn: "Sinf rahbarlari va direktor xabar oladi.", tugma: "Yuborish", xavfsiz: true }))) return;
    setSending(true);
    try {
      const r = await api<{ classes: number; sent: number }>("/faceid/notify-absent", { method: "POST" });
      toast({ title: "Yuborildi", description: `${r.classes} ta sinf, ${r.sent} ta xabar` });
    } catch (e) {
      toast({ variant: "destructive", title: "Xatolik", description: (e as Error).message });
    } finally { setSending(false); }
  };

  const sendSummary = async () => {
    if (!(await tasdiqla({ savol: "Bugungi xulosa yuborilsinmi?", matn: "Har bir sinf guruhiga xabar boradi.", tugma: "Yuborish", xavfsiz: true }))) return;
    setSumming(true);
    try {
      const r = await api<{ classes: number; sent: number }>("/faceid/group-summary", { method: "POST" });
      toast({ title: "Yuborildi", description: `${r.sent} ta guruhga xulosa` });
    } catch (e) {
      toast({ variant: "destructive", title: "Xatolik", description: (e as Error).message });
    } finally { setSumming(false); }
  };

  const d = ov.data;
  const kelmagan = d ? Math.max(0, d.enrolled - d.arrived) : 0;
  const pct = (n: number) => (d && d.enrolled ? Math.min(100, Math.round((n / d.enrolled) * 100)) : 0);
  const classes = useMemo(
    () => (d ? [...d.classes].sort((a, b) => a.class_name.localeCompare(b.class_name, undefined, { numeric: true })) : []),
    [d],
  );
  const hours = d ? `${d.settings.open_from ?? "06:00"} – ${d.settings.close_after ?? "14:30"}` : "…";
  // Ta'tilda "kelmagan" degan hukm yo'q, faqat kelganlari bor sinflar ko'rinadi
  const shownClasses = d?.holiday ? classes.filter((c) => c.arrived > 0) : classes;

  return (
  <Tabs defaultValue="today" className="space-y-4">
      <TabsList className="grid h-12 w-full grid-cols-2 rounded-xl">
        <TabsTrigger value="today" className="h-10 rounded-lg text-base">Bugun</TabsTrigger>
        <TabsTrigger value="settings" className="h-10 rounded-lg text-base">Sozlamalar</TabsTrigger>
      </TabsList>

      <TabsContent value="today" className="mt-0 space-y-4">
        <section className="relative overflow-hidden rounded-3xl bg-[linear-gradient(140deg,#0b2a6b,#1549b8_60%,#1f7fd6)] p-5 text-white shadow-lg shadow-blue-950/20">
          <div className="flex items-start justify-between gap-3">
            <div>
              <h1 className="text-2xl font-extrabold leading-tight tracking-tight">Face ID davomat</h1>
              <p className="mt-0.5 text-white/85">{uzDayText(d?.date)}</p>
            </div>
            {(ov.isError || d?.holiday) && (
              <span className={`shrink-0 rounded-full px-3 py-1.5 text-sm font-semibold ${ov.isError ? "bg-rose-600" : "bg-amber-300 text-amber-950"}`}>{ov.isError ? "Aloqa yo'q" : "Ta'til"}</span>
            )}
          </div>
          <div className="mt-4 flex items-center gap-5">
            <Halqa foiz={pct(d?.arrived ?? 0)} matn={d ? `${pct(d.arrived)}%` : "…"} />
            <dl className="min-w-0 space-y-3">
              <div><dt className="text-sm text-white/85">Bugun keldi</dt><dd className="text-xl font-bold tabular-nums">{d ? `${d.arrived} / ${d.enrolled}` : "…"}</dd></div>
              <div><dt className="text-sm text-white/85">Ish vaqti</dt><dd className="text-xl font-bold tabular-nums">{hours}</dd></div>
            </dl>
          </div>
          <Link href="/faceid/kiosk" className="mt-5 flex min-h-14 items-center justify-center gap-3 rounded-2xl bg-white px-4 text-lg font-bold text-blue-900 transition-colors hover:bg-blue-50">
            <ScanFace className="h-7 w-7" /> Skanerlashni boshlash
          </Link>
        </section>

        {ov.isLoading && <div className="flex justify-center py-6"><Loader2 className="h-6 w-6 animate-spin text-primary" /></div>}
        {ov.isError && (
          <div role="alert" className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-destructive/40 p-4">
            <p>{(ov.error as Error).message}</p>
            <Button variant="outline" onClick={() => void ov.refetch()}>Qayta urinish</Button>
          </div>
        )}

        {d && (
          <Link href="/faceid/hisobot" aria-label="Kunlik hisobotni ochish" className="grid grid-cols-4 divide-x rounded-2xl border bg-card py-3 text-center shadow-sm transition-colors hover:bg-muted/50">
            {([["Keldi", d.arrived, "text-emerald-700 dark:text-emerald-300"], ["Kechikdi", d.late, "text-amber-700 dark:text-amber-300"],
              ["Ketdi", d.left, "text-sky-700 dark:text-sky-300"], ["Kelmagan", d.holiday ? "—" : kelmagan, "text-rose-700 dark:text-rose-300"]] as const).map(([nom, son, rang]) => (
              <span key={nom} className="min-w-0"><b className={`block text-2xl font-extrabold tabular-nums ${rang}`}>{son}</b><span className="text-[13px] text-muted-foreground">{nom}</span></span>
            ))}
          </Link>
        )}
        {d?.holiday && <p className="flex items-center gap-3 rounded-2xl bg-amber-500/15 p-4 text-amber-900 dark:text-amber-200"><CalendarOff className="h-5 w-5 shrink-0" />Bugun ta'til: kelmaganlar hisoblanmaydi</p>}

        <nav aria-label="Face ID amallari" className="grid grid-cols-3 gap-2 sm:gap-3">
          {AMALLAR.map((a) => (
            <Link key={a.yol} href={a.yol} className="flex min-w-0 flex-col items-center rounded-2xl border bg-card px-1.5 py-3 text-center shadow-sm transition-colors hover:border-primary">
              <img src={bolimRasmi(a.rasm)} alt="" width={64} height={64} className="h-16 w-16 object-contain" />
              <span className="mt-2 text-sm font-bold leading-tight">{a.nom}</span>
              <span className="mt-0.5 text-xs leading-tight text-muted-foreground">{a.izoh}</span>
            </Link>
          ))}
        </nav>
      </TabsContent>

      {d && (
        <TabsContent value="today" className="mt-0 grid-cols-2 items-start gap-4 max-lg:space-y-4 lg:data-[state=active]:grid">
          <section className="rounded-2xl border bg-card p-4 shadow-sm">
            <h2 className="text-lg font-bold">So'nggi o'tganlar</h2>
            <ul className="mt-1 divide-y">
              {d.recent.slice(0, 5).map((r, i) => {
                const b = belgi(r);
                return (
                  <li key={i} className="flex items-center gap-3 py-3">
                    <b className="w-12 shrink-0 tabular-nums">{r.time}</b>
                    <span className="min-w-0 flex-1"><span className="block break-words font-medium leading-snug">{r.student_name}</span><span className="text-sm text-muted-foreground">{r.class_name}</span></span>
                    <span className={`shrink-0 rounded-lg px-2 py-1 text-sm font-semibold ${b.uslub}`}>{b.nom}</span>
                  </li>
                );
              })}
            </ul>
            {d.recent.length === 0 && <p className="py-6 text-center text-muted-foreground">Bugun hali hech kim o'tmadi</p>}
          </section>

          {shownClasses.length > 0 && (
            <section className="rounded-2xl border bg-card p-4 shadow-sm">
              <h2 className="text-lg font-bold">Sinflar</h2>
              <ul className="mt-3 grid grid-cols-1 gap-x-8 gap-y-1 sm:grid-cols-2">
                {shownClasses.map((c) => {
                  const p = c.enrolled ? Math.min(100, Math.round((c.arrived / c.enrolled) * 100)) : 0;
                  return (
                    <li key={c.class_name} className="flex min-h-10 items-center gap-3">
                      <b className="w-14 shrink-0 break-words">{c.class_name}</b>
                      <span className="h-2.5 min-w-0 flex-1 overflow-hidden rounded-full bg-muted"><span className={`block h-full rounded-full ${p >= 80 ? "bg-emerald-500" : p >= 50 ? "bg-amber-500" : "bg-rose-500"}`} style={{ width: `${p}%` }} /></span>
                      <span className="w-14 shrink-0 text-right text-sm tabular-nums text-muted-foreground"><b className="text-foreground">{c.arrived}</b>/{c.enrolled}</span>
                    </li>
                  );
                })}
              </ul>
            </section>
          )}

          {/* O'qituvchilar davomati alohida: o'quvchilar soniga qo'shilmaydi */}
          {!!d.staff?.enrolled && (
            <Link href="/faceid/hisobot" className="flex items-center gap-3 rounded-2xl border bg-card p-4 shadow-sm hover:bg-muted/50">
              <GraduationCap className="h-5 w-5 shrink-0 text-violet-500" />
              <span className="min-w-0 flex-1 font-medium">O'qituvchilar</span>
              <span className="text-sm tabular-nums text-muted-foreground"><b className="text-foreground">{d.staff.arrived}</b>/{d.staff.enrolled} keldi{d.staff.late > 0 && `, ${d.staff.late} kech`}</span>
              <ChevronRight className="h-4 w-4 text-muted-foreground" />
            </Link>
          )}

          {/* Xabar yuborish */}
          <Card>
            <CardHeader className="pb-3">
              <CardTitle className="text-base flex items-center gap-2"><Send className="w-4 h-4 text-primary" /> Telegramga yuborish</CardTitle>
            </CardHeader>
            <CardContent className="space-y-2.5">
              <Button variant="outline" className="w-full justify-between h-11" onClick={() => void notifyAbsent()} disabled={sending}>
                <span className="flex items-center gap-2">{sending ? <Loader2 className="w-4 h-4 animate-spin" /> : <Send className="w-4 h-4" />} Kelmaganlar, rahbarlarga</span>
                <ChevronRight className="w-4 h-4 text-muted-foreground" />
              </Button>
              <Button variant="outline" className="w-full justify-between h-11" onClick={() => void sendSummary()} disabled={summing}>
                <span className="flex items-center gap-2">{summing ? <Loader2 className="w-4 h-4 animate-spin" /> : <ListChecks className="w-4 h-4" />} Kunlik xulosa, sinf guruhlariga</span>
                <ChevronRight className="w-4 h-4 text-muted-foreground" />
              </Button>
            </CardContent>
          </Card>
        </TabsContent>
      )}

      <TabsContent value="settings" className="mt-0 space-y-4">
        <VideoQator tur="planshet" />
        {joy && (
          <Link href="/maktab-joyi" className="flex min-h-14 items-center gap-3 rounded-2xl border bg-card p-4 shadow-sm hover:bg-muted/50">
            <MapPin className="h-5 w-5 shrink-0 text-primary" />
            <span className="min-w-0 flex-1"><b className="block font-semibold">Maktab joylashuvi</b><span className={`text-sm ${joyHolati === "Belgilangan" ? "text-muted-foreground" : "font-medium text-amber-700 dark:text-amber-300"}`}>{joyHolati}</span></span>
            <ChevronRight className="h-4 w-4 shrink-0 text-muted-foreground" />
          </Link>
        )}
        <SettingsPanel isAdmin={user?.role === "admin"} />
      </TabsContent>
    </Tabs>
  );
}
