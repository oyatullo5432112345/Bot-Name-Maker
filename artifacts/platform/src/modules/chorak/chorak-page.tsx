// Chorak hisoboti: sinfning baho va davomati. Excel yuklanadi yoki varaq chop etiladi (PDF qilib saqlash ham shu oynada).
import { faylSaqla } from "@/lib/fayl-saqla";
import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { FileSpreadsheet, Loader2, Printer } from "lucide-react";
import { BolimSarlavha } from "@/components/bolim-sarlavha";
import { Tanlov } from "@/components/forma";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { useToast } from "@/hooks/use-toast";
import { API_BASE, api, authHeaders } from "@/lib/face";
import { useAuth } from "@/lib/use-auth";
import { addDays, uzToday } from "@/lib/uz-date";
import { PrintSheet } from "@/modules/auth/print-sheet";
import { qoldirganMatni } from "@/modules/mezon/fan-natija";
import { ClassPick } from "@/modules/students/class-pick";

interface Qator { ism: string; fanlar: Record<string, number>; ortacha: number | null; keldi: number; kech: number; sababli: number; sababsiz: number; soat: number; tavsiya?: Record<string, number>; jurnal?: { sababsiz: number; sababli: number; kech: number; boshqa: number } }
interface Hisobot { maktab: string; sinf: string; from: string; to: string; fanlar: string[]; baholar_soni: number; oquvchilar: Qator[]; mezon?: number }

const nuqta = (d: string) => d.split("-").reverse().join(".");
const son = (n: number | null | undefined) => (n == null ? "" : n.toFixed(1));
const ball = (h: Hisobot, q: Qator, f: string) => (h.mezon ? `${q.fanlar[f] ?? ""}${q.tavsiya?.[f] ? ` (${q.tavsiya[f]})` : ""}` : son(q.fanlar[f]));

