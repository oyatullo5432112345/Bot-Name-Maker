// Ota-ona sahifasidagi ariza: farzand kelolmaydigan kunlar va sababi
import { useRef, useState } from "react";
import { Camera, FileText, Loader2, MessageCircle, Send, X } from "lucide-react";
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
import { VaraqOyna } from "./varaq-oyna";
import { holati, hujjatRasmi, kunlar, pdfOl, type Ariza, type Tur } from "./shared";

const SABABLAR = [["kasal", "Kasal"], ["marosim", "To'y, marosim"], ["dafn", "O'lim, dafn"], ["boshqa", "Boshqa"]] as const;

interface Javob { boshi?: string; oxiri?: string; avto: boolean; bosqich: "sinf" | "rahbar"; tekshiruv: Ariza["tekshiruv"] }
/** Yuborilgach nima bo'lishi */
const keyin = (j: Javob) => j.avto ? "Chek qabul qilindi, kasallik ochildi. Davomatda sababli bo'ladi."
  : j.tekshiruv === "rasm" ? "QR kod o'qilmadi, suratni maktab rahbariyati ko'radi."
  : j.tekshiruv ? "Arizani sinf rahbari ko'rib chiqadi."
  : j.bosqich === "sinf" ? "Avval sinf rahbari, keyin maktab rahbariyati ko'radi." : "Maktab rahbariyati ko'rib chiqadi.";

async function yubor(kalit: string, yol: string, body: object = {}): Promise<Javob> {
  const r = await fetch(`${API_BASE}/ota-ona/ariza${yol}`, { method: "POST", headers: { "X-Ota-Ona": kalit, "Content-Type": "application/json" }, body: JSON.stringify(body) });
  if (!r.ok) throw new Error(((await r.json().catch(() => null)) as { error?: string } | null)?.error ?? "Internetni tekshirib, qayta urinib ko'ring");
  return r.json() as Promise<Javob>;
}

