// Do'kon: ramka, fon, belgi va Pro. Tanlangan bezak avval o'z suratida ko'rinadi, keyin olinadi yoki taqiladi.
import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Check, Loader2, TrendingUp } from "lucide-react";
import { bolimRasmi } from "@/components/bolim-sarlavha";
import { useToast } from "@/hooks/use-toast";
import { api } from "@/lib/face";
import { useRasmlar } from "@/lib/rasmlar";
import { useAuth } from "@/lib/use-auth";
import { cn } from "@/lib/utils";
import { NOMLAR, ProBelgi, RamkaRasmi, backgroundStyle, frameStyle, rasmliFon, type Look } from "./player-look";

interface Tur { id: string; narx: number; bor: boolean }
interface Item { id: string; name: string; cost: number; hint: string; options: Tur[]; current: string | null }
interface ProHolat { zaxira: number; oxiri: string | null; qoldi: number; oylik: number; pullik: boolean; rejalar: { kun: number; tanga: number }[] }
interface Dokon { balans: number; items: Item[]; pro: ProHolat }

const sana = (iso: string) => new Date(iso).toLocaleDateString("ru-RU", { timeZone: "Asia/Tashkent", day: "2-digit", month: "2-digit" });
const YOQ = "yoq";
const Tanga = ({ n, className = "" }: { n: number; className?: string }) => (
  <span className={cn("inline-flex items-center gap-1 font-bold tabular-nums", className)}><img src={bolimRasmi("tanga")} alt="tanga" className="h-5 w-5 object-contain" />{n}</span>
);

