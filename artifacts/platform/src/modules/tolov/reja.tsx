// Muddat tanlash va to'lash tugmasi: hamma joyda bir xil
import { useEffect, useRef, useState } from "react";
import { CreditCard, Loader2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useToast } from "@/hooks/use-toast";
import { tasdiqla } from "@/lib/tasdiq";
import { OYLAR, OY_NOMI, som, tolovApi, type Ochildi, type Oy, type TolovMalumot } from "./shared";

export function RejaTanlash({ narxlar, oy, tanla }: { narxlar: Record<Oy, number>; oy: Oy; tanla: (v: Oy) => void }) {
  return (
    <div role="radiogroup" aria-label="Muddat" className="grid grid-cols-3 gap-2">
      {OYLAR.map((v) => (
        <button key={v} type="button" role="radio" aria-checked={oy === v} onClick={() => tanla(v)}
          className={`flex min-h-16 min-w-0 flex-col items-center justify-center rounded-xl border px-1 py-2 transition-colors ${oy === v ? "border-primary bg-primary text-primary-foreground" : "bg-background hover:bg-muted"}`}>
          <span className="text-sm">{OY_NOMI[v]}</span>
          <b className="text-lg leading-tight tabular-nums">{Number(narxlar[v]).toLocaleString("ru-RU")}</b>
        </button>
      ))}
    </div>
  );
}

/** To'lash: haqiqiy rejimda Payme sahifasiga o'tadi, sinovda pulsiz belgilanadi */
export function TolashTugmasi({ m, oy, soni, kimga, kalit, tayyor }: { m: Pick<TolovMalumot, "sinov" | "tizimlar" | "narxlar">; oy: Oy; soni: number; kimga: object; kalit?: string; tayyor: () => unknown }) {
  const { toast } = useToast();
  const [band, setBand] = useState("");
  async function tola(tizim: string) {
    setBand(tizim);
    try {
      const b = await tolovApi<Ochildi>("/buyurtma", { kalit, body: { ...kimga, oy, tizim } });
      if (b.url) { window.location.assign(b.url); return; }
      if (await tasdiqla({ savol: `Sinov: ${som(b.summa)} to'landi deb belgilansinmi?`, matn: `${b.soni} ta o'quvchi, ${OY_NOMI[oy]}. Haqiqiy pul olinmaydi.`, tugma: "To'landi deb belgilash", xavfsiz: true })) {
        await tolovApi(`/buyurtma/${b.id}/sinov`, { kalit, method: "POST" });
        toast({ title: "Sinov to'lovi qabul qilindi" });
        await tayyor();
      }
    } catch (e) { toast({ variant: "destructive", title: "To'lov ochilmadi", description: (e as Error).message }); }
    setBand("");
  }
  const tugmalar = m.sinov ? [{ id: "sinov", nom: "Sinov to'lovi" }] : m.tizimlar;
  return (
    <div className="space-y-2">
      <p className="flex items-baseline justify-between gap-3"><span className="text-muted-foreground">{soni > 1 ? `${soni} ta o'quvchi` : "Jami"}</span><b className="text-xl tabular-nums">{som(m.narxlar[oy] * soni)}</b></p>
      {tugmalar.map((t) => (
        <Button key={t.id} className="h-12 w-full text-base" disabled={!soni || !!band} onClick={() => void tola(t.id)}>
          {band === t.id ? <Loader2 className="h-5 w-5 animate-spin" /> : <CreditCard className="h-5 w-5" />} {m.sinov ? t.nom : `${t.nom} orqali to'lash`}
        </Button>
      ))}
    </div>
  );
}

/** To'lov sahifasidan qaytganda (?b=raqam) natijani kutadi: Payme xabari bir necha soniya kechikishi mumkin */
export function useQaytish(kalit: string | undefined, tayyor: () => unknown): boolean {
  const { toast } = useToast();
  const [id, setId] = useState(() => new URLSearchParams(window.location.search).get("b"));
  const oxirgi = useRef(tayyor);
  oxirgi.current = tayyor;
  useEffect(() => {
    if (!id) return;
    window.history.replaceState(window.history.state, "", window.location.pathname);
    let yopildi = false;
    void (async () => {
      for (let i = 0; i < 15 && !yopildi; i++) {
        const b = await tolovApi<{ holat: string }>(`/buyurtma/${encodeURIComponent(id)}`, { kalit }).catch(() => null);
        if (yopildi) return;
        if (b?.holat === "tolandi") { toast({ title: "To'lov qabul qilindi" }); await oxirgi.current(); setId(null); return; }
        await new Promise((r) => setTimeout(r, 2000));
      }
      if (!yopildi) { toast({ title: "To'lov hali tushmadi", description: "Pul yechilgan bo'lsa, bir necha daqiqada o'zi ko'rinadi." }); setId(null); }
    })();
    return () => { yopildi = true; };
  }, [id, kalit]); // eslint-disable-line react-hooks/exhaustive-deps
  return !!id;
}