export function OtaOnaAriza({ kalit, ism, arizalar, bot, yangila }: { kalit: string; ism: string; arizalar: Ariza[]; bot: string | null; yangila: () => Promise<unknown> }) {
  const { toast } = useToast();
  const [ochiq, setOchiq] = useState(false);
  const [bekor, setBekor] = useState("");
  const [varaq, setVaraq] = useState("");
  const input = useRef<HTMLInputElement>(null), qaysi = useRef("");
  async function hujjat(f?: File) {
    if (!f) return;
    setBekor(qaysi.current);
    try { const j = await yubor(kalit, `/${qaysi.current}/hujjat`, { rasm: await hujjatRasmi(f) }); await yangila(); toast({ title: "Hujjat qo'shildi", description: keyin(j) }); }
    catch (e) { toast({ variant: "destructive", title: "Hujjat qo'shilmadi", description: (e as Error).message }); }
    finally { setBekor(""); if (input.current) input.current.value = ""; }
  }
  const pdf = useRef<HTMLInputElement>(null);
  async function dmed(f?: File) {
    if (!f) return;
    setBekor("dmed");
    try {
      const j = await yubor(kalit, "/dmed", { pdf: await pdfOl(f) }), kun = kunlar({ boshi: j.boshi!, oxiri: j.oxiri! });
      await yangila();
      toast(j.avto ? { title: "Ma'lumotnoma qabul qilindi", description: `${kun}: davomatda sababli bo'ladi.` } : { title: "Ma'lumotnoma yuborildi", description: "Arizani sinf rahbari ko'rib chiqadi." });
    } catch (e) { toast({ variant: "destructive", title: "Ma'lumotnoma olinmadi", description: (e as Error).message }); }
    finally { setBekor(""); if (pdf.current) pdf.current.value = ""; }
  }
  async function qaytar(a: Ariza) {
    setBekor(a.id);
    try { await yubor(kalit, `/${a.id}/bekor`); await yangila(); toast({ title: "Ariza qaytarib olindi" }); }
    catch (e) { toast({ variant: "destructive", title: "Bo'lmadi", description: (e as Error).message }); }
    finally { setBekor(""); }
  }
  return (
    <section className="rounded-3xl border bg-card p-4">
      <h2 className="text-lg font-bold">Maktabga kelolmaydimi?</h2>
      <p className="mt-1 text-muted-foreground">Kasal bo'lsa, DMED ma'lumotnomasini (PDF) yuklang: kunlari o'zi sababli bo'ladi. Boshqa sabab yoki dori cheki uchun ariza yuboring.</p>
      <Button className="mt-3 h-12 w-full text-base" onClick={() => setOchiq(true)}><Send className="h-4 w-4" /> Ariza yuborish</Button>
      <Button variant="outline" className="mt-2 h-12 w-full text-base" disabled={!!bekor} onClick={() => pdf.current?.click()}>{bekor === "dmed" ? <Loader2 className="h-4 w-4 animate-spin" /> : <FileText className="h-4 w-4" />} DMED ma'lumotnomasi (PDF)</Button>
      <input ref={pdf} type="file" accept="application/pdf,.pdf" className="hidden" aria-label="DMED ma'lumotnomasi" onChange={(e) => void dmed(e.target.files?.[0])} />
      {bot && (
        <>
          <Button asChild variant="outline" className="mt-2 h-12 w-full text-base"><a href={`https://t.me/${bot}?start=ota_${kalit}`} target="_blank" rel="noreferrer"><MessageCircle className="h-4 w-4" /> Telegram botga ulash</a></Button>
          <p className="mt-2 text-sm text-muted-foreground">Bir marta ulasangiz, farzandingiz maktabga kelgani va ketgani, har shanba haftalik xulosa keladi. Arizani ham botdan yuborasiz.</p>
        </>
      )}
      {arizalar.length > 0 && (
        <ul className="mt-3 divide-y border-t">
          {arizalar.map((a) => (
            <li key={a.id} className="py-2.5">
              <div className="flex items-baseline justify-between gap-3"><b className="font-semibold">{kunlar(a)}</b><span className={`shrink-0 text-sm font-semibold ${holati(a).rang}`}>{holati(a).nom}</span></div>
              <p className="break-words text-sm text-muted-foreground">{a.sabab}</p>
              {a.javob && <p className="mt-1 break-words text-sm">Javob: {a.javob}</p>}
              {a.holat === "tasdiqlandi" && <Button variant="outline" className="mt-2 h-11" onClick={() => setVaraq(a.id)}><FileText className="h-4 w-4" /> Varaqasi</Button>}
              {a.holat === "kutilmoqda" && (
                <div className="mt-2 flex flex-wrap gap-2">
                  {a.tur === "kasal" && !a.tekshiruv && <Button className="h-11" disabled={bekor === a.id} onClick={() => { qaysi.current = a.id; input.current?.click(); }}>{bekor === a.id ? <Loader2 className="h-4 w-4 animate-spin" /> : <Camera className="h-4 w-4" />} Chek qo'shish</Button>}
                  <Button variant="outline" className="h-11" disabled={bekor === a.id} onClick={() => void qaytar(a)}>Qaytarib olish</Button>
                </div>
              )}
            </li>
          ))}
        </ul>
      )}
      <input ref={input} type="file" accept="image/*" className="hidden" aria-label="Chek yoki ma'lumotnoma" onChange={(e) => void hujjat(e.target.files?.[0])} />
      {varaq && <VaraqOyna id={varaq} kalit={kalit} yop={() => setVaraq("")} />}
      {ochiq && <Oyna kalit={kalit} ism={ism} yop={() => setOchiq(false)} yangila={yangila} />}
    </section>
  );
}

function Oyna({ kalit, ism, yop, yangila }: { kalit: string; ism: string; yop: () => void; yangila: () => Promise<unknown> }) {
  const { toast } = useToast();
  const bugun = uzToday(), ertaga = addDays(bugun, 1);
  const [qachon, setQachon] = useState<"bugun" | "ertaga" | "boshqa">("bugun");
  const [oraliq, setOraliq] = useState({ boshi: bugun, oxiri: ertaga });
  const [tur, setTur] = useState<Tur | "">("");
  const [rasm, setRasm] = useState("");
  const [oqilmoqda, setOqilmoqda] = useState(false);
  const input = useRef<HTMLInputElement>(null);
  const [izoh, setIzoh] = useState("");
  const [band, setBand] = useState(false);
  useBandlik(true);
  const kun = qachon === "bugun" ? { boshi: bugun, oxiri: bugun } : qachon === "ertaga" ? { boshi: ertaga, oxiri: ertaga } : oraliq;
  const tayyor = tur !== "" && (tur !== "boshqa" || izoh.trim().length >= 3);
  async function tanla(f?: File) {
    if (!f) return;
    setOqilmoqda(true);
    try { setRasm(await hujjatRasmi(f)); }
    catch (e) { toast({ variant: "destructive", title: "Rasm olinmadi", description: (e as Error).message }); }
    finally { setOqilmoqda(false); if (input.current) input.current.value = ""; }
  }
  async function saqla() {
    setBand(true);
    try { const j = await yubor(kalit, "", { ...kun, tur, izoh, ...(tur === "kasal" && rasm ? { rasm } : {}) }); await yangila(); toast({ title: "Ariza yuborildi", description: keyin(j) }); yop(); }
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
            <Label>Sababi</Label>
            <Tanlov nom="Sababi" qiymat={tur} tanla={(v) => setTur(v as Tur)} variantlar={SABABLAR} />
          </div>
          {tur === "kasal" && (
            <div className="space-y-2">
              <Label>Dorixona cheki yoki ma'lumotnoma</Label>
              <input ref={input} type="file" accept="image/*" className="hidden" aria-label="Hujjat surati" onChange={(e) => void tanla(e.target.files?.[0])} />
              {rasm ? (
                <div className="flex items-center gap-3 rounded-xl border p-2">
                  <img src={rasm} alt="Yuklangan hujjat" className="h-16 w-16 shrink-0 rounded-lg object-cover" />
                  <span className="min-w-0 flex-1 text-sm font-medium">Hujjat tayyor</span>
                  <Button type="button" variant="ghost" size="icon" className="h-11 w-11 shrink-0" aria-label="Rasmni olib tashlash" onClick={() => setRasm("")}><X className="h-5 w-5" /></Button>
                </div>
              ) : <Button type="button" variant="outline" className="h-12 w-full" disabled={oqilmoqda} onClick={() => input.current?.click()}>{oqilmoqda ? <Loader2 className="h-5 w-5 animate-spin" /> : <Camera className="h-5 w-5" />} Suratga olish yoki tanlash</Button>}
              <p className="text-sm text-muted-foreground">Chekdagi QR kod to'liq ko'rinsin: sanasi to'g'ri kelsa, kasallik o'zi ochiladi (3 kungacha). Chekni sinf rahbari ham ko'radi, tashxis yozilgan ma'lumotnomani faqat rahbariyat ko'radi. Hali yo'q bo'lsa, keyin qo'shsangiz ham bo'ladi.</p>
            </div>
          )}
          {tur !== "" && (
            <div className="space-y-2">
              <Label htmlFor="ar-izoh">{tur === "boshqa" ? "Sababini yozing" : "Izoh (ixtiyoriy)"}</Label>
              <Textarea id="ar-izoh" rows={2} maxLength={250} className="text-base" value={izoh} onChange={(e) => setIzoh(e.target.value)} />
            </div>
          )}
          <Button type="submit" className="h-12 w-full text-base" disabled={band || oqilmoqda || !tayyor || !kun.boshi || !kun.oxiri}>{band ? <Loader2 className="h-5 w-5 animate-spin" /> : <Send className="h-4 w-4" />} Yuborish</Button>
        </form>
      </DialogContent>
    </Dialog>
  );
}
