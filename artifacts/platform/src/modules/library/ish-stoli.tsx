// Kutubxonachi ish stoli: kelgan arizalar, o'quvchilar qo'lidagi kitoblar va hisobotlar
import { useCallback, useEffect, useState } from "react";
import { Building2, CheckCircle2, ChevronRight, History, Loader2, MessageSquare, RotateCcw, Trophy, type LucideIcon } from "lucide-react";
import { BoshRasm } from "@/components/bolim-sarlavha";
import { AmalMenyu } from "@/components/royxat";
import { api } from "@/lib/face";
import { Muddat, useAmal } from "./book-actions";
import { ASOSIY, Muqova, ODDIY, Pending, localTime, qolganKun, sana } from "./library-shared";

interface Qator { id: string; book_id: string; student_name: string; class_name: string; vaqt: string; maktab: string | null; oquvchi_maktabi: string | null; title: string; author: string; cover_url: string }
export interface Stol { arizalar: Qator[]; qolda: Qator[] }

/** Har 30 soniyada yangilanadi: yangi ariza sahifani yangilamasdan chiqadi */
export function useStol(yoq: boolean) {
  const [stol, setStol] = useState<Stol | null>(null);
  const [xato, setXato] = useState("");
  const yangila = useCallback(async () => {
    try { setStol(await api<Stol>("/elib/arizalar")); setXato(""); } catch (e) { setXato((e as Error).message); }
  }, []);
  useEffect(() => {
    if (yoq) return;
    void yangila();
    const t = setInterval(() => { if (!document.hidden) void yangila(); }, 30_000);
    return () => clearInterval(t);
  }, [yoq, yangila]);
  return { stol, xato, yangila };
}

function Kitobli({ q, admin, children, menyu }: { q: Qator; admin: boolean; children: React.ReactNode; menyu?: React.ReactNode }) {
  return (
    <li className="min-w-0 space-y-3 rounded-2xl border bg-card p-3 shadow-sm">
      <div className="flex items-start gap-3">
        <Muqova nom={q.title} url={q.cover_url} kichik />
        <div className="min-w-0 flex-1">
          <p className="break-words font-bold leading-snug">{q.student_name || "O'quvchi"}</p>
          <p className="text-sm text-muted-foreground">{[q.class_name, q.oquvchi_maktabi].filter(Boolean).join(", ")}</p>
          <p className="mt-1 break-words text-sm font-medium">{q.title}</p>
          {admin && q.maktab && <p className="text-sm text-muted-foreground">{q.maktab}</p>}
        </div>
        {menyu}
      </div>
      {children}
    </li>
  );
}

const TOR = "grid grid-cols-1 gap-2.5 md:grid-cols-2 xl:grid-cols-3";

export function IshStoli({ stol, xato, yangila, admin, onOyna }: { stol: Stol | null; xato: string; yangila: () => Promise<void>; admin: boolean; onOyna: (o: "leaderboard" | "readers" | "overview" | "inbox") => void }) {
  const { busy, amal } = useAmal(yangila);
  if (!stol) return <Pending error={xato} />;
  const kech = stol.qolda.filter((q) => qolganKun(q.vaqt) < 0).length;
  const hisobot: [string, LucideIcon, Parameters<typeof onOyna>[0]][] = [
    ["Kim nima o'qigan", History, "readers"], ["Maktablar kesimi", Building2, "overview"], ["O'quvchilar xabarlari", MessageSquare, "inbox"], ["Kitobxonlar bellashuvi", Trophy, "leaderboard"],
  ];
  return (
    <div className="space-y-6">
      <section className="space-y-3">
        <h2 className="text-lg font-bold">{`Arizalar: ${stol.arizalar.length} ta`}</h2>
        {stol.arizalar.length === 0
          ? <div className="rounded-2xl border bg-card px-4 py-6 text-center text-sm text-muted-foreground">{stol.qolda.length === 0 && <BoshRasm rasm="kutubxona" />} Yangi ariza yo'q. O'quvchi ariza bersa, shu yerda chiqadi.</div>
          : (
            <ul className={TOR}>
              {stol.arizalar.map((q) => (
                <Kitobli key={q.id} q={q} admin={admin}>
                  <div className="flex gap-2">
                    <button onClick={() => void amal(q.id, `/elib/ariza/${q.id}/javob`, "POST", { holat: "berildi" }, { title: "Kitob berildi", description: q.student_name })} disabled={!!busy} className={`${ASOSIY} flex-1`}>
                      {busy === q.id ? <Loader2 className="h-4 w-4 animate-spin" /> : <CheckCircle2 className="h-4 w-4" />} Berdim
                    </button>
                    <button onClick={() => void amal(q.id, `/elib/ariza/${q.id}/javob`, "POST", { holat: "rad" }, { title: "Ariza rad etildi" })} disabled={!!busy} className={ODDIY}>Rad etish</button>
                  </div>
                  <p className="text-xs text-muted-foreground">{`${sana(q.vaqt)}, ${localTime(q.vaqt).slice(11)}`}</p>
                </Kitobli>
              ))}
            </ul>
          )}
      </section>

      {stol.qolda.length > 0 && (
        <section className="space-y-3">
          <h2 className="text-lg font-bold">{`O'quvchilarda: ${stol.qolda.length} ta`}{kech > 0 && <span className="ml-2 text-sm font-semibold text-red-600 dark:text-red-400">{`${kech} tasi kechikkan`}</span>}</h2>
          <ul className={TOR}>
            {stol.qolda.map((q) => (
              <Kitobli key={q.id} q={q} admin={admin}
                menyu={<AmalMenyu kim={q.student_name} amallar={[{ nom: "Muddatni uzaytirish", icon: History, bajar: () => void amal(q.id, `/elib/qolda/${q.id}`, "POST", { amal: "uzaytir" }, { title: "Muddat uzaytirildi" }) }]} />}>
                <Muddat muddat={q.vaqt} />
                <button onClick={() => void amal(q.id, `/elib/qolda/${q.id}`, "POST", { amal: "qaytdi" }, { title: "Kitob qabul qilindi", description: q.title })} disabled={!!busy} className={`${ODDIY} w-full`}>
                  {busy === q.id ? <Loader2 className="h-4 w-4 animate-spin" /> : <RotateCcw className="h-4 w-4 text-primary" />} Qaytarib oldim
                </button>
              </Kitobli>
            ))}
          </ul>
        </section>
      )}

      <section className="space-y-3">
        <h2 className="text-lg font-bold">Hisobotlar</h2>
        <div className="divide-y overflow-hidden rounded-2xl border bg-card">
          {hisobot.map(([nom, Icon, oyna]) => (
            <button key={oyna} onClick={() => onOyna(oyna)} className="flex min-h-12 w-full items-center gap-3 px-4 text-left text-sm font-semibold hover:bg-muted/50"><Icon className="h-5 w-5 text-primary" /> <span className="flex-1">{nom}</span> <ChevronRight className="h-4 w-4 text-muted-foreground" /></button>
          ))}
        </div>
      </section>
    </div>
  );
}
