// Face ID — bugungi davomat, qo'lda to'g'rilash.
// Belgilanmagan: Face ID tanimagan va qo'lda belgilanmagan o'quvchilar.
// Belgilangan (serverda "archived"): Face ID tanigan yoki qo'lda belgilanganlar. "Tiklash" bilan qaytariladi.

import { useEffect, useState, useMemo } from "react";
import { Link } from "wouter";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { ClassChips } from "@/components/class-chips";
import {
  ArrowLeft, Loader2, LogIn, DoorOpen, ShieldCheck, X, Download, Repeat, Palette, Search, MoreVertical,
  Stethoscope, Archive, RotateCcw, CheckCheck, type LucideIcon,
} from "lucide-react";
import { toast } from "@/hooks/use-toast";
import { useAuth } from "@/lib/use-auth";
import { api } from "@/lib/face";
import { downloadDayReport } from "./report-download";
import { uzDayText, uzToday } from "@/lib/uz-date";
import { matnSora } from "@/lib/tasdiq";

interface ClassRow { class_name: string }
interface Bugun {
  time: string; holiday: boolean; settings: { late_after: string };
  classes: { class_name: string; total: number; arrived: number }[];
  staff: { total: number; arrived: number } | null;
}
const XODIMLAR = "Xodimlar";
interface TodayRow {
  login: string;
  full_name: string;
  arrived: string | null;
  status: string | null;
  left: string | null;
  early: boolean;
  excused: boolean;
  chronic: boolean;
  face_seen: boolean;   // Face ID bilan aniqlangan
  archived: boolean;    // arxivda
  kutadi?: boolean;     // bugungi kun uchun javob kutayotgan ariza bor
}

type Action = "in" | "out" | "out_excused" | "clear" | "absent_excused" | "club";
type Tab = "active" | "archive";

const ACTION_LABEL: Record<Action, string> = {
  in: "keldi",
  out: "ketdi",
  out_excused: "ruxsat bilan ketdi",
  absent_excused: "sababli (kelmadi)",
  club: "to'garakda qoldi",
  clear: "tozalandi",
};

