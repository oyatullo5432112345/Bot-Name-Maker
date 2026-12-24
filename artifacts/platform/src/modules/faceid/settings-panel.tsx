// Face ID sozlamalari: vaqtlar, tanish, chorak, Telegram xabarlari, ta'til kunlari.
import { useEffect, useState, type ReactNode } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { CalendarOff, ChevronDown, Loader2, ShieldCheck, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Switch } from "@/components/ui/switch";
import { toast } from "@/hooks/use-toast";
import { api } from "@/lib/face";
import { HolidayManager } from "./holiday-manager";
import { MsgPauseCard } from "./msg-pause-card";

export interface Settings {
  late_after: string; notify: boolean; threshold: number; min_stay: number; default_end: string;
  open_from?: string; close_after?: string; quarter_start?: string; quarter_end?: string; hour_limit?: number; turniket_url?: string;
}
const THRESHOLDS = [
  { v: 0.42, label: "Qat'iy", hint: "Adashish kam, ba'zan tanimaydi" },
  { v: 0.48, label: "O'rtacha", hint: "Tavsiya etiladi" },
  { v: 0.54, label: "Yumshoq", hint: "Tez taniydi, adashish ehtimoli bor" },
];

function Field({ label, hint, children }: { label: string; hint?: string; children: ReactNode }) {
  return (
    <div className="space-y-1.5 min-w-0">
      <Label className="text-sm font-medium">{label}</Label>
      <div className="w-full">{children}</div>
      {hint && <p className="text-[11px] leading-snug text-muted-foreground">{hint}</p>}
    </div>
  );
}

function Group({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="space-y-3 border-t pt-5 first:border-t-0 first:pt-0">
      <h2 className="font-semibold">{title}</h2>
      <div className="grid grid-cols-2 items-start gap-x-3 gap-y-4 [&_input]:px-2 [&_input]:text-sm">{children}</div>
    </section>
  );
}

/** Kam ishlatiladigan bo'lim: bosilganda ochiladi */
function Fold({ icon, title, hint, danger, children }: { icon: ReactNode; title: string; hint: string; danger?: boolean; children: ReactNode }) {
  return (
    <details className={`group rounded-xl border bg-card ${danger ? "border-destructive/30" : ""}`}>
      <summary className="flex cursor-pointer list-none items-center gap-3 p-4 [&::-webkit-details-marker]:hidden">
        <span className={danger ? "text-destructive" : "text-primary"}>{icon}</span>
        <span className="min-w-0 flex-1">
          <span className="block font-semibold">{title}</span>
          <span className="block text-sm text-muted-foreground">{hint}</span>
        </span>
        <ChevronDown className="h-5 w-5 shrink-0 text-muted-foreground transition-transform group-open:rotate-180" />
      </summary>
      <div className="border-t p-4">{children}</div>
    </details>
  );
}

