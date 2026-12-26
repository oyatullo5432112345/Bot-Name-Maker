// Face ID — o'quvchi profili: davomat tarixi (arxivdan). Kun / hafta / oy / yil / hammasi.
import { useEffect, useMemo, useState } from "react";
import { Link } from "wouter";
import { ArrowLeft } from "lucide-react";
import { api } from "@/lib/face";
import { addDays, uzDayText, uzToday } from "@/lib/uz-date";
import { Chiziq, Holat, KARTA, Kataklar, Kutish, Otishlar, Xato, type Otish, type Rang } from "./report-parts";

interface ProfileRow {
  date: string;
  arrived_time: string | null;
  left_time: string | null;
  status: string;
  left_early: boolean;
  no_exit: boolean;
  excused: boolean;
  excuse_reason: string;
  excused_by: string;
  otishlar: Otish[];
}
interface ProfileResponse {
  login: string;
  full_name: string;
  class_name: string;
  from: string;
  to: string;
  summary: { days: number; arrived: number; late: number; left_early: number; excused_absent: number; unexcused_absent: number; hours_missed: number; hours_excused: number; hours_unexcused: number };
  rows: ProfileRow[];
}

const PERIOD_DAYS = { kun: 1, hafta: 7, oy: 30, yil: 365 };

function rangeFor(preset: keyof typeof PERIOD_DAYS | "hammasi"): { from: string; to: string } {
  const to = uzToday();
  return { from: preset === "hammasi" ? "2000-01-01" : addDays(to, 1 - PERIOD_DAYS[preset]), to };
}

/** Bir kunning holati; kech kelib, erta ketgan bo'lsa ikkalasi ham yoziladi */
function kunHolati(r: ProfileRow): [string, Rang][] {
  if (!r.arrived_time) return [r.excused ? ["Sababli", "sariq"] : ["Sababsiz", "qizil"]];
  const out: [string, Rang][] = [r.status === "late" ? ["Kech keldi", "sariq"] : ["Keldi", "yashil"]];
  if (r.left_early) out.push(r.excused ? ["Ruxsat bilan ketdi", "kulrang"] : ["Erta ketdi", "qizil"]);
  else if (r.no_exit) out.push(["Chiqishi belgilanmagan", "kulrang"]);
  return out;
}

export default function FaceOquvchiPage() {
  const login = useMemo(() => new URLSearchParams(window.location.search).get("login") ?? "", []);
  const [preset, setPreset] = useState<"kun" | "hafta" | "oy" | "yil" | "hammasi">("oy");
  const [data, setData] = useState<ProfileResponse | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    if (!login) { setError("Kunlik hisobotdan o'quvchini tanlang"); return; }
    let cancelled = false;
    const { from, to } = rangeFor(preset);
    setLoading(true);
    setError("");
    api<ProfileResponse>(`/faceid/oquvchi?login=${encodeURIComponent(login)}&from=${from}&to=${to}`)
      .then((j) => { if (!cancelled) setData(j); })
      .catch((e: Error) => { if (!cancelled) { setData(null); setError(e.message); } })
      .finally(() => { if (!cancelled) setLoading(false); });
    return () => { cancelled = true; };
  }, [login, preset]);

  const s = data?.summary;
  const presets: { k: "kun" | "hafta" | "oy" | "yil" | "hammasi"; label: string }[] = [
    { k: "kun", label: "Kun" }, { k: "hafta", label: "Hafta" }, { k: "oy", label: "Oy" },
    { k: "yil", label: "Yil" }, { k: "hammasi", label: "Hammasi" },
  ];

  const buYil = uzToday().slice(0, 4);

  return (
    <div className="mx-auto max-w-3xl space-y-4">
      <header className="flex items-center gap-2">
        <Link href="/faceid/hisobot" aria-label="Kunlik hisobotga qaytish" className="orqaga-havola -ml-2 flex h-11 w-11 shrink-0 items-center justify-center rounded-xl hover:bg-muted"><ArrowLeft className="h-5 w-5" /></Link>
        <div className="min-w-0">
          <h1 className="break-words text-xl font-extrabold leading-tight tracking-tight sm:text-2xl">{data?.full_name ?? "O'quvchi davomati"}</h1>
          {data && <p className="text-sm text-muted-foreground">{data.class_name}</p>}
        </div>
      </header>

      <div className="flex gap-1 rounded-xl bg-muted p-1">
        {presets.map((p) => <button key={p.k} type="button" aria-pressed={preset === p.k} onClick={() => setPreset(p.k)} className={`h-10 flex-auto rounded-lg px-1.5 text-sm font-semibold transition-colors ${preset === p.k ? "bg-background shadow-sm" : "text-muted-foreground"}`}>{p.label}</button>)}
      </div>

      {loading && <Kutish />}
      {!loading && error && <Xato matn={error} />}

      {!loading && data && s && (
        <>
          <section className={`${KARTA} space-y-3 p-4`}>
            <p className="text-sm tabular-nums text-muted-foreground"><span data-ru="Пришли">Keldi</span> <b className="text-lg text-foreground">{s.arrived}</b> / {s.days} <span>kun</span></p>
            <Chiziq jami={s.days} bolaklar={[["yashil", s.arrived], ["sariq", s.excused_absent], ["qizil", s.unexcused_absent]]} />
            <Kataklar qator={[["sababsiz", "Sababsiz", s.unexcused_absent, "qizil"], ["sababli", "Sababli", s.excused_absent, "sariq"], ["kech", "Kechikkan", s.late, "sariq"]]} />
            {(s.hours_missed > 0 || s.left_early > 0) && <p className="border-t pt-3 text-sm">{`Qoldirilgan dars: ${s.hours_missed} soat`}{s.hours_missed > 0 && <span className="block text-muted-foreground">{`Sababli ${s.hours_excused}, sababsiz ${s.hours_unexcused}`}</span>}{s.left_early > 0 && <span className="block text-muted-foreground">{`Erta ketgan: ${s.left_early} marta`}</span>}</p>}
          </section>

          <section className={KARTA}>
            <h2 className="px-4 py-3 font-bold">Kunlar bo'yicha</h2>
            <ul className="divide-y border-t">
              {data.rows.map((r) => (
                <li key={r.date} className="px-4 py-2.5">
                  <div className="flex items-baseline justify-between gap-3">
                    <span className="font-medium">{uzDayText(r.date)}{r.date.slice(0, 4) !== buYil && ` ${r.date.slice(0, 4)}`}</span>
                    {r.arrived_time && <span className="shrink-0 text-sm tabular-nums text-muted-foreground">{r.arrived_time}{r.left_time && ` – ${r.left_time}`}</span>}
                  </div>
                  <p className="mt-0.5 flex flex-wrap items-center gap-x-2.5 text-[13px]">
                    {kunHolati(r).map(([nom, rang]) => <Holat key={nom} nom={nom} rang={rang} />)}
                    {r.excuse_reason && <span className="text-muted-foreground">{r.excuse_reason}{r.excused_by && ` (${r.excused_by})`}</span>}
                  </p>
                  <Otishlar l={r.otishlar} />
                </li>
              ))}
            </ul>
            {data.rows.length === 0 && <p className="border-t px-4 py-8 text-center text-sm text-muted-foreground">Bu davrda yozuv yo'q</p>}
          </section>
        </>
      )}
    </div>
  );
}
