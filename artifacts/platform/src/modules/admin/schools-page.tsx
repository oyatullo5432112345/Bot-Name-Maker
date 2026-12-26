// Maktablar — bosh admin uchun: maktablar ro'yxati, jonli kuzatuv va hamma maktab uchun ta'til.
import { BolimSarlavha } from "@/components/bolim-sarlavha";
import { useEffect, useState } from "react";
import { Archive, Building2, CalendarOff, Cctv, History, Loader2, MapPinned, Plus, Search, ShieldCheck } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { toast } from "@/hooks/use-toast";
import { api } from "@/lib/face";
import { HolidayManager } from "@/modules/faceid/holiday-manager";
import { useJonliMaktablar } from "@/modules/faceid/watch/jonli-qator";
import { KuzatuvMaktablari } from "@/modules/faceid/watch/kuzatuv-maktablari";
import { Fold } from "@/components/fold";
import { WatchLog } from "@/modules/faceid/watch/watch-log";
import { SchoolCard } from "./school-card";
import { DirectorDialog, SchoolForm } from "./school-dialogs";
import { SuratOynasi } from "./surat-oynasi";
import { KameraDialog } from "./kamera-dialog";
import { TurniketDialog } from "./turniket-dialog";
import { post, showError, son, type School } from "./school-types";
import { tasdiqla } from "@/lib/tasdiq";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { MaktabJoyi } from "@/modules/joylashuv/maktab-joyi";
import { MaktablarXaritasi } from "@/modules/joylashuv/maktablar-xaritasi";

interface Archived { id: number; nom: string; tuman: string; purge_in_days: number }
type Oyna = { tur: "yangi" } | { tur: "tahrir" | "surat" | "direktor" | "turniket" | "kamera" | "joy"; school: School };