export function CoinShop() {
  const { toast } = useToast();
  const qc = useQueryClient();
  const { user } = useAuth();
  const { men } = useRasmlar();
  const [tab, setTab] = useState("profile_frame");
  const [tanlov, setTanlov] = useState<Record<string, string>>({});
  const { data, error } = useQuery<Dokon>({ queryKey: ["tanga-shop"], queryFn: () => api("/tanga/shop") });
  const amal = useMutation({
    mutationFn: ({ yol, ...body }: { yol: "shop/buy" | "shop/taq" | "pro"; item_id?: string; option?: string; kun?: number }) =>
      api<{ message: string }>(`/tanga/${yol}`, { method: "POST", body: JSON.stringify(body) }),
    onSuccess: (d) => {
      toast({ title: "✅ " + d.message });
      setTanlov({});
      for (const key of ["tanga-shop", "tanga-my", "tanga-layout", "tanga-leaderboard", "maktab-holati", "tolov"]) void qc.invalidateQueries({ queryKey: [key] });
    },
    onError: (e: Error) => toast({ title: "❌ " + e.message, variant: "destructive" }),
  });

  if (error) return <p className="rounded-2xl border bg-card p-6 text-center text-muted-foreground">{error.message}</p>;
  if (!data) return <div className="flex justify-center py-16"><Loader2 className="h-8 w-8 animate-spin text-primary" /></div>;

  const bezaklar = data.items.filter((i) => i.options.length), boost = data.items.find((i) => i.id === "reyting_boost");
  const item = bezaklar.find((i) => i.id === tab) ?? bezaklar[0]!;
  const hozir = (id: string) => tanlov[id] ?? bezaklar.find((i) => i.id === id)?.current ?? null;
  const tanlangan = item.options.find((o) => o.id === hozir(item.id)), taqilgan = !!tanlangan && tanlangan.id === item.current;
  const yetmaydi = tanlangan && !tanlangan.bor ? Math.max(0, tanlangan.narx - data.balans) : 0;
  const look: Look = { frame: hozir("profile_frame"), bg: hozir("profile_bg"), emoji: hozir("emoji_badge"), boost_until: null };
  const sinov = Object.entries(tanlov).some(([id, v]) => v !== bezaklar.find((i) => i.id === id)?.current);

  return (
    <div className="space-y-4">
      <section className="rounded-2xl border bg-card p-4">
        <div className="flex items-center justify-between gap-3"><h2 className="font-semibold">{sinov ? "Sizda shunday ko'rinadi" : "Hozirgi ko'rinishingiz"}</h2><Tanga n={data.balans} className="text-lg text-amber-600 dark:text-amber-400" /></div>
        <div className={cn("mt-3 flex min-h-28 items-center gap-6 rounded-2xl bg-muted px-7 py-5", rasmliFon(look.bg) && "dark")} style={backgroundStyle(look.bg)}>
          <span className="relative grid h-16 w-16 shrink-0 place-items-center rounded-full bg-[#2b77e0] text-2xl font-bold text-white" style={frameStyle(look.frame)}>
            {men ? <img src={men} alt="" className="h-full w-full rounded-full object-cover" /> : user?.full_name?.trim()[0]?.toUpperCase()}
            <RamkaRasmi frame={look.frame} />
          </span>
          <span className="min-w-0"><b className="block break-words text-lg leading-tight">{user?.full_name} {look.emoji} {(data.pro.zaxira > 0 || data.pro.oxiri) && <ProBelgi />}</b><span className="text-sm opacity-80">{user?.class_name} sinf</span></span>
        </div>

        <div role="group" aria-label="Bezak turi" className="mt-4 grid grid-cols-3 gap-2">
          {bezaklar.map((i) => (
            <button key={i.id} type="button" aria-pressed={i.id === item.id} onClick={() => setTab(i.id)}
              className={cn("min-h-11 rounded-xl border text-sm font-semibold", i.id === item.id ? "border-primary bg-primary text-primary-foreground" : "border-border")}>{i.name}</button>
          ))}
        </div>
        <div className={cn("mt-3 grid gap-2", item.id === "profile_bg" ? "grid-cols-2 sm:grid-cols-3" : item.id === "emoji_badge" ? "grid-cols-4" : "grid-cols-3 sm:grid-cols-5")}>
          {item.options.map((o) => (
            <button key={o.id} type="button" aria-pressed={o.id === tanlangan?.id} aria-label={NOMLAR[o.id] ?? o.id} onClick={() => setTanlov((t) => ({ ...t, [item.id]: o.id }))}
              className={cn("flex min-w-0 flex-col items-center gap-1.5 rounded-xl border-2 p-2 transition active:scale-[.97]", o.id === tanlangan?.id ? "border-amber-500 bg-amber-500/10" : "border-border")}>
              {item.id === "profile_frame" && <span className="my-3 grid h-11 w-11 place-items-center"><span className="relative block h-11 w-11 rounded-full bg-[linear-gradient(150deg,#7c93b8,#3b4c6b)]" style={frameStyle(o.id)}><RamkaRasmi frame={o.id} /></span></span>}
              {item.id === "profile_bg" && <span className="block h-14 w-full rounded-lg bg-muted bg-cover bg-center" style={rasmliFon(o.id) ? { ...backgroundStyle(o.id), backgroundImage: backgroundStyle(o.id).backgroundImage?.replace(/^.*(url\()/, "$1") } : backgroundStyle(o.id)} />}
              {item.id === "emoji_badge" ? <span className="py-1 text-3xl leading-none">{o.id}</span> : <span className="w-full truncate text-center text-sm font-medium">{NOMLAR[o.id] ?? o.id}</span>}
              {o.bor ? <span className="inline-flex h-5 items-center gap-1 text-xs font-semibold text-emerald-700 dark:text-emerald-300"><Check className="h-3.5 w-3.5" />{o.id === item.current ? "Taqilgan" : "Sizda"}</span> : <Tanga n={o.narx} className="text-sm text-amber-600 dark:text-amber-400" />}
            </button>
          ))}
        </div>
        {tanlangan && (
          <button type="button" disabled={amal.isPending || yetmaydi > 0}
            onClick={() => amal.mutate(taqilgan ? { yol: "shop/taq", item_id: item.id, option: YOQ } : { yol: tanlangan.bor ? "shop/taq" : "shop/buy", item_id: item.id, option: tanlangan.id })}
            className={cn("mt-3 flex min-h-12 w-full items-center justify-center gap-2 rounded-xl px-3 font-bold disabled:opacity-60", taqilgan ? "border border-border" : "bg-amber-400 text-slate-950")}>
            {amal.isPending && <Loader2 className="h-5 w-5 animate-spin" />}
            {taqilgan ? "Yechish" : tanlangan.bor ? "Taqish" : yetmaydi ? `Yana ${yetmaydi} tanga kerak` : `${tanlangan.narx} tangaga olish`}
          </button>
        )}
        <p className="mt-2 text-sm text-muted-foreground">Olingan bezak doim sizda qoladi: xohlagan payt taqasiz yoki yechasiz.</p>
      </section>

      <Pro p={data.pro} balans={data.balans} band={amal.isPending} ol={(kun) => amal.mutate({ yol: "pro", kun })} />

      {boost && (
        <section className="flex items-center gap-3 rounded-2xl border bg-card p-4">
          <TrendingUp className="h-7 w-7 shrink-0 text-emerald-600 dark:text-emerald-400" />
          <div className="min-w-0 flex-1"><h2 className="font-semibold leading-snug">{boost.name}</h2><p className="text-sm text-muted-foreground">{boost.hint}</p></div>
          {boost.current ? <span className="shrink-0 text-sm font-semibold text-emerald-700 dark:text-emerald-300">{sana(boost.current)} gacha</span> : (
            <button type="button" disabled={amal.isPending || data.balans < boost.cost} onClick={() => amal.mutate({ yol: "shop/buy", item_id: boost.id })} aria-label={`${boost.name}: olish`}
              className="flex min-h-11 shrink-0 items-center rounded-xl bg-amber-400 px-3 text-slate-950 disabled:opacity-60"><Tanga n={boost.cost} /></button>
          )}
        </section>
      )}
    </div>
  );
}

function Pro({ p, balans, band, ol }: { p: ProHolat; balans: number; band: boolean; ol: (kun: number) => void }) {
  return (
    <section className="space-y-3 rounded-2xl border border-amber-400/50 bg-[linear-gradient(135deg,#3a2a08,#17130c_70%)] p-4 text-white">
      <h2 className="text-lg font-extrabold leading-snug"><ProBelgi className="mr-1.5" /> <span>Tangani yig'ing va Pro versiyaga almashtiring</span></h2>
      <p className="text-sm text-slate-200">{p.pullik
        ? "Pro kunlarda platformaning hamma bo'limi ochiq. Ular to'langan muddatingiz tugagach o'zi yoqiladi."
        : "Hozir hamma bo'lim hammaga bepul. Olgan Pro kunlaringiz kuymaydi: pullik davr boshlansa, o'zi yoqiladi. PRO belgisi ismingiz yonida hoziroq chiqadi."}</p>
      {(p.zaxira > 0 || p.oxiri) && <p className="rounded-xl bg-white/10 px-3 py-2.5 font-semibold text-amber-200">{p.oxiri && <span className="block">Pro {sana(p.oxiri)} gacha yoqilgan</span>}{p.zaxira > 0 && <span className="block">Zaxirada {p.zaxira} kun Pro</span>}</p>}
      <div className="grid grid-cols-2 gap-2">
        {p.rejalar.map((r) => (
          <button key={r.kun} type="button" disabled={band || p.qoldi < r.kun || balans < r.tanga} onClick={() => ol(r.kun)} aria-label={`${r.kun} kun Pro, ${r.tanga} tanga`}
            className="flex min-h-14 flex-col items-center justify-center rounded-xl bg-amber-400 px-2 py-1.5 text-slate-950 disabled:opacity-55"><b>{r.kun} kun</b><Tanga n={r.tanga} className="text-sm" /></button>
        ))}
      </div>
      <p className="text-sm text-slate-300">{p.qoldi >= p.rejalar[0]!.kun ? `Bu oy yana ${p.qoldi} kun olish mumkin` : "Bu oygi Pro kunlaringizni olib bo'ldingiz. Keyingi oy yana olasiz."}</p>
    </section>
  );
}