export function SettingsPanel({ isAdmin }: { isAdmin: boolean }) {
  const qc = useQueryClient();
  const [loaded, setLoaded] = useState(false);
  const [error, setError] = useState("");
  const [lateAfter, setLateAfter] = useState("08:00");
  const [notify, setNotify] = useState(true);
  const [threshold, setThreshold] = useState("0.48");
  const [defaultEnd, setDefaultEnd] = useState("13:30");
  const [openFrom, setOpenFrom] = useState("06:00");
  const [closeAfter, setCloseAfter] = useState("14:30");
  const [quarterStart, setQuarterStart] = useState("");
  const [quarterEnd, setQuarterEnd] = useState("");
  const [hourLimit, setHourLimit] = useState("36");
  const [turniketUrl, setTurniketUrl] = useState("");
  const [isTwoShift, setIsTwoShift] = useState(false);
  const [smena, setSmena] = useState<"1" | "2">("1");
  const [saving, setSaving] = useState(false);
  const [resetting, setResetting] = useState(false);

  useEffect(() => {
    void (async () => {
      try {
        const mine = await api<{ ikki_smena?: boolean }>("/maktablar/mine");
        setIsTwoShift(!!mine.ikki_smena);
      } catch { /* 1 smenali yoki super-admin */ }
    })();
  }, []);

  const apply = (s: Settings) => {
    setLateAfter(s.late_after);
    setNotify(s.notify);
    setThreshold(String(s.threshold));
    setDefaultEnd(s.default_end ?? "13:30");
    setOpenFrom(s.open_from ?? "06:00");
    setCloseAfter(s.close_after ?? "14:30");
    setQuarterStart(s.quarter_start ?? "");
    setQuarterEnd(s.quarter_end ?? "");
    setHourLimit(String(s.hour_limit ?? 36));
    setTurniketUrl(s.turniket_url ?? "");
  };

  // Haqiqiy qiymatlar kelmaguncha forma ko'rinmaydi: aks holda "Saqlash" namunadagi vaqtlarni yozib yuborardi
  useEffect(() => {
    let cancelled = false;
    setLoaded(false);
    setError("");
    api<Settings>(`/faceid/settings?smena=${isTwoShift ? Number(smena) : 0}`)
      .then((s) => { if (!cancelled) { apply(s); setLoaded(true); } })
      .catch((e: Error) => { if (!cancelled) setError(e.message); });
    return () => { cancelled = true; };
  }, [isTwoShift, smena]); // eslint-disable-line react-hooks/exhaustive-deps

  const save = async () => {
    setSaving(true);
    try {
      await api("/faceid/settings", {
        method: "POST",
        body: JSON.stringify({
          smena: isTwoShift ? Number(smena) : 0,
          late_after: lateAfter, notify, threshold: Number(threshold),
          default_end: defaultEnd, open_from: openFrom, close_after: closeAfter,
          quarter_start: quarterStart, quarter_end: quarterEnd, hour_limit: Number(hourLimit), turniket_url: turniketUrl.trim(),
        }),
      });
      toast({ title: "✅ Sozlamalar saqlandi" });
      void qc.invalidateQueries({ queryKey: ["faceid-overview"] });
    } catch (e) {
      toast({ variant: "destructive", title: "Xatolik", description: (e as Error).message });
    } finally { setSaving(false); }
  };

  const resetAll = async () => {
    if (!confirm("DIQQAT: barcha yuz ma'lumotlari o'chadi. Qaytadan ro'yxatga olish kerak bo'ladi. Davom etasizmi?")) return;
    setResetting(true);
    try {
      const r = await api<{ deleted: number }>("/faceid/reset", { method: "POST" });
      toast({ title: "O'chirildi", description: `${r.deleted} ta yuz ma'lumoti` });
      void qc.invalidateQueries({ queryKey: ["faceid-overview"] });
    } catch (e) {
      toast({ variant: "destructive", title: "Xatolik", description: (e as Error).message });
    } finally { setResetting(false); }
  };

  return (
    <div className="space-y-4">
      <Card>
        <CardContent className="space-y-5 p-4 sm:p-6">
          {isTwoShift && (
            <div className="inline-flex rounded-xl bg-muted p-1">
              {(["1", "2"] as const).map((s) => (
                <button key={s} type="button" onClick={() => setSmena(s)}
                  className={`px-4 py-1.5 rounded-lg text-sm font-semibold ${smena === s ? "bg-background shadow-sm" : "text-muted-foreground"}`}>
                  {s}-smena
                </button>
              ))}
            </div>
          )}
          {error && <p role="alert" className="text-sm text-destructive">Sozlamalarni yuklab bo'lmadi: {error}</p>}
          {!loaded && !error && <Loader2 className="mx-auto h-6 w-6 animate-spin text-muted-foreground" />}
          {loaded && (
            <>
              <Group title="Vaqtlar">
                <Field label="Kamera ochilishi" hint="Shu vaqtdan kamera ishlaydi.">
                  <Input type="time" value={openFrom} onChange={(e) => setOpenFrom(e.target.value)} />
                </Field>
                <Field label="Kamera yopilishi" hint="Shu vaqtdan keyin kun yakunlanadi.">
                  <Input type="time" value={closeAfter} onChange={(e) => setCloseAfter(e.target.value)} />
                </Field>
                <Field label="Kech qolish vaqti" hint="Shu vaqtdan keyin kelgan — kech.">
                  <Input type="time" value={lateAfter} onChange={(e) => setLateAfter(e.target.value)} />
                </Field>
                <Field label="Darslar tugashi" hint="Shu vaqtdan oldin ketsa — erta ketdi.">
                  <Input type="time" value={defaultEnd} onChange={(e) => setDefaultEnd(e.target.value)} />
                </Field>
              </Group>
              <Group title="Tanish va ogohlantirish">
                <Field label="Tanish aniqligi" hint={THRESHOLDS.find((t) => String(t.v) === threshold)?.hint ?? ""}>
                  <Select value={threshold} onValueChange={setThreshold}>
                    <SelectTrigger className="w-full"><SelectValue /></SelectTrigger>
                    <SelectContent>
                      {THRESHOLDS.map((t) => <SelectItem key={t.v} value={String(t.v)}>{t.label}</SelectItem>)}
                    </SelectContent>
                  </Select>
                </Field>
                <Field label="Soat chegarasi" hint="Shu soatga yetganda ogohlantiriladi (odatda 36).">
                  <Input type="number" min={1} max={500} value={hourLimit} onChange={(e) => setHourLimit(e.target.value)} />
                </Field>
                <div className="col-span-2"><Field label="Turniket manzili" hint="Relay yoki kontroller URL (http/https). Bo'sh = o'chirilgan.">
                  <Input type="url" placeholder="http://192.168.1.50/open" value={turniketUrl} onChange={(e) => setTurniketUrl(e.target.value)} />
                </Field></div>
              </Group>
              <Group title="Chorak">
                <Field label="Chorak boshlanishi" hint="Bo'sh bo'lsa avtomatik.">
                  <Input type="date" value={quarterStart} onChange={(e) => setQuarterStart(e.target.value)} />
                </Field>
                <Field label="Chorak tugashi" hint="Bo'sh bo'lsa bugungi kungacha.">
                  <Input type="date" value={quarterEnd} onChange={(e) => setQuarterEnd(e.target.value)} />
                </Field>
              </Group>
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-t pt-5">
                <label className="flex items-center gap-3 text-sm cursor-pointer">
                  <Switch checked={notify} onCheckedChange={setNotify} />
                  <span>O'quvchiga Telegramda <b>"Keldingiz / Chiqdingiz"</b> xabari</span>
                </label>
                <Button onClick={() => void save()} disabled={saving} className="sm:min-w-36">
                  {saving && <Loader2 className="w-4 h-4 mr-2 animate-spin" />} Saqlash
                </Button>
              </div>
            </>
          )}
        </CardContent>
      </Card>

      <MsgPauseCard />

      <Fold icon={<CalendarOff className="h-5 w-5" />} title="Bayram va ta'til kunlari" hint="Kun qo'shish va o'chirish">
        <HolidayManager />
      </Fold>

      {isAdmin && (
        <Fold danger icon={<Trash2 className="h-5 w-5" />} title="Yuz ma'lumotlarini o'chirish" hint="Hammani qaytadan ro'yxatga olish kerak bo'ladi">
          <Button variant="destructive" onClick={() => void resetAll()} disabled={resetting}>
            {resetting ? <Loader2 className="w-4 h-4 mr-2 animate-spin" /> : <Trash2 className="w-4 h-4 mr-2" />} Hammasini o'chirish
          </Button>
        </Fold>
      )}

      <p className="flex gap-2 px-1 text-sm text-muted-foreground">
        <ShieldCheck className="h-5 w-5 shrink-0 text-emerald-500" /> Rasm saqlanmaydi, faqat yuzning raqamli izi saqlanadi.
      </p>
    </div>
  );
}
