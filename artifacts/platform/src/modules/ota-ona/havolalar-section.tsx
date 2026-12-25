// Ota-ona havolalari: sinf bo'yicha yaratish, yuborish, QR varaqa chop etish, almashtirish.
import { useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { Eye, Link2, Loader2, Printer, QrCode, RefreshCw, Send } from "lucide-react";
import { QRCodeSVG } from "qrcode.react";
import { BoshRasm } from "@/components/bolim-sarlavha";
import { Eslatma, Sorov } from "@/components/forma";
import { AmalMenyu } from "@/components/royxat";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { useToast } from "@/hooks/use-toast";
import { api } from "@/lib/face";
import { uzVaqt } from "@/lib/uz-date";
import { PrintSheet } from "@/modules/auth/print-sheet";
import { BotgaUlash, UlanishSorovlari } from "./botga-ulash";
import { ClassPick } from "@/modules/students/class-pick";

interface Qator { login: string; full_name: string; kalit: string | null; botda: number; oxirgi_kirish: string | null }
interface Javob { class_name: string; sayt: string; oquvchilar: Qator[] }

export function HavolalarSection({ pickClass }: { pickClass: boolean }) {
  const { toast } = useToast();
  const qc = useQueryClient();
  const [picked, setPicked] = useState("");
  const [band, setBand] = useState(false);
  const [qr, setQr] = useState<Qator | null>(null);
  const [almash, setAlmash] = useState<Qator | null>(null);
  const sinf = pickClass ? picked : ""; // rahbarning o'z sinfini server biladi
  const key = ["ota-ona-havolalar", sinf];
  const { data, isLoading, error } = useQuery<Javob, Error>({
    queryKey: key, queryFn: () => api<Javob>(`/ota-ona/havolalar?class_name=${encodeURIComponent(sinf)}`),
    enabled: !pickClass || !!sinf, retry: false,
  });
  const bolalar = data?.oquvchilar ?? [];
  const yoq = bolalar.filter((b) => !b.kalit).length;
  const ochgan = bolalar.filter((b) => b.oxirgi_kirish).length;
  const manzil = (b: Qator) => `${data?.sayt || window.location.origin}/ota-ona#${b.kalit}`;

  async function bajar(yol: string, body: object, title: string) {
    setBand(true);
    try {
      await api(yol, { method: "POST", body: JSON.stringify({ class_name: sinf, ...body }) });
      await qc.invalidateQueries({ queryKey: key });
      toast({ title });
    } catch (e) {
      toast({ variant: "destructive", title: "Bo'lmadi", description: (e as Error).message });
    } finally { setBand(false); }
  }
  async function nusxa(b: Qator) {
    try { await navigator.clipboard.writeText(manzil(b)); toast({ title: "Havoladan nusxa olindi", description: `Uni faqat ${b.full_name}ning ota-onasiga yuboring.` }); }
    catch { setQr(b); }
  }
  async function yubor(b: Qator) {
    if (!navigator.share) { await nusxa(b); return; }
    try { await navigator.share({ title: "Ota-ona sahifasi", text: `${b.full_name}: davomat, baholar va dars jadvali. Havolani boshqalarga bermang.`, url: manzil(b) }); }
    catch (e) { if ((e as Error).name !== "AbortError") await nusxa(b); }
  }

  return (
    <div className="space-y-4">
      <UlanishSorovlari />
      {pickClass ? <ClassPick value={picked} onChange={setPicked} /> : <h2 className="text-lg font-bold">{data ? `${data.class_name} sinf` : "Mening sinfim"}</h2>}
      <BotgaUlash sinf={sinf} tanla={pickClass ? setPicked : undefined} />
      {isLoading && <div className="flex justify-center py-8"><Loader2 className="h-6 w-6 animate-spin" /></div>}
      {error && <p role="alert" className="text-sm text-destructive">{error.message}</p>}
      {data && !bolalar.length && <div className="rounded-2xl border bg-card px-4 py-8 text-center text-sm text-muted-foreground"><BoshRasm rasm="oquvchi" />Bu sinfda o'quvchi yo'q</div>}

      {bolalar.length > 0 && (
        <>
          <h3 className="pt-2 font-bold">Har o'quvchining shaxsiy havolasi</h3>
          {yoq > 0
            ? <Button className="h-12 w-full" disabled={band} onClick={() => void bajar("/ota-ona/havolalar", {}, "Havolalar tayyor")}>{band ? <Loader2 className="h-4 w-4 animate-spin" /> : <Link2 className="h-4 w-4" />} {yoq} ta o'quvchiga havola yaratish</Button>
            : <Button variant="outline" className="h-11 w-full" onClick={() => window.print()}><Printer className="h-4 w-4" /> Shaxsiy QR kodlarni chop etish</Button>}
          <Eslatma>Ota-ona bu havola bilan farzandining davomati, baholari, uy vazifasi va dars jadvalini ko'radi, kelmaslik arizasini yuboradi. Har kimga faqat o'z farzandinikini bering, sinf guruhiga tashlamang.</Eslatma>
          {yoq < bolalar.length && <p className="text-sm text-muted-foreground">{bolalar.length} o'quvchidan {ochgan} tasining ota-onasi ochgan</p>}
          <ul className="divide-y rounded-2xl border bg-card pl-4 pr-2">
            {bolalar.map((b) => (
              <li key={b.login} className="flex items-center gap-1 py-2">
                <span className="min-w-0 flex-1">
                  <span className="block break-words font-medium leading-snug">{b.full_name}</span>
                  {b.botda > 0 && <span className="flex items-center gap-1 text-sm text-emerald-700 dark:text-emerald-400"><Send className="h-4 w-4 shrink-0" /> <span>Botga ulangan</span>{b.botda > 1 && `: ${b.botda}`}</span>}
                  <span className={`flex items-center gap-1 text-sm ${b.oxirgi_kirish ? "text-emerald-700 dark:text-emerald-400" : "text-muted-foreground"}`}>
                    {b.oxirgi_kirish ? <><Eye className="h-4 w-4 shrink-0" /> {uzVaqt(b.oxirgi_kirish)}</> : b.kalit ? "Hali ochmagan" : "Havola yo'q"}</span>
                </span>
                {b.kalit && <>
                  <Button size="icon" variant="ghost" className="h-11 w-11 shrink-0" aria-label={`${b.full_name}: havolani yuborish`} onClick={() => void yubor(b)}><Send className="h-5 w-5 text-primary" /></Button>
                  <AmalMenyu kim={b.full_name} amallar={[
                    { nom: "QR kodni ko'rsatish", icon: QrCode, bajar: () => setQr(b) },
                    { nom: "Havoladan nusxa olish", icon: Link2, bajar: () => void nusxa(b) },
                    { nom: "Havolani almashtirish", icon: RefreshCw, bajar: () => setAlmash(b) },
                  ]} />
                </>}
              </li>
            ))}
          </ul>
        </>
      )}

      <Dialog open={qr !== null} onOpenChange={(o) => { if (!o) setQr(null); }}>
        <DialogContent className="max-w-sm text-center">
          <DialogHeader><DialogTitle>{qr?.full_name}</DialogTitle><DialogDescription>Ota-ona telefon kamerasini shu kodga tutadi.</DialogDescription></DialogHeader>
          {qr && <div className="mx-auto rounded-2xl bg-white p-4"><QRCodeSVG value={manzil(qr)} size={232} /></div>}
          {qr && <Button className="h-12" onClick={() => void yubor(qr)}><Send className="h-4 w-4" /> Havolani yuborish</Button>}
        </DialogContent>
      </Dialog>
      <Sorov savol={almash && `${almash.full_name}: havola almashtirilsinmi?`} matn="Eski havola va QR kod darhol ishlamay qoladi, botga ulangan ota-onalar ham uziladi. Ota-onaga yangisini berasiz." tugma="Almashtirish"
        yop={() => setAlmash(null)} bajar={() => { if (almash) void bajar("/ota-ona/havolalar/almashtir", { login: almash.login }, "Yangi havola tayyor"); }} />

      <PrintSheet>
        <div className="grid grid-cols-2">
          {bolalar.filter((b) => b.kalit).map((b) => (
            <div key={b.login} className="flex gap-3 border border-dashed border-slate-400 p-3" style={{ breakInside: "avoid" }}>
              <QRCodeSVG value={manzil(b)} size={104} className="shrink-0" />
              <div className="min-w-0">
                <div className="break-words font-bold leading-tight">{b.full_name}</div>
                <div className="text-sm">{data?.class_name} sinf, ota-onasiga</div>
                <div className="mt-1 text-xs leading-snug">Telefon kamerasini kodga tuting: davomat, baholar va dars jadvali ochiladi. Varaqani boshqalarga bermang.</div>
              </div>
            </div>
          ))}
        </div>
      </PrintSheet>
    </div>
  );
}
