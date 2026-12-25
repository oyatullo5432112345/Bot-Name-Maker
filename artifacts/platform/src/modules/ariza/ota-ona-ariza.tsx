// Ota-ona sahifasidagi ariza: farzand kelolmaydigan kunlar va sababi
import { useState } from "react";
import { Loader2, MessageCircle, Send } from "lucide-react";
import { Tanlov } from "@/components/forma";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { useToast } from "@/hooks/use-toast";
import { API_BASE } from "@/lib/face";
import { addDays, uzToday } from "@/lib/uz-date";
import { useBandlik } from "@/lib/yangilanish";
import { HOLAT, kunlar, type Ariza } from "./shared";

const SABABLAR = [["Kasal", "Kasal"], ["Shifokorga boradi", "Shifokorga boradi"], ["Oilaviy sabab", "Oilaviy sabab"]] as const;

async function yubor(kalit: string, yol: string, body: object = {}): Promise<void> {
  const r = await fetch(`${API_BASE}/ota-ona/ariza${yol}`, { method: "POST", headers: { "X-Ota-Ona": kalit, "Content-Type": "application/json" }, body: JSON.stringify(body) });
  if (!r.ok) throw new Error(((await r.json().catch(() => null)) as { error?: string } | null)?.error ?? "Internetni tekshirib, qayta urinib ko'ring");
}

export function OtaOnaAriza({ kalit, ism, arizalar, bot, yangila }: { kalit: string; ism: string; arizalar: Ariza[]; bot: string | null; yangila: () => Promise<unknown> }) {
  const { toast } = useToast();
  const [ochiq, setOchiq] = useState(false);
  const [bekor, setBekor] = useState("");
  async function qaytar(a: Ariza) {
    setBekor(a.id);
    try { await yubor(kalit, `/${a.id}/bekor`); await yangila(); toast({ title: "Ariza qaytarib olindi" }); }
    catch (e) { toast({ variant: "destructive", title: "Bo'lmadi", description: (e as Error).message }); }
    finally { setBekor(""); }
  }
  return (
    <section className="rounded-3xl border bg-card p-4">
      <h2 className="text-lg font-bold">Maktabga kelolmaydimi?</h2>
      <p className="mt-1 text-muted-foreground">Sababini sinf rahbariga yozing. U tasdiqlasa, davomatda "sababli" bo'ladi.</p>
      <Button className="mt-3 h-12 w-full text-base" onClick={() => setOchiq(true)}><Send className="h-4 w-4" /> Ariza yuborish</Button>
      {bot && (
        <>
          <Button asChild variant="outline" className="mt-2 h-12 w-full text-base"><a href={`https://t.me/${bot}?start=ota_${kalit}`} target="_blank" rel="noreferrer"><MessageCircle className="h-4 w-4" /> Telegram botga ulash</a></Button>
          <p className="mt-2 text-sm text-muted-foreground">Bir marta ulasangiz, har shanba haftalik xulosa keladi. Arizani ham botdan yuborasiz.</p>
        </>
      )}
      {arizalar.length > 0 && (
        <ul className="mt-3 divide-y border-t">
          {arizalar.map((a) => (
            <li key={a.id} className="py-2.5">
              <div className="flex items-baseline justify-between gap-3"><b className="font-semibold">{kunlar(a)}</b><span className={`shrink-0 text-sm font-semibold ${HOLAT[a.holat].rang}`}>{HOLAT[a.holat].nom}</span></div>
              <p className="break-words text-sm text-muted-foreground">{a.sabab}</p>
              {a.javob && <p className="mt-1 break-words text-sm">Javob: {a.javob}</p>}
              {a.holat === "kutilmoqda" && <Button variant="outline" className="mt-2 h-11" disabled={bekor === a.id} onClick={() => void qaytar(a)}>Qaytarib olish</Button>}
            </li>
          ))}
        </ul>
      )}
      {ochiq && <Oyna kalit={kalit} ism={ism} yop={() => setOchiq(false)} yangila={yangila} />}
    </section>
  );
}

