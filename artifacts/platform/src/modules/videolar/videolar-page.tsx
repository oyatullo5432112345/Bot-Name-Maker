// O'quvchi: videoni shu yerda ko'rib savolga javob beradi. Instagram va YouTube havolalari uchun tanga berilmaydi.
import { useRef, useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { CheckCircle2, ExternalLink, Loader2 } from "lucide-react";
import { BolimSarlavha, BoshRasm } from "@/components/bolim-sarlavha";
import { Button } from "@/components/ui/button";
import { useToast } from "@/hooks/use-toast";
import { api, API_BASE } from "@/lib/face";
import { useVideolar, type Video } from "./video-karta";

function Havolalar({ v }: { v: Video }) {
  const bor = ([["Instagram", v.instagram], ["YouTube", v.youtube]] as const).filter(([, h]) => h);
  if (!bor.length) return null;
  return (
    <div className="space-y-3 border-t p-4">
      <p className="text-sm leading-snug text-muted-foreground"><b className="block text-base text-foreground">🎬 Yangi videomiz chiqdi!</b><span>Ko'ring va fikringizni o'z so'zingiz bilan yozing: nima yoqdi, keyingi video nima haqida bo'lsin?</span></p>
      <div className="flex gap-2">
        {bor.map(([nom, h]) => <Button key={nom} asChild variant="outline" className="h-11 min-w-0 flex-1"><a href={h!} target="_blank" rel="noreferrer">{nom} <ExternalLink className="h-4 w-4" /></a></Button>)}
      </div>
    </div>
  );
}

function VideoBlok({ v, tanga }: { v: Video; tanga: number }) {
  const qc = useQueryClient();
  const { toast } = useToast();
  const video = useRef<HTMLVideoElement>(null);
  const boshlangan = useRef<Promise<unknown> | null>(null);
  const [tugadi, setTugadi] = useState(false), [band, setBand] = useState<number | null>(null);
  const kutilyapti = !!v.savol && !v.olindi;

  const boshla = () => {
    if (!kutilyapti || boshlangan.current) return;
    boshlangan.current = api(`/videolar/${v.id}/boshla`, { method: "POST" }).catch(() => { boshlangan.current = null; });
  };
  const qayta = () => { boshlangan.current = null; setTugadi(false); if (video.current) video.current.currentTime = 0; };
  const javob = async (i: number) => {
    setBand(i);
    try {
      await boshlangan.current;
      const r = await api<{ togri: boolean; tanga: number }>(`/videolar/${v.id}/javob`, { method: "POST", body: JSON.stringify({ javob: i }) });
      if (r.togri) {
        toast({ title: r.tanga ? `🪙 +${r.tanga} tanga!` : "To'g'ri javob" });
        for (const k of ["videolar", "tanga-my", "tanga-shop", "tanga-layout", "tanga-leaderboard"]) void qc.invalidateQueries({ queryKey: [k] });
      } else { toast({ variant: "destructive", title: "Javob noto'g'ri", description: "Videoni yana bir marta ko'rib, qayta urinib ko'ring." }); qayta(); }
    } catch (e) {
      toast({ variant: "destructive", title: "Bo'lmadi", description: (e as Error).message });
      if ((e as { status?: number }).status === 409) qayta();
    }
    setBand(null);
  };

  return (
    <article className="overflow-hidden rounded-2xl border bg-card">
      <h2 className="mx-4 my-3 line-clamp-2 break-words text-lg font-bold leading-snug">{v.sarlavha}</h2>
      {v.fayl && <video ref={video} src={`${API_BASE}/videolar/fayl/${v.fayl}`} poster={`${API_BASE}/videolar/rasm/${v.fayl}`} controls controlsList="nodownload" playsInline preload="none"
        onPlay={boshla} onEnded={() => setTugadi(true)} aria-label={v.sarlavha} className="max-h-[60vh] min-h-44 w-full bg-black object-contain" />}
      {v.savol && (
        <div className="p-4">
          {v.olindi ? <p className="flex items-center gap-2 font-semibold text-emerald-600 dark:text-emerald-400"><CheckCircle2 className="h-5 w-5 shrink-0" /> {tanga} tanga oldingiz</p>
            : !tugadi ? <p className="text-sm leading-snug text-muted-foreground">Videoni oxirigacha ko'ring, keyin savol chiqadi. To'g'ri javobga <b className="text-amber-600 dark:text-amber-400">{tanga} tanga</b>.</p>
            : (
              <div className="space-y-3">
                <p className="break-words font-semibold leading-snug">{v.savol}</p>
                <div className="grid gap-2">
                  {v.variantlar.map((x, i) => <Button key={i} variant="outline" disabled={band !== null} onClick={() => void javob(i)} className="h-auto min-h-12 justify-start whitespace-normal break-words px-4 py-2.5 text-left text-base">{band === i && <Loader2 className="h-4 w-4 animate-spin" />}{x}</Button>)}
                </div>
              </div>
            )}
        </div>
      )}
      <Havolalar v={v} />
    </article>
  );
}

export default function VideolarPage() {
  const { data, error } = useVideolar();
  return (
    <div className="mx-auto max-w-5xl space-y-4 pb-12">
      <BolimSarlavha rasm="video" nom="Videolar" izoh={data ? `Savolga to'g'ri javob bersangiz, ${data.tanga} tanga` : undefined} />
      {error ? <p role="alert" className="rounded-2xl border bg-card p-4 text-destructive">{error.message}</p>
        : !data ? <Loader2 className="mx-auto my-16 h-7 w-7 animate-spin text-muted-foreground" />
        : !data.videolar.length ? <div className="rounded-2xl border bg-card p-8 text-center"><BoshRasm rasm="video" /><p className="font-semibold">Hali video yo'q</p></div>
        : <div className="grid items-start gap-4 lg:grid-cols-2">{data.videolar.map((v) => <VideoBlok key={v.id} v={v} tanga={data.tanga} />)}</div>}
    </div>
  );
}
