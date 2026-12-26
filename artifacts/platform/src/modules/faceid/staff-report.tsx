// O'qituvchi va xodimlarning kunlik davomati (hisobot sahifasidagi "O'qituvchilar" bo'limi).
import { useEffect, useMemo, useState } from "react";
import { Download, Loader2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { toast } from "@/hooks/use-toast";
import { api } from "@/lib/face";
import { ROLE_LABELS } from "@/modules/staff/staff-common";
import { downloadDayReport } from "./report-download";
import { Chiziq, HukmsizKun, Holat, KARTA, Kataklar, Kutish, Qidiruv, Otishlar, VaqtUstuni, Xato, type Katak, type Otish, type Rang } from "./report-parts";

interface Person {
  login: string; full_name: string; role: string; shift: number; enrolled: boolean;
  arrived_time: string | null; left_time: string | null; status: string;
  left_early: boolean; excused: boolean; excuse_reason: string; absent: boolean; otishlar: Otish[];
}
interface StaffReport {
  holiday: boolean; staff: Person[];
  summary: { total: number; enrolled: number; arrived: number; late: number; excused: number; absent: number };
}

type Filter = "all" | "arrived" | "late" | "absent" | "excused" | "yuzsiz";
const MATCH: Record<Filter, (p: Person) => boolean> = {
  all: () => true,
  arrived: (p) => !!p.arrived_time,
  late: (p) => !!p.arrived_time && p.status === "late",
  absent: (p) => p.absent,
  excused: (p) => !p.arrived_time && p.excused,
  yuzsiz: (p) => !p.enrolled,
};

const badge = (p: Person): [string, Rang] =>
  p.arrived_time ? (p.status === "late" ? ["Kech keldi", "sariq"] : ["Keldi", "yashil"])
    : p.excused ? ["Sababli", "sariq"] : p.absent ? ["Kelmagan", "qizil"]
    : p.enrolled ? ["Belgilanmagan", "kulrang"] : ["Face ID'da yo'q", "kulrang"];

export function StaffReportTab({ date }: { date: string }) {
  const [data, setData] = useState<StaffReport | null>(null);
  const [error, setError] = useState("");
  const [filter, setFilter] = useState<Filter>("all");
  const [search, setSearch] = useState("");
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    let cancelled = false;
    setData(null);
    setError("");
    api<StaffReport>(`/faceid/oqituvchi-davomat?date=${date}`)
      .then((j) => { if (!cancelled) setData(j); })
      .catch((e: Error) => { if (!cancelled) setError(e.message); });
    return () => { cancelled = true; };
  }, [date]);

  const shown = useMemo(() => {
    const q = search.trim().toLowerCase();
    return (data?.staff ?? []).filter((p) => MATCH[filter](p) && (!q || p.full_name.toLowerCase().includes(q)));
  }, [data, filter, search]);

  const download = async () => {
    setSaving(true);
    try {
      await downloadDayReport(date, "staff");
    } catch (e) {
      toast({ variant: "destructive", title: "Yuklab bo'lmadi", description: (e as Error).message });
    } finally {
      setSaving(false);
    }
  };

  if (error) return <Xato matn={error} />;
  if (!data) return <Kutish />;

  const s = data.summary;
  const kataklar: Katak<Filter>[] = [
    ["all", "Jami", s.total], ["arrived", "Kelgan", s.arrived, "yashil"], ["late", "Kechikkan", s.late, "sariq"],
    ["absent", "Kelmagan", s.absent, "qizil"], ["excused", "Sababli", s.excused, "sariq"], ["yuzsiz", "Yuzi yo'q", s.total - s.enrolled, "kulrang"],
  ];
  return (
    <section className={KARTA}>
      <div className="space-y-3 p-4">
        <div className="flex min-h-11 items-center justify-between gap-3">
          <div className="min-w-0">
            <h2 className="text-lg font-bold leading-tight">Xodimlar</h2>
            <p className="text-sm tabular-nums text-muted-foreground"><span data-ru="Пришли">Keldi</span> <b className="text-foreground">{s.arrived}</b> / {s.total}</p>
          </div>
          <Button variant="outline" disabled={saving} onClick={() => void download()} className="h-11 shrink-0 rounded-xl">{saving ? <Loader2 className="mr-1.5 h-4 w-4 animate-spin" /> : <Download className="mr-1.5 h-4 w-4" />} Excel</Button>
        </div>
        {data.holiday && <HukmsizKun nom="Ta'til kuni" izoh="Kelmaganlar hisoblanmaydi." />}
        <Chiziq jami={s.total} bolaklar={[["yashil", s.arrived], ["sariq", s.excused], ["qizil", s.absent]]} />
        <Kataklar qator={kataklar} tanlangan={filter} tanla={(k) => setFilter(k)} />
      </div>
      <div className="border-t px-4 py-3"><Qidiruv qiymat={search} yoz={setSearch} /></div>
      <div className="flex gap-2 border-t bg-muted px-4 py-2 text-[13px] text-muted-foreground"><span className="flex-1">Xodim</span><span className="w-12 text-center" data-ru="Приход">Keldi</span><span className="w-12 text-center" data-ru="Уход">Ketdi</span></div>
      <ul className="divide-y border-t">
        {shown.map((p) => {
          const [nom, rang] = badge(p);
          return (
            <li key={p.login} className="flex min-h-14 items-center gap-2 px-4 py-2">
              <div className="min-w-0 flex-1">
              <p className="break-words font-medium leading-snug">{p.full_name}</p>
              <p className="mt-0.5 flex flex-wrap items-center gap-x-2.5 text-[13px]">
                <Holat nom={nom} rang={rang} />
                {p.arrived_time && p.left_early && !p.excused && <Holat nom="Erta ketdi" rang="qizil" />}
                <span className="text-muted-foreground">{ROLE_LABELS[p.role] ?? p.role}</span>
                {p.shift > 0 && <span className="text-muted-foreground">{`${p.shift}-smena`}</span>}
                {p.excuse_reason && <span className="text-muted-foreground">{p.excuse_reason}</span>}
              </p>
              <Otishlar l={p.otishlar} />
              </div>
              <VaqtUstuni vaqt={p.arrived_time} rang={p.status === "late" ? "sariq" : "yashil"} />
              <VaqtUstuni vaqt={p.left_time} rang={p.left_early && !p.excused ? "qizil" : undefined} />
            </li>
          );
        })}
      </ul>
      {shown.length === 0 && <p className="px-4 py-8 text-center text-sm text-muted-foreground">Xodim topilmadi</p>}
    </section>
  );
}