function Oyna({ kalit, ism, yop, yangila }: { kalit: string; ism: string; yop: () => void; yangila: () => Promise<unknown> }) {
  const { toast } = useToast();
  const bugun = uzToday(), ertaga = addDays(bugun, 1);
  const [qachon, setQachon] = useState<"bugun" | "ertaga" | "boshqa">("bugun");
  const [oraliq, setOraliq] = useState({ boshi: bugun, oxiri: ertaga });
  const [tur, setTur] = useState("");
  const [izoh, setIzoh] = useState("");
  const [band, setBand] = useState(false);
  useBandlik(true);
  const kun = qachon === "bugun" ? { boshi: bugun, oxiri: bugun } : qachon === "ertaga" ? { boshi: ertaga, oxiri: ertaga } : oraliq;
  const sabab = [tur, izoh.trim()].filter(Boolean).join(": ");
  async function saqla() {
    setBand(true);
    try { await yubor(kalit, "", { ...kun, sabab }); await yangila(); toast({ title: "Ariza yuborildi", description: "Sinf rahbari ko'rib chiqadi." }); yop(); }
    catch (e) { toast({ variant: "destructive", title: "Yuborilmadi", description: (e as Error).message }); setBand(false); }
  }
  return (
    <Dialog open onOpenChange={(o) => { if (!o) yop(); }}>
      <DialogContent className="max-h-[92dvh] max-w-md overflow-y-auto">
        <DialogHeader><DialogTitle>Kelmaslik arizasi</DialogTitle><DialogDescription>{ism}</DialogDescription></DialogHeader>
        <form className="space-y-5" onSubmit={(e) => { e.preventDefault(); void saqla(); }}>
          <div className="space-y-2">
            <Label>Qaysi kun</Label>
            <Tanlov nom="Qaysi kun" qiymat={qachon} tanla={(v) => setQachon(v as typeof qachon)} variantlar={[["bugun", "Bugun"], ["ertaga", "Ertaga"], ["boshqa", "Bir necha kun"]]} />
            {qachon === "boshqa" && (
              <div className="grid grid-cols-2 gap-3">
                <div className="min-w-0"><Label htmlFor="ar-boshi" className="text-sm">Birinchi kun</Label><Input id="ar-boshi" type="date" className="h-11 min-w-0 px-2" min={addDays(bugun, -3)} max={addDays(bugun, 30)} value={oraliq.boshi} onChange={(e) => setOraliq({ boshi: e.target.value, oxiri: oraliq.oxiri < e.target.value ? e.target.value : oraliq.oxiri })} /></div>
                <div className="min-w-0"><Label htmlFor="ar-oxiri" className="text-sm">Oxirgi kun</Label><Input id="ar-oxiri" type="date" className="h-11 min-w-0 px-2" min={oraliq.boshi} max={oraliq.boshi && addDays(oraliq.boshi, 13)} value={oraliq.oxiri} onChange={(e) => setOraliq({ ...oraliq, oxiri: e.target.value })} /></div>
              </div>
            )}
          </div>
          <div className="space-y-2">
            <Label htmlFor="ar-izoh">Sababi</Label>
            <Tanlov nom="Sababi" qiymat={tur} tanla={(v) => setTur(v === tur ? "" : v)} variantlar={SABABLAR} />
            <Textarea id="ar-izoh" rows={3} maxLength={250} className="text-base" placeholder="Qo'shimcha izoh yoki boshqa sabab" value={izoh} onChange={(e) => setIzoh(e.target.value)} />
          </div>
          <Button type="submit" className="h-12 w-full text-base" disabled={band || sabab.length < 3 || !kun.boshi || !kun.oxiri}>{band ? <Loader2 className="h-5 w-5 animate-spin" /> : <Send className="h-4 w-4" />} Yuborish</Button>
        </form>
      </DialogContent>
    </Dialog>
  );
}
