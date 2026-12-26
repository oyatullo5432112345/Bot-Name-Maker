// Rahbariyat: maktab qaysi tizimda baholaydi
import { useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { Settings2 } from "lucide-react";
import { Tanlov } from "@/components/forma";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { useToast } from "@/hooks/use-toast";
import { api } from "@/lib/face";
import { QOIDA } from "./fan-natija";

export const nomi = (dan: number | null) => (dan === null ? "5 ballik" : dan === 1 ? "BSB va CHSB, hamma sinf" : `BSB va CHSB, ${dan}–11-sinflar`);

export const TIZIMLAR = [["0", "5 ballik"], ["5", "BSB va CHSB, 5–11-sinflar"], ["1", "BSB va CHSB, hamma sinf"]] as const;

export function MezonSozlama({ dan }: { dan: number | null }) {
  const qc = useQueryClient();
  const { toast } = useToast();
  const [ochiq, setOchiq] = useState(false);
  const [q, setQ] = useState<string>(String(dan ?? 0));
  async function saqla() {
    try {
      await api("/mezon/sozlama", { method: "PATCH", body: JSON.stringify({ dan: Number(q) || null }) });
      await qc.invalidateQueries({ queryKey: ["mezon-holat"] });
      toast({ title: "Baholash tizimi saqlandi" }); setOchiq(false);
    } catch (e) { toast({ variant: "destructive", title: "Saqlanmadi", description: (e as Error).message }); }
  }
  return (
    <>
      <button type="button" onClick={() => { setQ(String(dan ?? 0)); setOchiq(true); }} className="flex min-h-14 w-full items-center gap-3 px-4 py-2.5 text-left">
        <Settings2 className="h-5 w-5 shrink-0 text-muted-foreground" />
        <span className="min-w-0 flex-1"><span className="block text-sm text-muted-foreground">Maktab qanday baholaydi</span><span className="block font-semibold">{nomi(dan)}</span></span>
        <span className="shrink-0 text-sm font-medium text-primary">O'zgartirish</span>
      </button>
      <Dialog open={ochiq} onOpenChange={setOchiq}>
        <DialogContent className="max-w-md">
          <DialogHeader><DialogTitle>Maktab qanday baholaydi</DialogTitle><DialogDescription>Butun maktab uchun. Qo'yilgan baho va ballar o'chmaydi.</DialogDescription></DialogHeader>
          <Tanlov nom="Baholash tizimi" qiymat={q} tanla={setQ} variantlar={TIZIMLAR} />
          {q !== "0" && <p className="text-sm text-muted-foreground">{QOIDA}</p>}
          <Button className="h-12 w-full text-base" disabled={q === String(dan ?? 0)} onClick={() => void saqla()}>Saqlash</Button>
        </DialogContent>
      </Dialog>
    </>
  );
}
