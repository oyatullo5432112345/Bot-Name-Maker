// Modul sertifikati: ko'rish, rasm qilib saqlash va chop etish
import { useEffect, useState } from "react";
import { Download, Loader2, Printer } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { API_BASE, authHeaders } from "@/lib/face";

function chopEt(url: string) {
  const f = document.createElement("iframe");
  f.style.cssText = "position:fixed;width:0;height:0;border:0;right:0;bottom:0";
  f.srcdoc = `<style>@page{size:A4 landscape;margin:8mm}body{margin:0;display:grid;place-items:center;height:100vh}img{max-width:100%;max-height:100vh}</style><img src="${url}">`;
  f.onload = () => { f.contentWindow?.focus(); f.contentWindow?.print(); setTimeout(() => f.remove(), 60_000); };
  document.body.append(f);
}

export function SertifikatOyna({ kod, nom, tr, yop }: { kod: string; nom: string; tr: (s: string) => string; yop: () => void }) {
  const [url, setUrl] = useState("");
  const [xato, setXato] = useState(false);
  useEffect(() => {
    let manzil = "", tirik = true;
    fetch(`${API_BASE}/kurs/modul-sertifikat/${kod}`, { headers: authHeaders() })
      .then((r) => { if (!r.ok) throw new Error(); return r.blob(); })
      .then((b) => { if (tirik) setUrl(manzil = URL.createObjectURL(b)); })
      .catch(() => { if (tirik) setXato(true); });
    return () => { tirik = false; if (manzil) URL.revokeObjectURL(manzil); };
  }, [kod]);

  return (
    <Dialog open onOpenChange={(o) => { if (!o) yop(); }}>
      <DialogContent className="max-h-[92dvh] max-w-3xl overflow-y-auto [&>*]:min-w-0">
        <DialogHeader>
          <DialogTitle>{tr("Sertifikat")}</DialogTitle>
          <DialogDescription>{tr(nom)}. № {kod}</DialogDescription>
        </DialogHeader>
        {url ? <img src={url} alt={tr(`${nom} moduli sertifikati`)} width={1200} height={840} className="h-auto w-full rounded-xl border" />
          : <div className="grid aspect-[1200/840] w-full place-items-center rounded-xl border text-sm text-muted-foreground">{xato ? tr("Sertifikatni yuklab bo'lmadi. Internetni tekshirib, qayta oching.") : <Loader2 className="h-7 w-7 animate-spin" />}</div>}
        <div className="grid grid-cols-2 gap-2">
          <Button asChild className="h-12" aria-disabled={!url}><a href={url || undefined} download={`sertifikat-${kod}.png`}><Download className="h-4 w-4" /> {tr("Saqlash")}</a></Button>
          <Button variant="outline" className="h-12" disabled={!url} onClick={() => chopEt(url)}><Printer className="h-4 w-4" /> {tr("Chop etish")}</Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}
