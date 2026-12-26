// Bosh admin: narxlar, to'lovni boshlash va maktablar bo'yicha tushum
import { useEffect, useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { Loader2, Play, Square } from "lucide-react";
import { BolimSarlavha } from "@/components/bolim-sarlavha";
import { Eslatma, Tanlov } from "@/components/forma";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { useToast } from "@/hooks/use-toast";
import { tasdiqla } from "@/lib/tasdiq";
import { OYLAR, OY_NOMI, kun, som, tolovApi, type Oy, type Tizim } from "./shared";

interface Boshqaruv { ishlayapti: boolean; bepul_gacha: string | null; narxlar: Record<Oy, number>; tizimlar: Tizim[]; maktablar: { id: number; nom: string; jami: number; tolangan: number; tushum: number }[] }
const KUNLAR = [["0", "Yo'q"], ["7", "7 kun"], ["14", "14 kun"], ["30", "30 kun"]] as const;

export default function TolovBoshqaruv() {
  const qc = useQueryClient();
  const { toast } = useToast();
  const { data, error } = useQuery<Boshqaruv, Error>({ queryKey: ["tolov", "boshqaruv"], queryFn: () => tolovApi("/boshqaruv"), staleTime: 0 });
  const [narx, setNarx] = useState<Record<Oy, string>>({ 3: "", 6: "", 12: "" });
  const [bepul, setBepul] = useState<(typeof KUNLAR)[number][0]>("14");
  const [band, setBand] = useState("");
  const n = data?.narxlar;
  useEffect(() => { if (n) setNarx({ 3: String(n[3]), 6: String(n[6]), 12: String(n[12]) }); }, [n?.[3], n?.[6], n?.[12]]); // eslint-disable-line react-hooks/exhaustive-deps

  async function bajar(nima: string, ish: () => Promise<unknown>, tayyor: string) {
    setBand(nima);
    try { await ish(); toast({ title: tayyor }); await Promise.all([qc.invalidateQueries({ queryKey: ["tolov"] }), qc.invalidateQueries({ queryKey: ["maktab-holati"] })]); }
    catch (e) { toast({ variant: "destructive", title: "Bo'lmadi", description: (e as Error).message }); }
    setBand("");
  }
  const boshla = async () => {
    if (await tasdiqla({ savol: "To'lov hamma maktabda boshlansinmi?", matn: `Darrov haqiqiy pul qabul qilinadi. ${bepul === "0" ? "To'lamagan o'quvchilar kabineti hoziroq yopiladi." : `${bepul} kun hamma uchun bepul, keyin to'lamagan o'quvchilar kabineti yopiladi.`} Davomat, testlar va o'qituvchilar ishi yopilmaydi.`, tugma: "Boshlash" }))
      await bajar("boshla", () => tolovApi("/boshla", { body: { kun: Number(bepul) } }), "To'lov boshlandi");
  };
  const toxtat = async () => {
    if (await tasdiqla({ savol: "To'lov to'xtatilsinmi?", matn: "Hamma o'quvchiga yana bepul ochiladi. To'langan muddatlar saqlanadi.", tugma: "To'xtatish" }))
      await bajar("toxtat", () => tolovApi("/toxtat", { method: "POST" }), "To'lov to'xtatildi");
  };
  if (error) return <p role="alert" className="rounded-2xl border bg-card p-4 text-destructive">{error.message}</p>;
  if (!data) return <Loader2 className="mx-auto my-16 h-7 w-7 animate-spin text-muted-foreground" />;
  const ozgardi = OYLAR.some((o) => Number(narx[o]) !== data.narxlar[o]), ulangan = data.tizimlar.length > 0;
  const jami = data.maktablar.reduce((a, m) => ({ j: a.j + m.jami, t: a.t + m.tolangan, s: a.s + Number(m.tushum) }), { j: 0, t: 0, s: 0 });
  return (
  <div className="space-y-4 pb-12">
      <BolimSarlavha rasm="tanga" nom="To'lov" izoh={data.ishlayapti ? "Ishlayapti" : "Sinov rejimi"} />

      <div className="grid items-start gap-4 lg:grid-cols-2">
      <section className="rounded-2xl border bg-card p-4">
        <h2 className="font-semibold">Bitta o'quvchi narxi, so'm</h2>
        <form className="mt-3 space-y-3" onSubmit={(e) => { e.preventDefault(); void bajar("narx", () => tolovApi("/narx", { method: "PUT", body: { 3: Number(narx[3]), 6: Number(narx[6]), 12: Number(narx[12]) } }), "Narx saqlandi"); }}>
          <div className="grid grid-cols-3 gap-2">
            {OYLAR.map((o) => <div key={o} className="min-w-0 space-y-1.5"><Label htmlFor={`narx-${o}`}>{OY_NOMI[o]}</Label><Input id={`narx-${o}`} className="h-12 px-2 text-center text-base tabular-nums" inputMode="numeric" value={narx[o]} onChange={(e) => setNarx({ ...narx, [o]: e.target.value.replace(/\D/g, "").slice(0, 7) })} /></div>)}
          </div>
          {ozgardi && <Button type="submit" className="h-12 w-full" disabled={!!band}>{band === "narx" && <Loader2 className="h-4 w-4 animate-spin" />} Narxni saqlash</Button>}
        </form>
      </section>

      {data.ishlayapti ? (
        <section className="space-y-3 rounded-2xl border bg-card p-4">
          <h2 className="font-semibold">To'lov ishlayapti</h2>
          <p className="text-muted-foreground">{data.bepul_gacha ? `Hamma uchun bepul muddat: ${kun(data.bepul_gacha)} gacha.` : "Bepul muddat berilmagan."} Pul {data.tizimlar.map((t) => t.nom).join(", ") || "hech qayer"} orqali tushadi.</p>
          <Button variant="outline" className="h-12 w-full text-destructive hover:text-destructive" disabled={!!band} onClick={() => void toxtat()}><Square className="h-4 w-4" /> To'xtatish</Button>
        </section>
      ) : (
        <section className="space-y-3 rounded-2xl border bg-card p-4">
          <h2 className="font-semibold">Haqiqiy to'lovni boshlash</h2>
          {ulangan ? <p className="text-muted-foreground">{data.tizimlar.map((t) => t.nom).join(", ")} ulangan. Tugmani bossangiz, hamma maktabda darrov boshlanadi.</p>
            : <Eslatma tus="sariq">Payme kassasi hali ulanmagan. Pul tushadigan joy bo'lmaguncha boshlab bo'lmaydi.</Eslatma>}
          <div className="space-y-2"><p className="text-sm font-medium">Hamma uchun bepul muddat</p><Tanlov nom="Bepul muddat" qiymat={bepul} tanla={(v) => setBepul(v as typeof bepul)} variantlar={KUNLAR} /></div>
          <Button className="h-12 w-full text-base" disabled={!ulangan || !!band} onClick={() => void boshla()}>{band === "boshla" ? <Loader2 className="h-5 w-5 animate-spin" /> : <Play className="h-5 w-5" />} Boshlash</Button>
        </section>
      )}
      </div>

      <section className="rounded-2xl border bg-card p-4">
        <h2 className="font-semibold">{data.ishlayapti ? "Tushum" : "Sinov to'lovlari"}</h2>
        <p className="mt-1"><b className="text-2xl font-extrabold tabular-nums">{som(jami.s)}</b> <span className="block text-sm text-muted-foreground">{jami.j.toLocaleString("ru-RU")} o'quvchidan {jami.t.toLocaleString("ru-RU")} tasi to'langan</span></p>
        <ul className="mt-2 border-t lg:grid lg:grid-cols-2 lg:gap-x-8 [&>li]:border-b">
          {data.maktablar.map((m) => (
            <li key={m.id} className="flex items-center justify-between gap-3 py-3">
              <span className="min-w-0"><b className="block truncate font-medium">{m.nom}</b><span className="block text-sm tabular-nums text-muted-foreground">{m.jami} tadan {m.tolangan} tasi to'langan</span></span>
              <b className="shrink-0 tabular-nums">{som(m.tushum)}</b>
            </li>
          ))}
        </ul>
      </section>
    </div>
  );
}
