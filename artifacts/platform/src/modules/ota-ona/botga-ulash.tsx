// Ota-onalarni botga ulash: umumiy QR varaqa, sinf guruhiga taklif, nechta ota-ona ulangani va tasdiq kutayotganlar.
import { useEffect, useRef, useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { Check, ChevronRight, Download, Loader2, Phone, Printer, QrCode, Send, X } from "lucide-react";
import { QRCodeCanvas } from "qrcode.react";
import { Link } from "wouter";
import { Sorov } from "@/components/forma";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { useToast } from "@/hooks/use-toast";
import { api } from "@/lib/face";
import { faylSaqla } from "@/lib/fayl-saqla";
import { telegramOynasi } from "@/lib/telegram-webapp";
import { uzVaqt } from "@/lib/uz-date";
import { varaqaChiz } from "./varaqa";

interface Botga { maktab: string; sinf: string | null; rus: boolean; yuz: boolean; havola: string; jami: number; ulangan: number; guruh: number; sinflar: { nom: string; jami: number; ulangan: number }[] }
interface Kutayotgan { id: string; ism: string; username: string; telefon: string; kim: "ota" | "ona" | "yaqin"; yuborildi: string; bola: string; sinf: string; oquvchi_akkaunti: string | null; raqam_mos: boolean }

const KIM = { ota: "Otasi", ona: "Onasi", yaqin: "Yaqini" };
const KEY = ["ota-ona-sorovlar"];
const useSorovlar = () => useQuery<{ sorovlar: Kutayotgan[] }, Error>({ queryKey: KEY, queryFn: () => api("/ota-ona/sorovlar"), refetchInterval: 2 * 60_000, retry: false });

/** Bosh sahifada: tasdiq kutayotgan ota-ona bo'lsagina chiqadi */
export function OtaOnaKartasi() {
  const { data } = useSorovlar();
  const soni = data?.sorovlar.length ?? 0;
  if (!soni) return null;
  return <Link href="/admin/login-ids?bolim=ota-ona" className="flex min-h-14 items-center justify-between gap-3 rounded-2xl border border-amber-500/50 bg-amber-500/15 px-4 py-3 font-semibold"><span>{soni} ta ota-ona botga ulanish uchun tasdig'ingizni kutyapti</span><ChevronRight className="h-5 w-5 shrink-0" /></Link>;
}

export function UlanishSorovlari() {
  const { toast } = useToast();
  const qc = useQueryClient();
  const { data } = useSorovlar();
  const [band, setBand] = useState("");
  const [rad, setRad] = useState<Kutayotgan | null>(null);
  async function qaror(s: Kutayotgan, tasdiq: boolean) {
    setBand(s.id);
    try { await api(`/ota-ona/sorovlar/${s.id}/qaror`, { method: "POST", body: JSON.stringify({ tasdiq }) }); toast({ title: tasdiq ? "Tasdiqlandi, ota-onaga xabar ketdi" : "Rad etildi" }); }
    catch (e) { toast({ variant: "destructive", title: "Bo'lmadi", description: (e as Error).message }); }
    finally { setBand(""); await Promise.all([KEY, ["ota-ona-botga"], ["ota-ona-havolalar"]].map((queryKey) => qc.invalidateQueries({ queryKey }))); }
  }
  if (!data?.sorovlar.length) return null;
  return (
    <section className="rounded-2xl border border-amber-500/50 bg-card p-4">
      <h2 className="font-bold">Tasdiqlashingizni kutyapti: {data.sorovlar.length}</h2>
      <p className="text-sm text-muted-foreground">Tanimasangiz, avval qo'ng'iroq qiling. Tasdiqlansa, bola qachon kelib-ketgani shu odamga boradi.</p>
      <ul className="mt-1 divide-y">
        {data.sorovlar.map((s) => (
          <li key={s.id} className="py-3 last:pb-0">
            <div className="flex items-baseline justify-between gap-3"><b className="min-w-0 break-words font-semibold leading-snug">{s.bola}</b><span className="shrink-0 text-sm text-muted-foreground">{s.sinf}</span></div>
            <p className="break-words text-sm"><span>{KIM[s.kim]}</span>: <span translate="no">{s.ism}{s.username && ` (@${s.username})`}</span></p>
            <div className="flex flex-wrap items-center gap-x-3 text-sm">
              <a href={`tel:+${s.telefon}`} className="inline-flex min-h-11 items-center gap-1.5 font-medium text-primary"><Phone className="h-4 w-4" /> +{s.telefon.replace(/^998(\d\d)(\d{3})(\d\d)(\d\d)$/, "998 $1 $2 $3 $4")}</a>
              <span className="text-muted-foreground">{uzVaqt(s.yuborildi)}</span>
            </div>
            {s.raqam_mos && <p className="text-sm font-medium text-emerald-700 dark:text-emerald-400">Bu raqam bolaning ma'lumotlarida bor</p>}
            {s.oquvchi_akkaunti && <p className="text-sm font-medium text-amber-700 dark:text-amber-300">Bu Telegramdan o'quvchi sahifasiga kirilgan: <span translate="no">{s.oquvchi_akkaunti}</span></p>}
            <div className="mt-2 grid grid-cols-2 gap-2">
              <Button className="h-11 px-2" disabled={!!band} onClick={() => void qaror(s, true)}>{band === s.id ? <Loader2 className="h-4 w-4 animate-spin" /> : <Check className="h-4 w-4" />} Tasdiqlash</Button>
              <Button variant="outline" className="h-11 px-2" disabled={!!band} onClick={() => setRad(s)}><X className="h-4 w-4" /> Rad etish</Button>
            </div>
          </li>
        ))}
      </ul>
      <Sorov savol={rad && `${rad.ism}: rad etilsinmi?`} matn="Bu odam bola haqida xabar olmaydi." tugma="Rad etish" yop={() => setRad(null)} bajar={() => { if (rad) void qaror(rad, false); }} />
    </section>
  );
}

function VaraqaOyna({ m, yop }: { m: Botga; yop: () => void }) {
  const qr = useRef<HTMLCanvasElement>(null);
  const [fayl, setFayl] = useState<Blob>();
  const [url, setUrl] = useState("");
  const [ketyapti, setKetyapti] = useState(false);
  const [xato, setXato] = useState(false);
  const telegramda = telegramOynasi();
  useEffect(() => {
    let manzil = "", tirik = true;
    void varaqaChiz(m, qr.current!).then((b) => { if (tirik) { setFayl(b); setUrl(manzil = URL.createObjectURL(b)); } }).catch(() => { if (tirik) setXato(true); });
    return () => { tirik = false; if (manzil) URL.revokeObjectURL(manzil); };
  }, [m]);
  const chopEt = () => {
    const f = document.createElement("iframe");
    f.style.cssText = "position:fixed;width:0;height:0;border:0;right:0;bottom:0";
    f.srcdoc = `<style>@page{size:A4;margin:0}body{margin:0}img{display:block;width:100%}</style><img src="${url}">`;
    f.onload = () => { f.contentWindow?.focus(); f.contentWindow?.print(); setTimeout(() => f.remove(), 60_000); };
    document.body.append(f);
  };
  return (
    <>
    {/* Oynadan tashqarida: oyna ichi kechroq chiziladi, rasmga esa QR darrov kerak */}
    <QRCodeCanvas ref={qr} value={m.havola} size={1240} level="M" marginSize={1} style={{ display: "none" }} />
    <Dialog open onOpenChange={(o) => { if (!o) yop(); }}>
      <DialogContent className="max-h-[92dvh] max-w-md overflow-y-auto [&>*]:min-w-0">
        <DialogHeader><DialogTitle>{m.sinf ? `${m.sinf} sinf varaqasi` : "Maktab eshigi uchun varaqa"}</DialogTitle><DialogDescription>A4 qog'ozga chiqarib, ota-onalar ko'radigan joyga iling.</DialogDescription></DialogHeader>
        {url ? <img src={url} alt="QR kodli varaqa" width={1240} height={1754} className="mx-auto h-auto max-h-[58dvh] w-auto rounded-sm border shadow-md" /> : xato ? <p role="alert" className="text-destructive">Varaqa tayyorlanmadi. Oynani yopib, qayta oching.</p> : <Loader2 className="mx-auto my-16 h-7 w-7 animate-spin" />}
        <div className="grid auto-cols-fr grid-flow-col gap-2">
          <Button className="h-12" disabled={!fayl || ketyapti} onClick={() => { setKetyapti(true); void faylSaqla(fayl!, `ota-ona-qr-${(m.sinf ?? m.maktab).replace(/[^\p{L}\p{N}]+/gu, "-")}.png`).finally(() => setKetyapti(false)); }}>
            {ketyapti ? <Loader2 className="h-4 w-4 animate-spin" /> : telegramda ? <Send className="h-4 w-4" /> : <Download className="h-4 w-4" />} {telegramda ? "Telegramimga yuborish" : "Saqlash"}</Button>
          {/* Telegram ichida chop etish oynasi ochilmaydi */}
          {!telegramda && <Button variant="outline" className="h-12" disabled={!url} onClick={chopEt}><Printer className="h-4 w-4" /> Chop etish</Button>}
        </div>
      </DialogContent>
    </Dialog>
    </>
  );
}

/** sinf bo'sh bo'lsa: rahbariyatga maktab QR kodi va sinflar bo'yicha hisob, sinf rahbariga o'z sinfi */
export function BotgaUlash({ sinf, tanla }: { sinf: string; tanla?: (nom: string) => void }) {
  const { toast } = useToast();
  const { data, error } = useQuery<Botga, Error>({ queryKey: ["ota-ona-botga", sinf], queryFn: () => api(`/ota-ona/botga?class_name=${encodeURIComponent(sinf)}`), retry: false });
  const [varaqa, setVaraqa] = useState(false);
  const [sora, setSora] = useState(false);
  const [band, setBand] = useState(false);
  async function guruhga() {
    setBand(true);
    try {
      const r = await api<{ yuborildi: number }>("/ota-ona/botga/guruhga", { method: "POST", body: JSON.stringify({ class_name: sinf }) });
      toast({ title: data?.sinf ? "Taklif sinf guruhiga yuborildi" : `Taklif ${r.yuborildi} ta sinf guruhiga yuborildi` });
    } catch (e) { toast({ variant: "destructive", title: "Yuborilmadi", description: (e as Error).message }); }
    finally { setBand(false); }
  }
  if (error) return <p role="alert" className="text-sm text-destructive">{error.message}</p>;
  if (!data) return <div className="flex justify-center py-6"><Loader2 className="h-6 w-6 animate-spin" /></div>;
  const foiz = (n: number, jami: number) => (jami ? Math.round((n / jami) * 100) : 0);
  return (
    <section className="rounded-2xl border bg-card p-4">
      <div className="flex items-baseline justify-between gap-3">
        <h2 className="font-bold">Ota-onalar botda</h2>
        <span className="shrink-0 text-sm tabular-nums"><b className="text-lg">{data.ulangan}</b> / {data.jami}</span>
      </div>
      <div className="mt-2 h-2 overflow-hidden rounded-full bg-muted"><div className="h-full rounded-full bg-emerald-500" style={{ width: `${foiz(data.ulangan, data.jami)}%` }} /></div>
      <p className="mt-3 text-sm text-muted-foreground">{data.yuz ? "Ota-ona QR kodni ochadi, farzandining ismini yozadi, siz tasdiqlaysiz. Keyin bola maktabga kelgani va ketgani uning Telegramiga o'zi boradi."
        : "Ota-ona QR kodni ochadi, farzandining ismini yozadi, siz tasdiqlaysiz. Keyin hafta xulosasi uning Telegramiga o'zi boradi."}</p>
      <div className="mt-3 grid grid-cols-2 gap-2">
        <Button className="h-11 px-2" onClick={() => setVaraqa(true)}><QrCode className="h-4 w-4" /> QR varaqa</Button>
        <Button variant="outline" className="h-11 px-2" disabled={band || !data.guruh} onClick={() => setSora(true)}>{band ? <Loader2 className="h-4 w-4 animate-spin" /> : <Send className="h-4 w-4" />} {data.sinf ? "Sinf guruhiga" : "Guruhlarga"}</Button>
      </div>
      {!data.guruh && <p className="mt-2 text-sm text-muted-foreground">Sinf guruhi botga ulanmagan, shuning uchun guruhga yuborib bo'lmaydi.</p>}
      {data.sinflar.length > 0 && tanla && (
        <details className="group mt-3 border-t pt-1">
          <summary className="flex min-h-11 cursor-pointer list-none items-center justify-between text-sm font-medium text-primary [&::-webkit-details-marker]:hidden">Sinflar bo'yicha <ChevronRight className="h-4 w-4 transition-transform group-open:rotate-90" /></summary>
          <ul className="grid gap-x-6 sm:grid-cols-2">
            {data.sinflar.map((s) => (
              <li key={s.nom}><button type="button" onClick={() => tanla(s.nom)} className="flex min-h-11 w-full items-center gap-3 text-left text-sm">
                <span className="w-12 shrink-0 font-semibold">{s.nom}</span>
                <span className="h-1.5 min-w-0 flex-1 overflow-hidden rounded-full bg-muted"><span className="block h-full rounded-full bg-emerald-500" style={{ width: `${foiz(s.ulangan, s.jami)}%` }} /></span>
                <span className="w-14 shrink-0 text-right tabular-nums text-muted-foreground">{s.ulangan} / {s.jami}</span>
              </button></li>
            ))}
          </ul>
        </details>
      )}
      {varaqa && <VaraqaOyna m={data} yop={() => setVaraqa(false)} />}
      <Sorov savol={!sora ? null : data.sinf ? `${data.sinf} guruhiga taklif yuborilsinmi?` : `${data.guruh} ta sinf guruhiga taklif yuborilsinmi?`} matn="Ota-onalarga botga ulanish tugmasi boradi. Bir guruhga kuniga bir marta yuboriladi." tugma="Yuborish" xavfsiz yop={() => setSora(false)} bajar={() => void guruhga()} />
    </section>
  );
}
