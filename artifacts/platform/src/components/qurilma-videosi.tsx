// Qurilmani noldan ulash videolari (ovozli). Videolar scripts/kurs-video da yasaladi.
import { useState } from "react";
import { PlayCircle } from "lucide-react";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";

const VIDEOLAR = {
  turniket: { nom: "Turniketni ulash", vaqt: "3:37" },
  kamera: { nom: "Kuzatuv kamerasini ulash", vaqt: "3:20" },
  planshet: { nom: "Face ID planshetini ulash", vaqt: "3:01" },
} as const;
type Tur = keyof typeof VIDEOLAR;
const manzil = (t: Tur, kengaytma: "mp4" | "webp") => `${import.meta.env.BASE_URL}video/qurilma/qurilma-${t}.${kengaytma}`;

function Pleer({ tur, onClose }: { tur: Tur; onClose: () => void }) {
  return (
    <Dialog open onOpenChange={(o) => { if (!o) onClose(); }}>
      <DialogContent aria-describedby={undefined} className="max-h-[92dvh] max-w-xl gap-3 overflow-y-auto p-4">
        <DialogHeader className="pr-8 text-left"><DialogTitle>{VIDEOLAR[tur].nom}</DialogTitle></DialogHeader>
        <video src={manzil(tur, "mp4")} poster={manzil(tur, "webp")} controls autoPlay playsInline preload="metadata" className="aspect-[96/89] w-full rounded-xl bg-black" />
      </DialogContent>
    </Dialog>
  );
}

/** Ulash oynalaridagi bitta qator */
export function VideoQator({ tur }: { tur: Tur }) {
  const [ochiq, setOchiq] = useState(false);
  return (
    <>
      <button type="button" onClick={() => setOchiq(true)} className="flex min-h-14 w-full items-center gap-3 rounded-2xl border bg-card p-2 pr-4 text-left transition-colors hover:border-primary">
        <img src={manzil(tur, "webp")} alt="" width={80} height={74} loading="lazy" className="h-12 w-14 shrink-0 rounded-lg object-cover" />
        <span className="min-w-0 flex-1"><b className="block font-semibold leading-snug">Qanday ulanadi</b><span className="text-sm text-muted-foreground">Video, {VIDEOLAR[tur].vaqt}</span></span>
        <PlayCircle className="h-6 w-6 shrink-0 text-primary" />
      </button>
      {ochiq && <Pleer tur={tur} onClose={() => setOchiq(false)} />}
    </>
  );
}

/** Video qo'llanmalar sahifasidagi bo'lim */
export function QurilmaVideolari() {
  const [tur, setTur] = useState<Tur | null>(null);
  return (
    <section>
      <h2 className="mb-3 text-lg font-bold">Qurilmalarni ulash</h2>
      <div className="grid gap-3 sm:grid-cols-3">
        {(Object.keys(VIDEOLAR) as Tur[]).map((t) => (
          <button key={t} type="button" onClick={() => setTur(t)} className="group flex items-center gap-3 overflow-hidden rounded-2xl border bg-card p-2 text-left shadow-sm transition-colors hover:border-primary sm:block sm:p-0">
            <span className="relative block w-32 shrink-0 overflow-hidden rounded-xl sm:w-full sm:rounded-none">
              <img src={manzil(t, "webp")} alt="" width={480} height={445} loading="lazy" className="aspect-[96/89] w-full object-cover" />
              <PlayCircle aria-hidden className="absolute bottom-2 right-2 h-8 w-8 rounded-full bg-blue-700 text-white" />
            </span>
            <span className="min-w-0 flex-1 sm:block sm:p-4"><b className="block leading-snug">{VIDEOLAR[t].nom}</b><span className="text-sm text-muted-foreground">{VIDEOLAR[t].vaqt}</span></span>
          </button>
        ))}
      </div>
      {tur && <Pleer tur={tur} onClose={() => setTur(null)} />}
    </section>
  );
}
