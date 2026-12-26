// Face ID sozlamalari: vaqtlar, tanish, chorak, Telegram xabarlari, ta'til kunlari.
import { useEffect, useState, type ReactNode } from "react";
import { Link } from "wouter";
import { useQueryClient } from "@tanstack/react-query";
import { CalendarOff, DoorOpen, Loader2, ShieldCheck, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Switch } from "@/components/ui/switch";
import { toast } from "@/hooks/use-toast";
import { api } from "@/lib/face";
import { Fold } from "@/components/fold";
import { TanlovMaydoni } from "@/components/tanlov-maydoni";
import { ShiftSettingsCard } from "@/modules/timetable/shift-settings-card";
import { HolidayManager } from "./holiday-manager";
import { MsgPauseCard } from "./msg-pause-card";
import { DutyFold } from "./watch/duty-fold";
import { tasdiqla } from "@/lib/tasdiq";

export interface Settings {
  late_after: string; notify: boolean; threshold: number; min_stay: number; default_end: string;
  open_from?: string; close_after?: string; quarter_start?: string; quarter_end?: string; hour_limit?: number; turniket_url?: string;
}
const THRESHOLDS = [
  { v: 0.42, label: "Qat'iy", hint: "Adashish kam, ba'zan tanimaydi" },
  { v: 0.48, label: "O'rtacha", hint: "Tavsiya etiladi" },
  { v: 0.54, label: "Yumshoq", hint: "Tez taniydi, adashish ehtimoli bor" },
];

const BOSH = {
  late_after: "08:00", notify: true, threshold: "0.48", default_end: "13:30", open_from: "06:00", close_after: "14:30",
  quarter_start: "", quarter_end: "", hour_limit: "36", turniket_url: "",
};
type Forma = typeof BOSH;

const Bolim = ({ nom, children }: { nom: string; children: ReactNode }) => (
  <section className="overflow-hidden rounded-2xl border bg-card shadow-sm">
    <h2 className="px-4 pb-1 pt-4 font-bold">{nom}</h2>
    <div className="divide-y px-4">{children}</div>
  </section>
);
/** Chapda nomi va izohi, o'ngda qiymati */
const Qator = ({ nom, izoh, children }: { nom: string; izoh?: string; children: ReactNode }) => (
  <div className="flex min-h-16 items-center gap-3 py-2.5">
    <div className="min-w-0 flex-1"><p className="font-medium leading-snug">{nom}</p>{izoh && <p className="text-[13px] leading-snug text-muted-foreground">{izoh}</p>}</div>
    {children}
  </div>
);
/** Boshi va oxiri bor oraliq: ikkita teng maydon */
const Oraliq = ({ nom, izoh, children }: { nom: string; izoh: string; children: ReactNode }) => (
  <div className="py-3">
    <p className="font-medium leading-snug">{nom}</p><p className="text-[13px] leading-snug text-muted-foreground">{izoh}</p>
    <div className="mt-2 grid grid-cols-2 gap-2">{children}</div>
  </div>
);

