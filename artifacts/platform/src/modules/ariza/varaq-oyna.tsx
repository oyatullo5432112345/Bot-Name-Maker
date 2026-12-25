// Sababli kelmaganlik varaqasi: oynada ko'rinadi, PDF qilib olinadi
import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { Download, ExternalLink, Loader2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { useToast } from "@/hooks/use-toast";
import { API_BASE, authHeaders } from "@/lib/face";

async function ol(id: string, tur: "pdf" | "rasm", kalit?: string): Promise<{ fayl: Blob; dmed: string | null }> {
  const r = await fetch(`${API_BASE}/sababli/${encodeURIComponent(id)}/varaq?tur=${tur}`, { headers: kalit ? { "X-Ota-Ona": kalit } : authHeaders() });
  if (!r.ok) throw new Error(((await r.json().catch(() => null)) as { error?: string } | null)?.error ?? "Varaqa ochilmadi");
  return { fayl: await r.blob(), dmed: r.headers.get("X-Dmed-Hujjat") };
}

export function VaraqOyna({ id, izoh, kalit, yop }: { id: string; izoh?: string; kalit?: string; yop: () => void }) {
  const { toast } = useToast();
  const [band, setBand] = useState(false);
  const { data, error } = useQuery<{ rasm: string; dmed: string | null }, Error>({
    queryKey: ["sababli-varaq", id, kalit], retry: false, gcTime: 0,
    queryFn: async () => { const { fayl, dmed } = await ol(id, "rasm", kalit); return new Promise((ok, yoq) => { const f = new FileReader(); f.onload = () => ok({ rasm: String(f.result), dmed }); f.onerror = () => yoq(new Error("Varaqa ochilmadi")); f.readAsDataURL(fayl); }); },
  });
  async function yukla() {
    setBand(true);
    try {
      const url = URL.createObjectURL((await ol(id, "pdf", kalit)).fayl), a = Object.assign(document.createElement("a"), { href: url, download: "sababli-varaqa.pdf" });
      document.body.appendChild(a); a.click(); a.remove();
      setTimeout(() => URL.revokeObjectURL(url), 10_000);
    } catch (e) { toast({ variant: "destructive", title: (e as Error).message }); }
    setBand(false);
  }
  return (
    <Dialog open onOpenChange={(o) => { if (!o) yop(); }}>
      <DialogContent className="flex max-h-[94dvh] max-w-xl flex-col">
        <DialogHeader><DialogTitle>Sababli kelmaganlik varaqasi</DialogTitle><DialogDescription className={izoh ? "" : "sr-only"}>{izoh ?? "PDF"}</DialogDescription></DialogHeader>
        <div className="min-h-0 flex-1 overflow-y-auto">
          {error ? <p role="alert" className="text-destructive">{error.message}</p> : data ? <img src={data.rasm} alt="Sababli kelmaganlik varaqasi" className="w-full rounded-lg border" /> : <Loader2 className="mx-auto my-16 h-7 w-7 animate-spin" />}
        </div>
        {data?.dmed && <Button asChild variant="outline" className="h-12 w-full shrink-0 text-base"><a href={data.dmed} target="_blank" rel="noopener noreferrer"><ExternalLink className="h-5 w-5" /> DMED asl hujjati</a></Button>}
        <Button className="h-12 w-full shrink-0 text-base" disabled={band || !data} onClick={() => void yukla()}>{band ? <Loader2 className="h-5 w-5 animate-spin" /> : <Download className="h-5 w-5" />} PDF yuklab olish</Button>
      </DialogContent>
    </Dialog>
  );
}