export default function FaceTodayPage() {
  const qc = useQueryClient();
  const { user } = useAuth();
  const scoped = !!user && ["sinf_rahbari", "boshlangich_oqituvchi"].includes(user.role);
  const isManager = !!user && ["admin", "director", "zam_direktor", "zavuch"].includes(user.role);

  const [cls, setCls] = useState<string>(scoped ? (user?.class_name ?? "") : "");
  const [time, setTime] = useState("");
  const [busy, setBusy] = useState("");
  const [search, setSearch] = useState("");
  const [tab, setTab] = useState<Tab>("active");
  const [dl, setDl] = useState(false);
  const [amal, setAmal] = useState<string | null>(null); // amallar oynasi ochilgan o'quvchi
  const [hisobot, setHisobot] = useState(false);

  const classes = useQuery<ClassRow[]>({
    queryKey: ["faceid-classes-today"],
    queryFn: () => api<ClassRow[]>("/faceid/classes"),
    enabled: !scoped,
  });
  useEffect(() => {
    if (!scoped && !cls && classes.data?.length) setCls(classes.data[0]!.class_name);
  }, [scoped, cls, classes.data]);

  // Sinflar bo'yicha bugun kelganlar, ta'til va kechikish vaqti (Face ID bosh sahifasi bilan bitta manba)
  const bugun = useQuery<Bugun>({ queryKey: ["faceid-overview"], queryFn: () => api<Bugun>("/faceid/overview"), enabled: isManager, refetchInterval: 30_000 }).data;
  const sinflar = (classes.data ?? []).map((c) => {
    const b = c.class_name === XODIMLAR ? bugun?.staff : bugun?.classes.find((x) => x.class_name === c.class_name);
    return { class_name: c.class_name, done: bugun?.holiday ? undefined : b?.arrived, total: b?.total };
  });

  const list = useQuery<TodayRow[]>({
    queryKey: ["faceid-today", cls],
    queryFn: () => api<TodayRow[]>(`/faceid/today-list?class_name=${encodeURIComponent(cls)}`),
    enabled: !!cls,
    refetchInterval: 30_000,
  });

  const refresh = () => {
    void qc.invalidateQueries({ queryKey: ["faceid-overview"] });
    return qc.invalidateQueries({ queryKey: ["faceid-today", cls] });
  };

  // Statistika — butun sinf bo'yicha (faol + arxiv)
  const stats = useMemo(() => {
    const rows = list.data ?? [];
    const total = rows.length;
    let arrived = 0, excused = 0, absent = 0;
    for (const r of rows) {
      if (r.arrived) arrived++;
      else if (r.excused) excused++;
      else absent++;
    }
    return { total, arrived, excused, absent };
  }, [list.data]);

  const activeCount = (list.data ?? []).filter((r) => !r.archived).length;
  const archiveCount = (list.data ?? []).filter((r) => r.archived).length;

  const visible = (list.data ?? [])
    .filter((r) => r.full_name.toLowerCase().includes(search.toLowerCase()))
    .filter((r) => (tab === "archive" ? r.archived : !r.archived));

  const setArchive = (login: string, archived: boolean | null) =>
    api("/faceid/today-archive", {
      method: "POST",
      body: JSON.stringify({ student_login: login, archived }),
    });

  const act = (login: string, action: Action, name: string) => async () => {
    let reason: string | undefined;
    if (action === "absent_excused") {
      const r = await matnSora({ savol: `${name}: bugun sababli`, matn: isManager ? "Sababini yozing. Shu matn guruhga chiqadi." : "Sababini yozing. So'rov rahbariyatga boradi, tasdiqlansa sababli bo'ladi.", tugma: isManager ? "Belgilash" : "Yuborish" });
      if (r === null) return;
      reason = r.trim() || undefined;
    }
    setBusy(`${login}:${action}`);
    try {
      const j = await api<{ kutadi?: boolean }>("/faceid/manual", {
        method: "POST",
        body: JSON.stringify({ student_login: login, action, time: time || undefined, reason }),
      });
      if (j.kutadi) { toast({ title: "Rahbariyatga yuborildi", description: "Tasdiqlansa, davomatda sababli bo'ladi" }); void refresh(); return; }
      // Qo'lda ishlov berilgan o'quvchi faol ro'yxatdan chiqadi (arxivga);
      // "tozalash" bo'lsa standart holatiga qaytadi.
      await setArchive(login, action === "clear" ? null : true).catch(() => {});
      toast({ title: `${name}: ${ACTION_LABEL[action]}` });
      void refresh();
    } catch (e) {
      toast({ variant: "destructive", title: "Xatolik", description: (e as Error).message });
    } finally {
      setBusy("");
    }
  };

  const archiveOne = (login: string, name: string) => async () => {
    setBusy(`${login}:archive`);
    try {
      await setArchive(login, true);
      toast({ title: `${name}: belgilanganlarga o'tdi` });
      void refresh();
    } catch (e) {
      toast({ variant: "destructive", title: "Xatolik", description: (e as Error).message });
    } finally {
      setBusy("");
    }
  };

  const restoreOne = (login: string, name: string) => async () => {
    setBusy(`${login}:restore`);
    try {
      await setArchive(login, false);
      toast({ title: `${name}: belgilanmaganlarga qaytdi`, description: "Endi tuzatishingiz mumkin" });
      void refresh();
    } catch (e) {
      toast({ variant: "destructive", title: "Xatolik", description: (e as Error).message });
    } finally {
      setBusy("");
    }
  };

  const toggleChronic = (login: string, name: string, on: boolean) => async () => {
    let note: string | undefined;
    if (on) {
      const r = await matnSora({ savol: `${name}: muntazam kelmaydigan`, matn: "Izoh yozishingiz mumkin, shart emas.", tugma: "Belgilash" });
      if (r === null) return;
      note = r.trim() || undefined;
    }
    setBusy(`${login}:chronic`);
    try {
      await api("/faceid/chronic", { method: "POST", body: JSON.stringify({ student_login: login, on, note }) });
      toast({ title: `${name}: ${on ? "muntazam deb belgilandi" : "muntazamdan chiqarildi"}` });
      void refresh();
    } catch (e) {
      toast({ variant: "destructive", title: "Xatolik", description: (e as Error).message });
    } finally {
      setBusy("");
    }
  };

  const [arcDate, setArcDate] = useState(uzToday);

  // format: "xlsx" (Excel, asosiy) yoki "doc" (Word, eski format). Ma'lumot server tomonida bir xil.
  const downloadArchive = async (format: "xlsx" | "doc") => {
    setDl(true);
    try {
      await downloadDayReport(arcDate, format);
    } catch (e) {
      toast({ variant: "destructive", title: "Xatolik", description: (e as Error).message });
    } finally {
      setDl(false);
    }
  };

  // Ta'tilda va dars boshlanguncha hech kim "kelmagan" emas
  const erta = !!bugun && bugun.time <= bugun.settings.late_after;
  const kutilmoqda = !!bugun?.holiday || erta;
  const yoqNomi = bugun?.holiday ? "Ta'til" : erta ? "Hali kelmadi" : "Kelmagan";
  const ulush = (n: number) => `${stats.total ? (n / stats.total) * 100 : 0}%`;

  const holati = (r: TodayRow): { matn: string; rang: string; nuqta: string } => {
    if (r.arrived) return r.status === "late" ? { matn: `Kech keldi: ${r.arrived}`, rang: "text-amber-700 dark:text-amber-400", nuqta: "bg-amber-500" } : { matn: `Keldi: ${r.arrived}`, rang: "text-emerald-700 dark:text-emerald-400", nuqta: "bg-emerald-500" };
    if (r.excused && !r.left) return { matn: "Sababli", rang: "text-amber-700 dark:text-amber-400", nuqta: "bg-amber-500" };
    if (kutilmoqda) return { matn: yoqNomi, rang: "text-muted-foreground", nuqta: "bg-muted-foreground/50" };
    return { matn: "Kelmagan", rang: "text-rose-700 dark:text-rose-400", nuqta: "bg-rose-500" };
  };

  const tanlangan = (list.data ?? []).find((r) => r.login === amal);
  /** Amallar oynasidagi tugma: oyna yopiladi, keyin amal bajariladi */
  const Amal = ({ icon: Icon, nom, rang = "", qil, yopiq }: { icon: LucideIcon; nom: string; rang?: string; qil: () => Promise<void>; yopiq?: boolean }) => (
    <button type="button" disabled={yopiq} onClick={() => { setAmal(null); void qil(); }} className="flex min-h-14 min-w-0 items-center gap-2.5 rounded-xl border bg-card px-3 text-left text-sm font-semibold leading-tight transition-colors hover:bg-muted disabled:opacity-45">
      <Icon className={`h-5 w-5 shrink-0 ${rang}`} /> <span className="min-w-0">{nom}</span>
    </button>
  );

  return (
  <div className="space-y-4">
      <header className="flex items-center gap-2">
        {isManager && <Link href="/faceid" aria-label="Face ID bo'limiga qaytish" className="orqaga-havola -ml-2 flex h-11 w-11 shrink-0 items-center justify-center rounded-xl hover:bg-muted"><ArrowLeft className="h-5 w-5" /></Link>}
        <div className="min-w-0 flex-1">
          <h1 className="text-xl font-extrabold leading-tight tracking-tight sm:text-2xl">Bugungi davomat</h1>
          <p className="text-sm text-muted-foreground">{uzDayText()}</p>
        </div>
        {isManager && <Button variant="outline" onClick={() => setHisobot(true)} className="h-11 shrink-0 rounded-xl"><Download className="mr-1.5 h-4 w-4" /> Hisobot</Button>}
      </header>

      {!scoped && <ClassChips classes={sinflar} value={cls} onChange={setCls} />}
      {classes.isError && <p className="text-sm text-destructive">{(classes.error as Error).message}</p>}

      {list.isLoading && <div className="flex justify-center py-8"><Loader2 className="h-6 w-6 animate-spin" /></div>}
      {list.isError && <p className="text-sm text-destructive">{(list.error as Error).message}</p>}

      {cls && list.data && (
        <section className="overflow-hidden rounded-2xl border bg-card shadow-sm">
          <div className="space-y-3 p-4">
            <div className="flex items-baseline justify-between gap-3">
              <h2 className="text-lg font-bold">{cls}</h2>
              <p className="text-sm tabular-nums text-muted-foreground"><b className="text-lg text-foreground">{stats.arrived}</b> / {stats.total}</p>
            </div>
            <div aria-hidden className="flex h-2.5 gap-0.5 overflow-hidden rounded-full bg-muted">
              {([[stats.arrived, "bg-emerald-500"], [stats.excused, "bg-amber-500"], [kutilmoqda ? 0 : stats.absent, "bg-rose-500"]] as const).map(([n, rang]) => n > 0 && <span key={rang} className={rang} style={{ width: ulush(n) }} />)}
            </div>
            <dl className="grid grid-cols-3 text-center">
              {([["Keldi", stats.arrived, "bg-emerald-500"], ["Sababli", stats.excused, "bg-amber-500"], [yoqNomi, stats.absent, kutilmoqda ? "bg-muted-foreground/50" : "bg-rose-500"]] as const).map(([nom, n, rang]) => (
                <div key={rang} className="flex flex-col-reverse"><dt className="flex items-center justify-center gap-1.5 text-[13px] text-muted-foreground"><span className={`h-2 w-2 rounded-full ${rang}`} />{nom}</dt><dd className="text-xl font-extrabold tabular-nums">{n}</dd></div>
              ))}
            </dl>
            {bugun?.holiday && <p className="rounded-xl bg-amber-500/15 px-3 py-2 text-sm text-amber-900 dark:text-amber-200">Bugun ta'til: kelmaganlar hisoblanmaydi</p>}
          </div>

          <div className="grid grid-cols-2 border-t">
            {([["active", "Belgilanmagan", activeCount], ["archive", "Belgilangan", archiveCount]] as const).map(([k, nom, n]) => (
              <button key={k} type="button" aria-pressed={tab === k} onClick={() => setTab(k)} className={`flex h-12 items-center justify-center gap-1.5 border-b-2 text-sm font-semibold transition-colors ${tab === k ? "border-primary" : "border-border text-muted-foreground hover:text-foreground"}`}>{nom} <span className="tabular-nums">{n}</span></button>
            ))}
          </div>

          <div className="flex items-center gap-2 px-4 py-3">
            <label className="relative min-w-0 flex-1">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
              <Input placeholder="Ism bo'yicha" aria-label="Ism bo'yicha qidirish" value={search} onChange={(e) => setSearch(e.target.value)} className="h-11 rounded-xl pl-9" />
            </label>
            {isManager && (
              <label className="flex h-11 shrink-0 items-center gap-1 rounded-xl border pl-3 pr-1 text-sm" title="Bo'sh bo'lsa, hozirgi vaqt yoziladi">
                <span className="text-muted-foreground">Vaqt</span>
                <input type="time" aria-label="Belgilanadigan vaqt" value={time} onChange={(e) => setTime(e.target.value)} className="w-24 bg-transparent tabular-nums outline-none" />
                {time && <button type="button" onClick={() => setTime("")} aria-label="Hozirgi vaqtga qaytarish" className="flex h-9 w-8 items-center justify-center text-muted-foreground"><X className="h-4 w-4" /></button>}
              </label>
            )}
          </div>
          {isManager && time && <p className="-mt-1 px-4 pb-3 text-[13px] text-amber-700 dark:text-amber-400">{`Hamma belgi ${time} vaqti bilan yoziladi`}</p>}

          <ul className="border-t lg:grid lg:grid-cols-2 [&>li]:border-b lg:[&>li:nth-child(odd)]:border-r">
            {visible.map((r) => {
              const b = busy.startsWith(`${r.login}:`), h = holati(r);
              return (
                <li key={r.login} className="flex min-h-16 items-center gap-2 py-2 pl-4 pr-2">
                  <div className="min-w-0 flex-1">
                    <p className="break-words font-medium leading-snug">{r.full_name}</p>
                    <p className="mt-0.5 flex flex-wrap items-center gap-x-2 text-[13px]">
                      <span className={`inline-flex items-center gap-1.5 font-medium ${h.rang}`}><span className={`h-2 w-2 shrink-0 rounded-full ${h.nuqta}`} />{h.matn}</span>
                      {r.left && <span className="text-sky-700 dark:text-sky-400">{`${r.excused ? "Ruxsat bilan ketdi" : r.early ? "Erta ketdi" : "Ketdi"}: ${r.left}`}</span>}
                      {r.kutadi && <span className="text-violet-700 dark:text-violet-400">Ariza ko'rilmoqda</span>}
                      {r.chronic && <span className="text-muted-foreground">Muntazam</span>}
                      {tab === "archive" && <span className="text-muted-foreground">{r.face_seen ? "Face ID" : "Qo'lda"}</span>}
                    </p>
                  </div>
                  {b ? <Loader2 className="mx-3 h-5 w-5 shrink-0 animate-spin text-muted-foreground" /> : tab === "archive" ? (
                    <Button variant="outline" className="h-11 shrink-0 rounded-xl px-3" onClick={restoreOne(r.login, r.full_name)}><RotateCcw className="mr-1.5 h-4 w-4" /> Tiklash</Button>
                  ) : isManager ? (
                    !r.arrived && <Button variant="outline" className="h-11 shrink-0 rounded-xl px-3" onClick={act(r.login, "in", r.full_name)}><LogIn className="mr-1.5 h-4 w-4 text-emerald-600 dark:text-emerald-400" /> Keldi</Button>
                  ) : (
                    !r.arrived && !r.excused && !r.kutadi && <Button variant="outline" className="h-11 shrink-0 rounded-xl px-3" onClick={act(r.login, "absent_excused", r.full_name)}><Stethoscope className="mr-1.5 h-4 w-4 text-amber-600 dark:text-amber-400" /> Sababli</Button>
                  )}
                  <Button variant="ghost" size="icon" disabled={b} onClick={() => setAmal(r.login)} aria-label={`${r.full_name}: boshqa amallar`} className="h-11 w-9 shrink-0 text-muted-foreground"><MoreVertical className="h-5 w-5" /></Button>
                </li>
              );
            })}
          </ul>
          {visible.length === 0 && (
            <p className="flex items-center justify-center gap-2 px-4 py-8 text-center text-sm text-muted-foreground">
              {search ? "Qidiruv bo'yicha topilmadi" : stats.total === 0 ? "O'quvchi topilmadi" : tab === "active" ? <><CheckCheck className="h-5 w-5 shrink-0 text-emerald-500" /> Hamma belgilangan</> : "Bugun hali hech kim belgilanmagan"}
            </p>
          )}
        </section>
      )}

      <Dialog open={!!tanlangan} onOpenChange={(v) => !v && setAmal(null)}>
        <DialogContent aria-describedby={undefined} className="max-h-[90vh] w-[calc(100%-1.5rem)] max-w-md overflow-y-auto rounded-2xl p-4">
          {tanlangan && (({ login, full_name: ism, ...r }) => (
            <>
              <DialogHeader className="pr-8 text-left"><DialogTitle className="leading-snug">{ism}</DialogTitle><p className={`text-sm ${holati(tanlangan).rang}`}>{holati(tanlangan).matn}</p></DialogHeader>
              <div className="grid grid-cols-2 gap-2">
                {isManager && <>
                  <Amal icon={LogIn} nom="Keldi" rang="text-emerald-600 dark:text-emerald-400" qil={act(login, "in", ism)} />
                  <Amal icon={DoorOpen} nom="Ketdi" rang="text-sky-600 dark:text-sky-400" qil={act(login, "out", ism)} />
                  <Amal icon={ShieldCheck} nom="Ruxsat bilan ketdi" rang="text-violet-600 dark:text-violet-400" qil={act(login, "out_excused", ism)} />
                </>}
                <Amal icon={Stethoscope} nom={isManager ? "Sababli (kelmadi)" : r.kutadi ? "Ariza ko'rilmoqda" : "Sababli: so'rov"} rang="text-amber-600 dark:text-amber-400" yopiq={!isManager && (!!r.kutadi || r.excused || !!r.arrived)} qil={act(login, "absent_excused", ism)} />
                {cls !== XODIMLAR && <Amal icon={Palette} nom="To'garakda qoldi" rang="text-fuchsia-600 dark:text-fuchsia-400" qil={act(login, "club", ism)} />}
                <Amal icon={Repeat} nom={r.chronic ? "Muntazamdan chiqarish" : "Muntazam kelmaydi"} qil={toggleChronic(login, ism, !r.chronic)} />
                {!r.archived && <Amal icon={Archive} nom="Ko'rib chiqildi" qil={archiveOne(login, ism)} />}
                {isManager && (r.arrived || r.left) && <Amal icon={X} nom="Belgini tozalash" rang="text-rose-600 dark:text-rose-400" qil={act(login, "clear", ism)} />}
              </div>
            </>
          ))(tanlangan)}
        </DialogContent>
      </Dialog>

      <Dialog open={hisobot} onOpenChange={setHisobot}>
        <DialogContent aria-describedby={undefined} className="w-[calc(100%-1.5rem)] max-w-md rounded-2xl p-4">
          <DialogHeader className="text-left"><DialogTitle>Kunlik hisobot</DialogTitle></DialogHeader>
          <Input type="date" aria-label="Hisobot kuni" value={arcDate} onChange={(e) => setArcDate(e.target.value)} className="h-12 rounded-xl" />
          <div className="grid grid-cols-2 gap-2">
            <Button onClick={() => void downloadArchive("xlsx")} disabled={dl || !arcDate} className="h-12 rounded-xl">{dl ? <Loader2 className="mr-1.5 h-4 w-4 animate-spin" /> : <Download className="mr-1.5 h-4 w-4" />} Excel</Button>
            <Button variant="outline" onClick={() => void downloadArchive("doc")} disabled={dl || !arcDate} className="h-12 rounded-xl">Word</Button>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}