export default function MaktablarPage() {
  const [list, setList] = useState<School[]>([]);
  const [archived, setArchived] = useState<Archived[]>([]);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState<number | null>(null);
  const [q, setQ] = useState("");
  const [smena, setSmena] = useState(0); // 0 — hammasi, 1 yoki 2 — shuncha smenali
  const [oyna, setOyna] = useState<Oyna | null>(null);
  const jonli = useJonliMaktablar(list.length > 0);
  const yop = () => setOyna(null);

  async function refresh() {
    try {
      const [schools, gone] = await Promise.all([api<School[]>("/maktablar"), api<Archived[]>("/maktablar/archive")]);
      setList(schools);
      setArchived(gone);
    } catch (e) { showError(e); }
    setLoading(false);
  }
  useEffect(() => { void refresh(); }, []);

  /** Bitta maktab ustidagi amal: tugma band bo'ladi, xato ko'rsatiladi, ro'yxat yangilanadi */
  async function act(id: number, run: () => Promise<unknown>, done?: string) {
    setBusy(id);
    try {
      await run();
      if (done) toast({ title: done });
      await refresh();
    } catch (e) { showError(e); }
    setBusy(null);
  }

  async function enterSchool(id: number, path: string) {
    setBusy(id);
    try {
      const { token } = await api<{ token: string }>("/auth/view-school", post({ maktab_id: id }));
      localStorage.setItem("talim_auth_token", token);
      window.location.href = import.meta.env.BASE_URL.replace(/\/$/, "") + path;
    } catch (e) { showError(e); setBusy(null); }
  }

  const actions = (s: School) => ({
    enter: (path: string) => void enterSchool(s.id, path),
    edit: () => setOyna({ tur: "tahrir", school: s }),
    surat: () => setOyna({ tur: "surat", school: s }),
    director: () => setOyna({ tur: "direktor", school: s }),
    turniket: () => setOyna({ tur: "turniket", school: s }),
    kamera: () => setOyna({ tur: "kamera", school: s }),
    joy: () => setOyna({ tur: "joy", school: s }),
    toggleActive: () => void act(s.id, () => api(`/maktablar/${s.id}`, { method: "PUT", body: JSON.stringify({ is_active: !s.is_active }) }),
      s.is_active ? `${s.nom} kirish sahifasidan yashirildi` : `${s.nom} kirish sahifasida ko'rinadi`),
    toggleSmena: () => void act(s.id, () => api(`/maktablar/${s.id}/smena`, post({ ikki_smena: !s.ikki_smena })),
      `${s.nom}: ${s.ikki_smena ? "bir" : "ikki"} smenali`),
    remove: async () => {
      if (!(await tasdiqla({ savol: `${s.nom} arxivga o'tkazilsinmi?`, matn: "Maktab 2 kun arxivda turadi, shu vaqtda tiklash mumkin. Keyin butunlay o'chadi.", tugma: "Arxivga o'tkazish" }))) return;
      void act(s.id, () => api(`/maktablar/${s.id}`, { method: "DELETE" }), "Arxivga o'tkazildi");
    },
  });

  const jami = list.reduce((a, s) => ({ o: a.o + s.counts.oquvchi, x: a.x + s.counts.xodim }), { o: 0, x: 0 });
  const soz = q.trim().toLowerCase();
  const shown = list.filter((s) => !smena || (s.ikki_smena ? 2 : 1) === smena).filter((s) => !soz || String(s.id) === soz || `${s.nom} ${s.direktor} ${s.manzil}`.toLowerCase().includes(soz));

  return (
    <div className="mx-auto max-w-5xl space-y-4 pb-12">
      <BolimSarlavha rasm="maktablar" nom="Maktablar" izoh={!loading && `${list.length} maktab, ${son(jami.o)} o'quvchi, ${son(jami.x)} xodim`} />
      <Button className="h-11" onClick={() => setOyna({ tur: "yangi" })}><Plus className="h-4 w-4" /> Yangi maktab</Button>

      <Tabs defaultValue={["xarita", "tatil", "kuzatuv"].find((t) => t === new URLSearchParams(window.location.search).get("tab")) ?? "maktablar"}>
        <TabsList className="grid h-12 w-full grid-cols-4 sm:w-[38rem] [&_svg]:hidden sm:[&_svg]:block">
          <TabsTrigger value="maktablar" className="h-full gap-2"><Building2 className="h-4 w-4" /> Ro'yxat</TabsTrigger>
          <TabsTrigger value="xarita" className="h-full gap-2"><MapPinned className="h-4 w-4" /> Xarita</TabsTrigger>
          <TabsTrigger value="tatil" className="h-full gap-2"><CalendarOff className="h-4 w-4" /> Ta'til</TabsTrigger>
          <TabsTrigger value="kuzatuv" className="h-full gap-2"><Cctv className="h-4 w-4" /> Kuzatuv</TabsTrigger>
        </TabsList>

        <TabsContent value="maktablar" className="mt-4 space-y-4">
          {loading ? <Loader2 className="mx-auto my-16 h-6 w-6 animate-spin text-muted-foreground" /> : (
            <>
              {list.length > 5 && (
                <div className="relative">
                  <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
                  <Input className="h-11 pl-9" placeholder="Raqami, nomi yoki direktori" aria-label="Maktab qidirish" value={q} onChange={(e) => setQ(e.target.value)} />
                </div>
              )}
              {list.some((s) => s.ikki_smena) && (
                <div className="flex gap-2" role="group" aria-label="Smena bo'yicha">
                  {["Hammasi", "1 smenali", "2 smenali"].map((label, n) => (
                    <Button key={n} size="sm" variant={smena === n ? "default" : "outline"} aria-pressed={smena === n} onClick={() => setSmena(n)}>
                      {label} <span className="tabular-nums opacity-70">{n ? list.filter((s) => (s.ikki_smena ? 2 : 1) === n).length : list.length}</span>
                    </Button>
                  ))}
                </div>
              )}
              <div className="grid grid-cols-1 items-start gap-3 md:grid-cols-2">
                {shown.map((s) => <SchoolCard key={s.id} s={s} kiosklar={jonli.data && (jonli.data.find((x) => x.id === s.id)?.kiosklar ?? [])} busy={busy === s.id} on={actions(s)} />)}
              </div>
              {!shown.length && (
                <p className="rounded-2xl border border-dashed py-12 text-center text-sm text-muted-foreground">
                  {list.length ? "Bunday maktab topilmadi" : "Hali maktab yo'q. \"Yangi maktab\" tugmasi bilan qo'shing."}
                </p>
              )}
            </>
          )}

          {archived.length > 0 && (
            <section className="space-y-2 pt-2">
              <h2 className="flex items-center gap-2 font-semibold"><Archive className="h-4 w-4 text-muted-foreground" /> Arxiv</h2>
              {archived.map((a) => (
                <div key={a.id} className="flex items-center justify-between gap-3 rounded-2xl border border-dashed p-4">
                  <div className="min-w-0">
                    <p className="truncate font-medium">{a.nom}</p>
                    <p className="text-sm text-rose-600 dark:text-rose-400">{a.purge_in_days > 0 ? `${a.purge_in_days} kundan keyin butunlay o'chadi` : "Yaqinda butunlay o'chadi"}</p>
                  </div>
                  <Button variant="outline" className="h-11 shrink-0" disabled={busy === a.id}
                    onClick={() => void act(a.id, () => api(`/maktablar/${a.id}/restore`, post()), "Maktab tiklandi")}>
                    {busy === a.id && <Loader2 className="h-4 w-4 animate-spin" />} Tiklash
                  </Button>
                </div>
              ))}
            </section>
          )}
        </TabsContent>

        <TabsContent value="xarita" className="mt-4">
          {loading ? <Loader2 className="mx-auto my-16 h-6 w-6 animate-spin text-muted-foreground" />
            : <MaktablarXaritasi list={list} belgila={(id) => { const school = list.find((s) => s.id === id); if (school) setOyna({ tur: "joy", school }); }} />}
        </TabsContent>

        <TabsContent value="tatil" className="mt-4">
          <Card><CardContent className="space-y-3 p-4">
            <h2 className="font-semibold">Hamma maktab uchun ta'til</h2>
            <HolidayManager hamma onChange={() => void refresh()} />
          </CardContent></Card>
        </TabsContent>

        <TabsContent value="kuzatuv" className="mt-4">
          <KuzatuvMaktablari />
          <div className="mt-4"><Fold icon={<History className="h-5 w-5" />} title="Kuzatuv jurnali" hint="Kim, qaysi maktabni, qachon ko'rgan">
            <WatchLog withSchool />
            <p className="flex items-start gap-2 text-sm text-muted-foreground"><ShieldCheck className="mt-0.5 h-4 w-4 shrink-0" /> Video va ovoz yozib olinmaydi. Ko'rish paytida kioskda "Tuman kuzatmoqda" yozuvi turadi.</p>
          </Fold></div>
        </TabsContent>
      </Tabs>

      {oyna?.tur === "yangi" && <SchoolForm onClose={yop} onSaved={refresh} />}
      {oyna?.tur === "tahrir" && <SchoolForm school={oyna.school} onClose={yop} onSaved={refresh} />}
      {oyna?.tur === "surat" && <SuratOynasi school={oyna.school} onClose={yop} />}
      {oyna?.tur === "turniket" && <TurniketDialog school={oyna.school} onClose={yop} onSaved={refresh} />}
      {oyna?.tur === "kamera" && <KameraDialog school={oyna.school} onClose={yop} />}
      {oyna?.tur === "joy" && (
        <Dialog open onOpenChange={(o) => { if (!o) { yop(); void refresh(); } }}>
          <DialogContent className="max-h-[92dvh] overflow-y-auto [&>*]:min-w-0">
            <DialogHeader><DialogTitle>{oyna.school.nom}: joylashuvi</DialogTitle><DialogDescription className="sr-only">Maktab va qurilmalar joyi</DialogDescription></DialogHeader>
            <MaktabJoyi id={oyna.school.id} />
          </DialogContent>
        </Dialog>
      )}
      {oyna?.tur === "direktor" && (
        <DirectorDialog school={oyna.school} onClose={yop} onSaved={refresh} openStaff={() => void enterSchool(oyna.school.id, "/staff")} />
      )}
    </div>
  );
}
