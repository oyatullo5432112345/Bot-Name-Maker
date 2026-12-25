// Kurs sertifikati: ko'rish, rasm qilib saqlash va chop etish
import { useEffect, useState } from "react";
import { Award, Download, Loader2, Printer, Send } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { API_BASE, authHeaders } from "@/lib/face";
import { faylSaqla } from "@/lib/fayl-saqla";
import { telegramOynasi } from "@/lib/telegram-webapp";

function chopEt(url: string) {
  const f = document.createElement("iframe");
  f.style.cssText = "position:fixed;width:0;height:0;border:0;right:0;bottom:0";
  f.srcdoc = `<style>@page{size:A4 landscape;margin:0}body{margin:0;display:grid;place-items:center;height:100vh}img{max-width:100%;max-height:100vh}</style><img src="${url}">`;
  f.onload = () => { f.contentWindow?.focus(); f.contentWindow?.print(); setTimeout(() => f.remove(), 60_000); };
  document.body.append(f);
}

interface Props { kod: string; nom: string; tr: (s: string) => string; yop: () => void; /** Hisobotdan ochilganda: sertifikat egasining ismi */ egasi?: string }

export function SertifikatOyna({ kod, nom, tr, yop, egasi }: Props) {
  const [fayl, setFayl] = useState<Blob>();
  const telegramda = telegramOynasi();
  const [url, setUrl] = useState("");
  const [xato, setXato] = useState(false);
  const [ketyapti, setKetyapti] = useState(false);
  const saqla = async () => {
    setKetyapti(true);
    await faylSaqla(fayl!, `sertifikat-${(egasi ?? kod).replace(/[^\p{L}\p{N}]+/gu, "-")}.jpg`);
    setKetyapti(false);
  };
  useEffect(() => {
    let manzil = "", tirik = true;
    fetch(`${API_BASE}/kurs/sertifikat${egasi ? `/${kod}` : ""}`, { headers: authHeaders() })
      .then((r) => { if (!r.ok) throw new Error(); return r.blob(); })
      .then((b) => { if (tirik) { setFayl(b); setUrl(manzil = URL.createObjectURL(b)); } })
      .catch(() => { if (tirik) setXato(true); });
    return () => { tirik = false; if (manzil) URL.revokeObjectURL(manzil); };
  }, [kod, egasi]);

  return (
    <Dialog open onOpenChange={(o) => { if (!o) yop(); }}>
      <DialogContent className="max-h-[92dvh] max-w-3xl overflow-y-auto [&>*]:min-w-0">
        <DialogHeader>
          <DialogTitle>{egasi ?? tr("Sertifikat")}</DialogTitle>
          <DialogDescription>{tr(nom)}. № {kod}</DialogDescription>
        </DialogHeader>
        {url ? <img src={url} alt={tr(`${nom} sertifikati`)} width={1200} height={849} className="h-auto w-full rounded-sm border shadow-md" />
          : <div className="grid aspect-[1200/849] w-full place-items-center rounded-xl border text-sm text-muted-foreground">{xato ? tr("Sertifikatni yuklab bo'lmadi. Internetni tekshirib, qayta oching.") : <Loader2 className="h-7 w-7 animate-spin" />}</div>}
        <div className="grid auto-cols-fr grid-flow-col gap-2">
          <Button className="h-12" disabled={!fayl || ketyapti} onClick={() => void saqla()}>
            {ketyapti ? <Loader2 className="h-4 w-4 animate-spin" /> : telegramda ? <Send className="h-4 w-4" /> : <Download className="h-4 w-4" />} {tr(telegramda ? "Telegramimga yuborish" : "Saqlash")}
          </Button>
          {/* Telegram ichida chop etish oynasi ochilmaydi */}
          {!telegramda && <Button variant="outline" className="h-12" disabled={!url} onClick={() => chopEt(url)}><Printer className="h-4 w-4" /> {tr("Chop etish")}</Button>}
        </div>
      </DialogContent>
    </Dialog>
  );
}

/** Hisobot qatoridagi "Sertifikat olgan": bosilsa sertifikat ochiladi, saqlanadi yoki chop etiladi */
export function SertifikatOlgan({ kod, sana, egasi }: { kod: string; sana: string; egasi: string }) {
  const [ochiq, setOchiq] = useState(false);
  return (
    <>
      <button type="button" onClick={() => setOchiq(true)} aria-label={`${egasi}: sertifikatni ochish`}
        className="mt-2 flex min-h-11 w-full items-center gap-2 rounded-xl border border-emerald-600/40 px-3 text-left text-sm font-medium text-emerald-700 transition-colors hover:bg-emerald-600/10 dark:text-emerald-400">
        <Award className="h-4 w-4 shrink-0" /><span className="min-w-0 flex-1"><span>Sertifikat</span> {sana}</span><Download className="h-4 w-4 shrink-0" />
      </button>
      {ochiq && <SertifikatOyna kod={kod} egasi={egasi} nom="Onlayn kurs" tr={(s) => s} yop={() => setOchiq(false)} />}
    </>
  );
}
