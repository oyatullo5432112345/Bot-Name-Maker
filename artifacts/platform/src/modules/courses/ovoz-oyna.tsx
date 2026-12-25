// Ovoz sozlamalari: kim o'qishi, tezligi, balandligi va subtitr kattaligi. Tanlov qurilmada saqlanadi.
import { useEffect, useRef, useState, type ReactNode } from "react";
import { Square, Volume2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Switch } from "@/components/ui/switch";
import type { Slayd } from "./modul-turlari";
import { TEZLIK, gapOqi, gaplarga, useTelefonOvozlari, type OvozSozlama } from "./ovoz";

const KIMLAR = [["ayol", "Ayol ovozi"], ["erkak", "Erkak ovozi"], ["telefon", "Telefon ovozi"]] as const;
const foiz = (n: number) => `${Math.round(n * 100)}%`;

export function OvozOyna({ s, ozgartir, namuna, tr, yop }: { s: OvozSozlama; ozgartir: (y: Partial<OvozSozlama>) => void; /** Sinab ko'rish uchun slayd */ namuna: Slayd | undefined; tr: (x: string) => string; yop: () => void }) {
  const telefon = useTelefonOvozlari();
  const [sinov, setSinov] = useState(false);
  const audio = useRef<HTMLAudioElement>(null);
  const fayl = s.kim === "telefon" ? undefined : namuna?.ovozlar?.[s.kim].fayl;

  // Sozlama o'zgarsa namuna yangi ovoz bilan boshidan o'qiladi
  useEffect(() => {
    if (!sinov) return;
    const a = audio.current;
    if (fayl && a) {
      a.currentTime = 0;
      a.play().catch((e: Error) => { if (e.name !== "AbortError") setSinov(false); });
      return () => a.pause();
    }
    if (!telefon.length) { setSinov(false); return; }
    const gap = gaplarga(namuna?.matn ?? "Assalomu alaykum! Darsga xush kelibsiz.")[0]!;
    return gapOqi(gap, { ...s, ovoz: telefon.find((v) => v.voiceURI === s.telefon) ?? telefon[0] ?? null, ovozsiz: false }, () => setSinov(false));
  }, [sinov, fayl, s.kim, s.telefon, s.ton]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { const a = audio.current; if (a) { a.volume = s.balandlik; a.playbackRate = s.tezlik; } }, [s.balandlik, s.tezlik, sinov, fayl]);

  return (
    <Dialog open onOpenChange={(o) => { if (!o) yop(); }}>
      <DialogContent className="max-h-[90dvh] max-w-md overflow-y-auto">
        <DialogHeader>
          <DialogTitle>{tr("Ovoz sozlamalari")}</DialogTitle>
          <DialogDescription>{tr("Tanlovingiz shu qurilmada saqlanadi.")}</DialogDescription>
        </DialogHeader>

        <div role="radiogroup" aria-label={tr("Kim o'qisin")} className="grid grid-cols-3 gap-2">
          {KIMLAR.map(([kim, nom]) => (
            <button key={kim} type="button" role="radio" aria-checked={s.kim === kim} onClick={() => ozgartir({ kim })}
              className={`min-h-14 rounded-2xl border-2 px-2 text-sm font-semibold leading-tight transition-colors ${s.kim === kim ? "border-primary bg-primary/10" : "hover:border-primary/50"}`}>{tr(nom)}</button>
          ))}
        </div>

        {s.kim === "telefon" && (telefon.length ? (
          <div className="space-y-4">
            <Select value={telefon.some((v) => v.voiceURI === s.telefon) ? s.telefon : telefon[0]!.voiceURI} onValueChange={(v) => ozgartir({ telefon: v })}>
              <SelectTrigger className="h-12" aria-label={tr("Telefondagi ovoz")}><SelectValue /></SelectTrigger>
              <SelectContent>{telefon.map((v) => <SelectItem key={v.voiceURI} value={v.voiceURI}>{v.name} ({v.lang})</SelectItem>)}</SelectContent>
            </Select>
            <Surgich nom={tr("Ovoz toni")} qiymat={s.ton} kam={0.5} kop={1.5} matn={foiz(s.ton)} ozgar={(ton) => ozgartir({ ton })} />
          </div>
        ) : <p className="rounded-2xl bg-amber-500/15 p-3 text-sm">{tr("Bu qurilmada o'zbekcha matnni o'qiydigan ovoz yo'q. Ayol yoki erkak ovozini tanlang.")}</p>)}

        <Qator nom={tr("Tezlik")}>
          <div className="grid grid-cols-4 gap-1 rounded-xl bg-muted p-1">
            {TEZLIK.map((t) => <button key={t} type="button" aria-pressed={s.tezlik === t} onClick={() => ozgartir({ tezlik: t })} className={`h-10 min-w-12 rounded-lg text-sm font-semibold tabular-nums ${s.tezlik === t ? "bg-primary text-primary-foreground" : ""}`}>{t}x</button>)}
          </div>
        </Qator>
        <Surgich nom={tr("Balandlik")} qiymat={s.balandlik} kam={0} kop={1} matn={foiz(s.balandlik)} ozgar={(balandlik) => ozgartir({ balandlik })} />
        <Qator nom={tr("Subtitr yirik bo'lsin")}><Switch checked={s.kattaMatn} onCheckedChange={(kattaMatn) => ozgartir({ kattaMatn })} aria-label={tr("Subtitr yirik bo'lsin")} /></Qator>

        <div className="grid grid-cols-2 gap-2">
          <Button variant="outline" className="h-12" disabled={s.kim === "telefon" && !telefon.length} onClick={() => setSinov(!sinov)}>
            {sinov ? <Square className="h-4 w-4 fill-current" /> : <Volume2 className="h-5 w-5" />} {tr(sinov ? "To'xtatish" : "Sinab ko'rish")}
          </Button>
          <Button className="h-12" onClick={yop}>{tr("Tayyor")}</Button>
        </div>
        {fayl && <audio ref={audio} src={fayl} preload="none" onEnded={() => setSinov(false)} onError={() => setSinov(false)} />}
      </DialogContent>
    </Dialog>
  );
}

function Qator({ nom, children }: { nom: string; children: ReactNode }) {
  return <div className="flex flex-wrap items-center justify-between gap-2"><span className="font-medium">{nom}</span>{children}</div>;
}

function Surgich({ nom, qiymat, kam, kop, matn, ozgar }: { nom: string; qiymat: number; kam: number; kop: number; matn: string; ozgar: (n: number) => void }) {
  return (
    <label className="block">
      <span className="flex justify-between font-medium">{nom}<span className="tabular-nums text-muted-foreground">{matn}</span></span>
      <input type="range" min={kam} max={kop} step={0.05} value={qiymat} onChange={(e) => ozgar(Number(e.target.value))} className="mt-1 h-8 w-full cursor-pointer accent-[hsl(var(--primary))]" />
    </label>
  );
}