export default function ChorakSahifa() {
  const { user } = useAuth();
  const { toast } = useToast();
  const rahbar = ["sinf_rahbari", "boshlangich_oqituvchi"].includes(user?.role ?? "");
  const bugun = uzToday();
  const [sinf, setSinf] = useState("");
  const [davr, setDavr] = useState<"chorak" | "oy" | "boshqa">("chorak");
  const [oraliq, setOraliq] = useState({ from: addDays(bugun, -60), to: bugun });
  const [yuklanyapti, setYuklanyapti] = useState(false);

  const sorov = new URLSearchParams();
  if (!rahbar) sorov.set("class_name", sinf);
  if (davr === "oy") { sorov.set("from", `${bugun.slice(0, 7)}-01`); sorov.set("to", bugun); }
  if (davr === "boshqa") { sorov.set("from", oraliq.from); sorov.set("to", oraliq.to); }
  const { data, isFetching, error } = useQuery<Hisobot, Error>({
    queryKey: ["chorak", sorov.toString()], queryFn: () => api(`/chorak-hisoboti?${sorov}`),
    enabled: rahbar || !!sinf, retry: false, staleTime: 60_000,
  });
  const h = error ? undefined : data;

  async function excel() {
    setYuklanyapti(true);
    try {
      const r = await fetch(`${API_BASE}/chorak-hisoboti?${sorov}&format=xlsx`, { headers: authHeaders() });
      if (!r.ok) throw new Error(((await r.json().catch(() => null)) as { error?: string } | null)?.error ?? "Yuklab bo'lmadi");
      await faylSaqla(await r.blob(), `chorak_${h!.sinf}_${h!.from}_${h!.to}.xlsx`);
    } catch (e) { toast({ variant: "destructive", title: (e as Error).message }); } finally { setYuklanyapti(false); }
  }

  return (
  <div className="space-y-5 pb-12">
      <BolimSarlavha rasm="faollik" nom="Chorak hisoboti" izoh="Sinfning baholari va davomati bitta varaqda" />
      <div className="space-y-4 rounded-2xl border bg-card p-4">
        {!rahbar && <div className="space-y-1.5"><Label htmlFor="ch-sinf">Sinf</Label><ClassPick id="ch-sinf" value={sinf} onChange={setSinf} /></div>}
        <Tanlov nom="Davr" qiymat={davr} tanla={setDavr as (v: string) => void} variantlar={[["chorak", "Shu chorak"], ["oy", "Shu oy"], ["boshqa", "O'zim tanlayman"]]} />
        {davr === "boshqa" && (
          <div className="grid grid-cols-2 gap-3">
            {(["from", "to"] as const).map((k) => <div key={k} className="min-w-0"><Label htmlFor={`ch-${k}`}>{k === "from" ? "Boshlanishi" : "Tugashi"}</Label><Input id={`ch-${k}`} type="date" className="h-11 min-w-0 px-2" max={bugun} value={oraliq[k]} onChange={(e) => setOraliq({ ...oraliq, [k]: e.target.value })} /></div>)}
          </div>
        )}
      </div>

      {isFetching && !h && <Loader2 className="mx-auto h-7 w-7 animate-spin text-primary" />}
      {error && <p role="alert" className="text-destructive">{error.message}</p>}
      {h && (
        <>
          <div>
            <h2 className="text-xl font-bold">{h.sinf} sinf</h2>
            <p className="text-muted-foreground">{nuqta(h.from)} – {nuqta(h.to)}. {h.oquvchilar.length} o'quvchi, {h.baholar_soni} baho.</p>
            <div className="mt-3 grid grid-cols-2 gap-3">
              <Button className="h-12 text-base" disabled={yuklanyapti} onClick={() => void excel()}>{yuklanyapti ? <Loader2 className="h-5 w-5 animate-spin" /> : <FileSpreadsheet className="h-5 w-5" />} Excel</Button>
              <Button variant="outline" className="h-12 bg-card text-base" onClick={() => window.print()}><Printer className="h-5 w-5" /> PDF, chop</Button>
            </div>
          </div>
          {!h.baholar_soni && <p className="rounded-xl bg-amber-500/15 p-3">Bu davrda baho qo'yilmagan, hisobotda faqat davomat chiqadi.</p>}
          {!!h.mezon && h.baholar_soni > 0 && <p className="text-sm text-muted-foreground">{`${h.mezon}-chorak ballari, 100 ballik tizim. Qavsda chorak bahosi yoki tavsiya.`}</p>}
          <ul className="grid items-start gap-2.5 md:grid-cols-2 2xl:grid-cols-3">
            {h.oquvchilar.map((q, i) => (
              <li key={i} className="rounded-2xl border bg-card p-4">
                <div className="flex items-start justify-between gap-3"><h3 className="min-w-0 break-words font-semibold leading-snug">{q.ism}</h3>{q.ortacha !== null && <span className="shrink-0 text-xl font-bold tabular-nums" aria-label="O'rtacha baho">{son(q.ortacha)}</span>}</div>
                {(q.ortacha !== null || !!h.mezon) && <p className="mt-1 text-sm">{h.fanlar.filter((f) => q.fanlar[f] !== undefined).map((f) => `${f} ${ball(h, q, f)}`).join(", ")}</p>}
                <p className="mt-1 text-sm text-muted-foreground">
                  Keldi {q.keldi} kun{q.kech > 0 && ` (${q.kech} marta kech)`}, sababli {q.sababli}, {q.sababsiz > 0 ? <b className="font-semibold text-rose-700 dark:text-rose-300">sababsiz {q.sababsiz} kun{q.soat > 0 && `, ${q.soat} soat`}</b> : "sababsiz 0"}
                </p>
                {q.jurnal && qoldirganMatni(q.jurnal) && <p className="mt-1 text-sm text-muted-foreground"><span>eMaktab, qoldirgan darslari:</span> <span>{qoldirganMatni(q.jurnal)}</span></p>}
              </li>
            ))}
          </ul>
          <Varaq h={h} />
        </>
      )}
    </div>
  );
}

function Varaq({ h }: { h: Hisobot }) {
  const tik = h.fanlar.length > 5; // fan ko'p bo'lsa ustun nomi tik yoziladi, varaqqa sig'sin
  const sar = "border border-black/60 px-1 py-1 align-bottom font-semibold", kat = "border border-black/60 px-1 py-0.5 text-center tabular-nums";
  const Nom = ({ children }: { children: string }) => <span className={tik ? "inline-block max-h-32 [writing-mode:vertical-rl] rotate-180" : ""}>{children}</span>;
  return (
    <PrintSheet>
      <h1 className="text-center text-lg font-bold">{h.maktab}, {h.sinf} sinf: chorak hisoboti</h1>
      <p className="mb-3 text-center text-sm">{nuqta(h.from)} – {nuqta(h.to)}</p>
      <table className="w-full border-collapse text-[11px] leading-tight">
        <thead><tr>
          <th className={sar}>#</th><th className={`${sar} text-left`}>F.I.O</th>
          {h.fanlar.map((f) => <th key={f} className={sar}><Nom>{f}</Nom></th>)}
          {h.fanlar.length > 0 && <th className={sar}><Nom>O'rtacha</Nom></th>}
          {["Keldi (kun)", "Kech", "Sababli", "Sababsiz", "Sababsiz soat"].map((n) => <th key={n} className={sar}><Nom>{n}</Nom></th>)}
        </tr></thead>
        <tbody>
          {h.oquvchilar.map((q, i) => (
            <tr key={i}>
              <td className={kat}>{i + 1}</td><td className="border border-black/60 px-1 py-0.5">{q.ism}</td>
              {h.fanlar.map((f) => <td key={f} className={kat}>{ball(h, q, f)}</td>)}
              {h.fanlar.length > 0 && <td className={`${kat} font-bold`}>{son(q.ortacha)}</td>}
              {[q.keldi, q.kech, q.sababli, q.sababsiz, q.soat].map((n, k) => <td key={k} className={kat}>{n}</td>)}
            </tr>
          ))}
        </tbody>
      </table>
      <p className="mt-2 text-[11px]">{h.mezon ? `Ballar: ${h.mezon}-chorak, 100 ballik tizim (BSB va CHSB). Qavsda chorak bahosi yoki tavsiya. Chorak bahosini o'qituvchi belgilaydi.` : "Baholar: fan bo'yicha qo'yilgan baholarning o'rtachasi. Chorak bahosini o'qituvchi belgilaydi."}</p>
      <p className="mt-8 text-sm">Sinf rahbari: ______________________</p>
    </PrintSheet>
  );
}
