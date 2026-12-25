// O'quv markazi xodimi sahifasi (kalitli havola, hisob kerak emas): Keldi va Ketdi. Pastida dasturchi uchun yo'riqnoma.
import { useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { GraduationCap, Loader2, Undo2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { TilTanlash } from "@/components/til-tanlash";
import { toast } from "@/hooks/use-toast";
import { API_BASE } from "@/lib/face";
import { HOLAT, type KursHolati } from "./shared";

interface Oquvchi { kod: string; ism: string; sinf: string; fan: string; kunlar: number[]; boshlanish: string; tugash: string; keldi: string | null; ketdi: string | null; holat: KursHolati }
const JOY = "talim_markaz_kalit";
function kalitOl(): string {
  const yangi = window.location.hash.slice(1);
  try {
    if (/^[\w-]{20,100}$/.test(yangi)) { localStorage.setItem(JOY, yangi); window.history.replaceState(null, "", window.location.pathname); return yangi; }
    return localStorage.getItem(JOY) ?? "";
  } catch { return yangi; }
}
class Yaroqsiz extends Error {}

export default function MarkazPanel() {
  const qc = useQueryClient();
  const [kalit] = useState(kalitOl);
  const [qidiruv, setQidiruv] = useState("");
  const [band, setBand] = useState("");
  const sorov = async <T,>(yol: string, body?: object): Promise<T> => {
    const r = await fetch(`${API_BASE}/markaz/${yol}`, { method: body ? "POST" : "GET", headers: { Authorization: `Bearer ${kalit}`, "Content-Type": "application/json" }, body: body && JSON.stringify(body), cache: "no-store" });
    const j = (await r.json().catch(() => null)) as (T & { error?: string }) | null;
    if (r.status === 401) throw new Yaroqsiz("Havola ishlamaydi. Yangisini Ta'lim platformasi adminidan so'rang.");
    if (!r.ok || !j) throw new Error(j?.error ?? "Internetni tekshirib, qayta urinib ko'ring");
    return j;
  };
  const { data, error } = useQuery<{ markaz: string; oquvchilar: Oquvchi[] }, Error>({ queryKey: ["markaz-panel", kalit], enabled: !!kalit, queryFn: () => sorov("oquvchilar"), refetchInterval: 30_000, retry: (n, e) => !(e instanceof Yaroqsiz) && n < 2 });

  async function belgila(o: Oquvchi, tur: "keldi" | "ketdi" | "bekor") {
    setBand(o.kod);
    try { await sorov("hodisa", { kod: o.kod, tur }); await qc.invalidateQueries({ queryKey: ["markaz-panel"] }); }
    catch (e) { toast({ variant: "destructive", title: (e as Error).message }); }
    setBand("");
  }
  const s = qidiruv.trim().toLowerCase();
  const tartib = (o: Oquvchi) => (o.keldi && !o.ketdi ? 0 : o.holat === "dars yo'q" ? 3 : o.ketdi ? 2 : 1);
  const list = data?.oquvchilar.filter((o) => !s || o.ism.toLowerCase().includes(s) || o.kod.includes(s)).sort((a, b) => tartib(a) - tartib(b)) ?? [];

  return (
    <main className="min-h-dvh bg-background pb-12 text-foreground">
      <div className="mx-auto max-w-2xl space-y-4 p-4">
        <header className="flex items-center gap-3 rounded-3xl bg-gradient-to-br from-blue-900 to-blue-700 p-5 text-white">
          <GraduationCap className="h-10 w-10 shrink-0" /><div className="min-w-0"><h1 className="break-words text-xl font-extrabold leading-tight">{data?.markaz ?? "O'quv markazlari uchun"}</h1><p className="text-sm text-white/85">Ta'lim platformasi, keldi-ketdi</p></div>
        </header>
        {!kalit ? <p className="rounded-2xl border bg-card p-4">Bu sahifa kalitli havola bilan ochiladi. Havolani Ta'lim platformasi admini beradi.</p>
          : error && !data ? <p role="alert" className="rounded-2xl border bg-card p-4">{error.message}</p>
            : !data ? <Loader2 className="mx-auto my-12 h-7 w-7 animate-spin text-primary" /> : (
              <>
                {data.oquvchilar.length > 6 && <Input className="h-12" type="search" aria-label="Ism yoki kod" placeholder="Ism yoki kod" value={qidiruv} onChange={(e) => setQidiruv(e.target.value)} />}
                {!list.length ? <p className="rounded-2xl border border-dashed p-6 text-center text-muted-foreground">{s ? "Topilmadi" : "Hali o'quvchi yo'q. Ota-ona kursni qo'shsa, shu yerda chiqadi."}</p> : (
                  <ul className="divide-y rounded-2xl border bg-card">
                    {list.map((o) => (
                      <li key={o.kod} className="space-y-2 p-4">
                        <div className="flex items-start justify-between gap-3">
                          <div className="min-w-0"><b className="block break-words font-semibold">{o.ism}</b><span className="text-sm text-muted-foreground">{o.sinf}, {o.fan}, {o.boshlanish}–{o.tugash}</span></div>
                          <span className={`shrink-0 text-right text-sm font-semibold ${HOLAT[o.holat].rang}`}>{HOLAT[o.holat].nom}<span className="block font-normal tabular-nums text-muted-foreground">{[o.keldi, o.ketdi].filter(Boolean).join(" – ")}</span></span>
                        </div>
                        <div className="flex gap-2">
                          {!o.ketdi && <Button className="h-12 flex-1 text-base" variant={o.keldi ? "outline" : "default"} disabled={!!band} onClick={() => void belgila(o, o.keldi ? "ketdi" : "keldi")}>{band === o.kod && <Loader2 className="h-4 w-4 animate-spin" />}{o.keldi ? "Ketdi" : "Keldi"}</Button>}
                          {o.keldi && <Button variant="ghost" className="h-12 text-muted-foreground" disabled={!!band} onClick={() => void belgila(o, "bekor")}><Undo2 className="h-4 w-4" /> Qaytarish</Button>}
                        </div>
                      </li>
                    ))}
                  </ul>
                )}
              </>
            )}
        <Yoriqnoma />
        <TilTanlash />
      </div>
    </main>
  );
}

function Yoriqnoma() {
  const Kod = ({ children }: { children: string }) => <pre className="overflow-x-auto rounded-xl bg-slate-950 p-3 text-xs leading-relaxed text-slate-100" translate="no"><code>{children}</code></pre>;
  const manzil = `${window.location.origin}/api/markaz`;
  return (
    <details className="rounded-2xl border bg-card p-4">
      <summary className="min-h-8 cursor-pointer font-semibold">Platformangizni ulash (dasturchi uchun)</summary>
      <div className="mt-3 space-y-3 text-sm leading-relaxed">
        <p>Markazda o'z platformasi bo'lsa, u keldi-ketdini o'zi yuboradi va xodim hech narsa bosmaydi. Kalitni Ta'lim platformasi admini beradi.</p>
        <p>1. O'quvchilar ro'yxati. O'quvchini 6 xonali kod bilan o'z bazangizga bog'laysiz.</p>
        <Kod>{`GET ${manzil}/oquvchilar\nAuthorization: Bearer KALIT`}</Kod>
        <p>2. Keldi yoki ketdi. Vaqt yozilmasa, hozirgi vaqt olinadi. Dars boshqa vaqtda tugasa, "tugash" qo'shiladi.</p>
        <Kod>{`POST ${manzil}/hodisa\nAuthorization: Bearer KALIT\nContent-Type: application/json\n\n{\n  "kod": "482913",\n  "tur": "keldi",\n  "vaqt": "2027-01-15T14:02:00+05:00",\n  "tugash": "15:30"\n}`}</Kod>
        <p>"tur" qiymatlari: keldi, ketdi, bekor. Bir nechtasini "hodisalar" ro'yxatida birga yuborish mumkin, ko'pi bilan 500 ta. Bir xil hodisa qayta kelsa, ikkinchi marta yozilmaydi.</p>
      </div>
    </details>
  );
}