export function SettingsPanel({ isAdmin }: { isAdmin: boolean }) {
  const qc = useQueryClient();
  const [loaded, setLoaded] = useState(false);
  const [error, setError] = useState("");
  const [f, setF] = useState<Forma>(BOSH);
  const [saqlangan, setSaqlangan] = useState<Forma>(BOSH);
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

  const yoz = <K extends keyof Forma>(k: K) => (v: Forma[K]) => setF((x) => ({ ...x, [k]: v }));
  const ozgardi = (Object.keys(f) as (keyof Forma)[]).some((k) => f[k] !== saqlangan[k]);

  const apply = (s: Settings) => {
    const v: Forma = {
      late_after: s.late_after, notify: s.notify, threshold: String(s.threshold), default_end: s.default_end ?? BOSH.default_end,
      open_from: s.open_from ?? BOSH.open_from, close_after: s.close_after ?? BOSH.close_after,
      quarter_start: s.quarter_start ?? "", quarter_end: s.quarter_end ?? "", hour_limit: String(s.hour_limit ?? 36), turniket_url: s.turniket_url ?? "",
    };
    setF(v);
    setSaqlangan(v);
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
          ...f, threshold: Number(f.threshold), hour_limit: Number(f.hour_limit), turniket_url: f.turniket_url.trim(),
        }),
      });
      setSaqlangan(f);
      toast({ title: "Sozlamalar saqlandi" });
      void qc.invalidateQueries({ queryKey: ["faceid-overview"] });
    } catch (e) {
      toast({ variant: "destructive", title: "Xatolik", description: (e as Error).message });
    } finally { setSaving(false); }
  };

  const resetAll = async () => {
    if (!(await tasdiqla({ savol: "Barcha yuz ma'lumotlari o'chirilsinmi?", matn: "Hamma qaytadan ro'yxatdan o'tishi kerak bo'ladi. Buni ortga qaytarib bo'lmaydi.", tugma: "Hammasini o'chirish" }))) return;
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
      <ShiftSettingsCard />
      {isTwoShift && (
        <div className="grid grid-cols-2 gap-1 rounded-xl bg-muted p-1">
          {(["1", "2"] as const).map((s) => (
            <button key={s} type="button" aria-pressed={smena === s} onClick={() => setSmena(s)}
              className={`h-10 rounded-lg text-sm font-semibold ${smena === s ? "bg-background shadow-sm" : "text-muted-foreground"}`}>{`${s}-smena`}</button>
          ))}
        </div>
      )}
      {error && <p role="alert" className="rounded-2xl border border-destructive/40 p-4 text-sm text-destructive">Sozlamalarni yuklab bo'lmadi: {error}</p>}
      {!loaded && !error && <Loader2 className="mx-auto h-6 w-6 animate-spin text-muted-foreground" />}
      {loaded && (
        <>
          <Bolim nom="Vaqtlar">
            <Oraliq nom="Kamera ish vaqti" izoh="Yopilganda kun yakunlanadi">
              <TanlovMaydoni tur="time" nom="Kamera ochilishi" qiymat={f.open_from} yoz={yoz("open_from")} />
              <TanlovMaydoni tur="time" nom="Kamera yopilishi" qiymat={f.close_after} yoz={yoz("close_after")} />
            </Oraliq>
            {!isTwoShift && <>
              <Qator nom="Kechikish vaqti" izoh="Keyin kelsa, kech keldi">
                <TanlovMaydoni tur="time" nom="Kechikish vaqti" qiymat={f.late_after} yoz={yoz("late_after")} className="w-28 shrink-0" />
              </Qator>
              <Qator nom="Darslar tugashi" izoh="Oldin ketsa, erta ketdi">
                <TanlovMaydoni tur="time" nom="Darslar tugashi" qiymat={f.default_end} yoz={yoz("default_end")} className="w-28 shrink-0" />
              </Qator>
            </>}
          </Bolim>

          <Bolim nom="Tanish va ogohlantirish">
            <div className="py-3">
              <p className="font-medium">Tanish aniqligi</p>
              <div className="mt-2 grid grid-cols-3 gap-1 rounded-xl bg-muted p-1">
                {THRESHOLDS.map((t) => (
                  <button key={t.v} type="button" aria-pressed={f.threshold === String(t.v)} onClick={() => yoz("threshold")(String(t.v))}
                    className={`h-10 min-w-0 rounded-lg text-sm font-semibold ${f.threshold === String(t.v) ? "bg-primary text-primary-foreground shadow-sm" : "text-muted-foreground"}`}>{t.label}</button>
                ))}
              </div>
              <p className="mt-1.5 text-[13px] text-muted-foreground">{THRESHOLDS.find((t) => String(t.v) === f.threshold)?.hint ?? ""}</p>
            </div>
            <Qator nom="Qoldirilgan dars chegarasi" izoh="Yetsa, ogohlantirish boradi">
              <label className="flex h-11 w-28 shrink-0 items-center justify-center gap-1.5 rounded-xl border bg-background px-3 focus-within:ring-2 focus-within:ring-ring">
                <input type="number" inputMode="numeric" min={1} max={500} aria-label="Qoldirilgan dars chegarasi, soat" value={f.hour_limit} onChange={(e) => yoz("hour_limit")(e.target.value)}
                  className="w-10 bg-transparent text-right text-base font-semibold tabular-nums outline-none [appearance:textfield] [&::-webkit-inner-spin-button]:appearance-none" />
                <span className="text-sm text-muted-foreground">soat</span>
              </label>
            </Qator>
            <Oraliq nom="Chorak" izoh="Tanlanmasa, sanani tizim o'zi oladi">
              <TanlovMaydoni tur="date" nom="Chorak boshlanishi" bosh="Boshlanishi" qiymat={f.quarter_start} yoz={yoz("quarter_start")} />
              <TanlovMaydoni tur="date" nom="Chorak tugashi" bosh="Tugashi" qiymat={f.quarter_end} yoz={yoz("quarter_end")} />
              {(f.quarter_start || f.quarter_end) && <button type="button" onClick={() => setF({ ...f, quarter_start: "", quarter_end: "" })} className="col-span-2 h-10 rounded-lg text-sm font-semibold text-primary hover:bg-muted">Avtomatikka qaytarish</button>}
            </Oraliq>
            <label className="flex min-h-16 cursor-pointer items-center gap-3 py-2.5">
              <span className="min-w-0 flex-1"><span className="block font-medium leading-snug">Keldi-ketdi xabari</span><span className="block text-[13px] leading-snug text-muted-foreground">O'quvchi va ota-onasiga Telegramda</span></span>
              <Switch checked={f.notify} onCheckedChange={yoz("notify")} />
            </label>
          </Bolim>

          <Fold icon={<DoorOpen className="h-5 w-5" />} title="Turniketni ochish manzili" hint={f.turniket_url.trim() ? "Kiritilgan" : "Kiritilmagan"}>
            <Input type="url" aria-label="Turniketni ochish manzili" placeholder="http://192.168.1.50/open" value={f.turniket_url} onChange={(e) => yoz("turniket_url")(e.target.value)} className="h-11 rounded-xl" />
            <p className="mt-2 text-sm text-muted-foreground">Kontroller manzili. Bo'sh bo'lsa, signal yuborilmaydi.</p>
          </Fold>

          {ozgardi && (
            <div className="sticky bottom-24 z-20 flex gap-2 rounded-2xl border bg-card p-2 shadow-lg min-[600px]:bottom-4">
              <Button variant="ghost" onClick={() => setF(saqlangan)} disabled={saving} className="h-11 rounded-xl">Bekor qilish</Button>
              <Button onClick={() => void save()} disabled={saving} className="h-11 flex-1 rounded-xl">{saving && <Loader2 className="mr-2 h-4 w-4 animate-spin" />} Saqlash</Button>
            </div>
          )}
        </>
      )}

      <MsgPauseCard />

      <DutyFold />

      <Fold icon={<CalendarOff className="h-5 w-5" />} title="Bayram va ta'til kunlari" hint="Kun qo'shish va o'chirish">
        <HolidayManager />
        {isAdmin && <Link href="/admin/maktablar?tab=tatil" className="mt-3 inline-block py-2 text-sm text-primary hover:underline">Hamma maktab uchun birdaniga belgilash</Link>}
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
