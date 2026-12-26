import { useOrqaga } from "@/lib/orqaga";
import { csvBlob, faylSaqla } from "@/lib/fayl-saqla";
import { useState, useEffect, useCallback } from "react";
import { useAuth } from "@/lib/use-auth";
import {
  ChevronLeft, CalendarDays, MapPin, Users, CheckCircle2,
  Loader2, Plus, Trash2, X, Download, FileSpreadsheet, Upload,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { AmalMenyu, Karta, Royxat } from "@/components/royxat";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { useToast } from "@/hooks/use-toast";
import { HolatNishon, type OlimpiadEvent } from "./events-tab";
import { downloadNatijaTemplate, parseNatijaFile } from "./results-file";
import { api } from "@/lib/face";
import { uzSana } from "@/lib/uz-date";
import { failToast, send } from "./olympiad-api";
import { Ball, Guruh, Nishon, Orin, SON, Sonlar } from "./qismlar";

interface Registration { id: string; event_id: string; student_id: string; student_name: string; sinf: string; created_at: string; }
interface Result { id: string; student_name: string; sinf: string; maktab: string; ball: number; orin: number | null; }
interface MyReg { registered: boolean; registration: Registration | null; }

interface NatRow { student_name: string; sinf: string; maktab: string; ball: string; orin: string; }

export default function EventDetail({ eventId, onBack }: { eventId: string; onBack: () => void }) {
  useOrqaga(onBack);
  const { user } = useAuth();
  const { toast } = useToast();
  const canEdit = user?.role === "admin" || user?.role === "mudir";
  const isStudent = user?.role === "student";

  const [event, setEvent] = useState<OlimpiadEvent | null>(null);
  const [regs, setRegs] = useState<Registration[]>([]);
  const [results, setResults] = useState<Result[]>([]);
  const [myReg, setMyReg] = useState<MyReg>({ registered: false, registration: null });
  const [loading, setLoading] = useState(true);
  const [regLoading, setRegLoading] = useState(false);

  // Natijalar kiritish
  const [natDialog, setNatDialog] = useState(false);
  const [natRows, setNatRows] = useState<NatRow[]>(
    Array.from({ length: 5 }, () => ({ student_name: "", sinf: "", maktab: "", ball: "", orin: "" }))
  );
  const [natSaving, setNatSaving] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const [ev, res, my, reg] = await Promise.all([
        api<OlimpiadEvent>(`/olimpiada/events/${eventId}`),
        api<Result[]>(`/olimpiada/events/${eventId}/results`),
        api<MyReg>(`/olimpiada/events/${eventId}/my-registration`),
        canEdit ? api<Registration[]>(`/olimpiada/events/${eventId}/registrations`) : Promise.resolve([]),
      ]);
      setEvent(ev); setResults(res); setMyReg(my); setRegs(reg);
    } catch (e) { toast(failToast("Yuklab bo'lmadi", e)); }
    finally { setLoading(false); }
  }, [eventId, canEdit, toast]);

  useEffect(() => { void load(); }, [load]);

  async function register() {
    if (!user) { toast({ variant: "destructive", title: "Kirish kerak" }); return; }
    setRegLoading(true);
    try {
      await send(`/events/${eventId}/register`, "POST");
      toast({ title: "✅ Ro'yxatdan o'tdingiz!" });
      void load();
    } catch (e) { toast(failToast("Ro'yxatdan o'tib bo'lmadi", e)); }
    finally { setRegLoading(false); }
  }

  async function unregister(studentId: string) {
    try {
      await send(`/events/${eventId}/unregister/${studentId}`, "DELETE");
      toast({ title: "O'chirildi" });
    } catch (e) { toast(failToast("O'chirib bo'lmadi", e)); }
    void load();
  }

  function openNatDialog() {
    // prefill from registrations if available
    const rows: NatRow[] = regs.map(r => ({
      student_name: r.student_name, sinf: r.sinf, maktab: "", ball: "", orin: "",
    }));
    while (rows.length < 5) rows.push({ student_name: "", sinf: "", maktab: "", ball: "", orin: "" });
    setNatRows(rows);
    setNatDialog(true);
  }

  async function importNatijaFile(file: File) {
    try {
      const { rows, errors } = await parseNatijaFile(file);
      if (!rows.length) {
        toast({ variant: "destructive", title: "Faylda natija topilmadi", description: errors.slice(0, 3).join(", ") || undefined });
        return;
      }
      setNatRows(rows.map(r => ({ student_name: r.student_name, sinf: r.sinf, maktab: r.maktab, ball: r.ball, orin: r.orin })));
      if (errors.length) {
        toast({ variant: "destructive", title: `${errors.length} ta qator o'tkazib yuborildi`, description: errors.slice(0, 3).join(", ") });
      } else {
        toast({ title: `✅ ${rows.length} ta natija fayldan o'qildi. Tekshirib, saqlang.` });
      }
    } catch {
      toast({ variant: "destructive", title: "Faylni o'qib bo'lmadi. .xlsx yoki .csv yuklang." });
    }
  }

  async function saveNatijalar() {
    const valid = natRows.filter(r => r.student_name.trim() && r.ball.trim());
    if (!valid.length) { toast({ variant: "destructive", title: "Kamida 1 ta natija kiriting" }); return; }
    setNatSaving(true);
    try {
      await send(`/events/${eventId}/results`, "POST", {
          natijalar: valid.map(r => ({
            student_name: r.student_name.trim(),
            sinf: r.sinf.trim(),
            maktab: r.maktab.trim(),
            ball: Number(r.ball),
            orin: r.orin ? Number(r.orin) : null,
          })),
      });
      toast({ title: `✅ ${valid.length} ta natija saqlandi! Holat "Natijalar e'lon qilindi" ga o'zgartirildi.` });
      setNatDialog(false);
      void load();
    } catch (e) { toast(failToast("Saqlab bo'lmadi", e)); }
    finally { setNatSaving(false); }
  }

  function exportCSV() {
    if (!regs.length) return;
    const rows = [["Ism","Sinf","Ro'yxatdan o'tgan sana"]];
    regs.forEach(r => rows.push([r.student_name, r.sinf, new Date(r.created_at).toLocaleDateString("uz-UZ")]));
    void faylSaqla(csvBlob(rows.map(r => r.join(",")).join("\n")), `royhat_${eventId}.csv`);
  }

  if (loading) return <div className="flex justify-center py-20"><Loader2 className="w-7 h-7 animate-spin text-primary" /></div>;
  if (!event) return <div className="text-center py-16 text-muted-foreground">Topilmadi</div>;

  const natijalar = [...results].sort((a, b) => (a.orin || 9999) - (b.orin || 9999));
  const isOpen = event.holat === "royhat_ochiq";
  const resultsDeclared = event.holat === "natijalar_ellon";
  const qCnt = Number(event.qatnashchi_soni);
  const isFull = event.max_qatnashchi > 0 && qCnt >= event.max_qatnashchi;

  return (
    <div className="space-y-5">
      <div className="flex items-start gap-3">
        <Button variant="outline" size="icon" className="orqaga-havola h-11 w-11 shrink-0 rounded-xl" onClick={onBack} aria-label="Tanlovlarga qaytish">
          <ChevronLeft className="h-5 w-5" />
        </Button>
        <div className="min-w-0 flex-1">
          <h2 className="break-words text-xl font-bold leading-tight">{event.nomi}</h2>
          <p className="mt-0.5 text-sm text-muted-foreground">{event.fan}</p>
          <div className="mt-2 flex flex-wrap gap-1.5">
            <HolatNishon holat={event.holat} bosqich={event.bosqich} />
            <Nishon rang="kulrang">{event.sinf_from}–{event.sinf_to}-sinf</Nishon>
          </div>
        </div>
      </div>

      <Sonlar qatorlar={[
        { icon: CalendarDays, nom: "Sana", son: uzSana(event.sana_boshlanish) },
        { icon: MapPin, nom: "Joy", son: event.joy || "—" },
        { icon: Users, nom: "Qatnashchilar", son: `${qCnt}${event.max_qatnashchi > 0 ? ` / ${event.max_qatnashchi}` : ""}` },
        { icon: CalendarDays, nom: "Ro'yxat tugashi", son: uzSana(event.roy_tugash) },
      ]} />

      {event.tavsif && (
        <div className="whitespace-pre-line rounded-2xl border bg-card p-4 text-sm leading-relaxed">
          {event.tavsif}
        </div>
      )}

      {/* Registration button (for students) */}
      {isStudent && (
        <div className="flex flex-wrap items-center gap-3 rounded-2xl border bg-card p-4">
          {myReg.registered ? (
            <>
              <CheckCircle2 className="w-6 h-6 text-emerald-600 dark:text-emerald-400 shrink-0" />
              <div>
                <p className="font-semibold text-emerald-700 dark:text-emerald-300">Siz ro'yxatdansiz!</p>
                <p className="text-xs text-muted-foreground mt-0.5">
                  Ro'yxatdan o'tgan sana: {myReg.registration ? uzSana(myReg.registration.created_at) : ""}
                </p>
              </div>
            </>
          ) : isOpen && !isFull ? (
            <>
              <div className="flex-1">
                <p className="font-semibold">Shu tanlovda qatnashing</p>
                <p className="text-xs text-muted-foreground mt-0.5">Hali {event.max_qatnashchi > 0 ? `${event.max_qatnashchi - qCnt} ta joy bor` : "joy yetarli"}</p>
              </div>
              <Button onClick={register} disabled={regLoading} className="h-11 w-full sm:w-auto">
                {regLoading && <Loader2 className="w-4 h-4 mr-1.5 animate-spin" />}
                Ro'yxatdan o'tish
              </Button>
            </>
          ) : isFull ? (
            <p className="text-muted-foreground">Ro'yxat to'ldi</p>
          ) : (
            <p className="text-muted-foreground">Ro'yxat yopilgan</p>
          )}
        </div>
      )}

      {resultsDeclared && natijalar.length > 0 && (
        <Guruh nom="Natijalar">
          <Royxat rasm="olimpiada" yuklanmoqda={false}>
            {natijalar.map((r) => (
              <Karta key={r.id} belgi={<Orin orin={r.orin} />} menyu={<Ball ball={r.ball} />}>
                <p className="break-words font-bold leading-snug">{r.student_name}</p>
                <p className="text-sm text-muted-foreground">{[r.sinf, r.maktab].filter(Boolean).join(", ") || "—"}</p>
              </Karta>
            ))}
          </Royxat>
        </Guruh>
      )}

      {canEdit && (
        <Guruh nom={`Ro'yxatdan o'tganlar: ${regs.length}`}>
          <div className="flex flex-wrap gap-2">
            <Button className="h-11 flex-1 sm:flex-none" onClick={openNatDialog}><Plus className="mr-1.5 h-4 w-4" /> Natija kiritish</Button>
            {regs.length > 0 && <Button variant="outline" className="h-11 flex-1 sm:flex-none" onClick={exportCSV}><Download className="mr-1.5 h-4 w-4" /> Excel (CSV)</Button>}
          </div>
          <Royxat rasm="oquvchi" yuklanmoqda={false} bosh={regs.length === 0 && "Hali hech kim ro'yxatdan o'tmagan"}>
            {regs.map((r, idx) => (
              <Karta key={r.id} belgi={<span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-muted text-sm font-bold tabular-nums text-muted-foreground">{idx + 1}</span>}
                menyu={<AmalMenyu kim={r.student_name} amallar={[]} ochirish={{ matn: `${r.student_name} shu tanlov ro'yxatidan chiqariladi.`, bajar: () => void unregister(r.student_id) }} />}>
                <p className="break-words font-bold leading-snug">{r.student_name}</p>
                <p className="text-sm text-muted-foreground">{r.sinf || "—"}, {uzSana(r.created_at)}</p>
              </Karta>
            ))}
          </Royxat>
        </Guruh>
      )}

      {/* Natijalar kiritish dialog */}
      <Dialog open={natDialog} onOpenChange={setNatDialog}>
        <DialogContent className="max-w-2xl max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>Natijalarni kiritish</DialogTitle>
          </DialogHeader>
          <p className="text-sm text-muted-foreground">
            Natijalar saqlanganida holat avtomatik "Natijalar e'lon qilindi" ga o'zgaradi.
          </p>
          <div className="flex flex-wrap gap-2">
            <Button variant="outline" size="sm" onClick={() => downloadNatijaTemplate(event.nomi)}>
              <FileSpreadsheet className="w-4 h-4 mr-1.5" /> Shablonni yuklab olish
            </Button>
            <label className="inline-flex items-center justify-center rounded-md border px-3 h-9 text-sm font-medium cursor-pointer hover:bg-accent">
              <Upload className="w-4 h-4 mr-1.5" /> Fayldan yuklash (.xlsx / .csv)
              <input type="file" accept=".xlsx,.xls,.csv" className="hidden"
                onChange={e => { const f = e.target.files?.[0]; if (f) void importNatijaFile(f); e.currentTarget.value = ""; }} />
            </label>
          </div>
          <ul className="space-y-2.5">
            {natRows.map((row, i) => {
              const yoz = (maydon: keyof NatRow) => (e: { target: { value: string } }) =>
                setNatRows((rows) => rows.map((r, j) => (j === i ? { ...r, [maydon]: e.target.value } : r)));
              const maydon = (k: keyof NatRow, nom: string, son?: boolean) => (
                <Input type={son ? "number" : undefined} className={`min-w-0 px-2 ${SON}`} placeholder={nom} aria-label={`${i + 1}-qator: ${nom}`} value={row[k]} onChange={yoz(k)} />
              );
              return (
                <li key={i} className="space-y-2 rounded-2xl border p-2.5">
                  <div className="flex items-center gap-2">
                    <span className="w-5 shrink-0 text-center text-sm font-bold tabular-nums text-muted-foreground">{i + 1}</span>
                    {maydon("student_name", "Ism familiya *")}
                    <button className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg text-destructive hover:bg-destructive/10" aria-label={`${i + 1}-qatorni olib tashlash`}
                      onClick={() => setNatRows((rows) => rows.filter((_, j) => j !== i))}>
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </div>
                  <div className="grid grid-cols-[1fr_1.6fr_1fr_1fr] gap-2">
                    {maydon("sinf", "Sinf")}{maydon("maktab", "Maktab")}{maydon("ball", "Ball *", true)}{maydon("orin", "O'rin", true)}
                  </div>
                </li>
              );
            })}
          </ul>
          <div className="flex gap-2 pt-2">
            <Button variant="outline" size="sm"
              onClick={() => setNatRows(r => [...r, { student_name: "", sinf: "", maktab: "", ball: "", orin: "" }])}>
              <Plus className="w-4 h-4 mr-1" /> Qator qo'shish
            </Button>
          </div>
          <div className="flex gap-2 pt-1">
            <Button onClick={saveNatijalar} disabled={natSaving} className="flex-1">
              {natSaving && <Loader2 className="w-4 h-4 mr-1.5 animate-spin" />}
              Saqlash va e'lon qilish
            </Button>
            <Button variant="outline" onClick={() => setNatDialog(false)}><X className="w-4 h-4" /></Button>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}
