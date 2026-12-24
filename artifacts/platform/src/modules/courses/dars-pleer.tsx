// Ovozli dars pleyeri: video bo'lsa video, bo'lmasa ovozli slaydlar. Subtitr, tezlik, ovozni o'chirish va matn ko'rinishi bor.
import { useEffect, useRef, useState } from "react";
import { FileText, Pause, Play, RotateCcw, SkipBack, SkipForward, Volume2, VolumeX } from "lucide-react";
import { Button } from "@/components/ui/button";
import { bolimRasmi, type BolimRasm } from "@/components/bolim-sarlavha";
import type { Slayd } from "./modul-turlari";
import { gapOqi, gaplarga, useOvoz } from "./ovoz";

const TEZLIK = [0.75, 1, 1.25, 1.5];
const rasm = (r: string) => (r === "oquvchi" ? `${import.meta.env.BASE_URL}imagine/kirish/sumka.webp` : bolimRasmi(r as BolimRasm));

export function DarsPleer({ video, slaydlar, tr, korildi }: { video: string | null; slaydlar: Slayd[]; tr: (s: string) => string; korildi: () => void }) {
  const [videoXato, setVideoXato] = useState(false);
  const [matnOchiq, setMatnOchiq] = useState(false);
  const [joy, setJoy] = useState({ slayd: 0, gap: 0 });
  const [oynayapti, setOynayapti] = useState(false);
  const [tugadi, setTugadi] = useState(false);
  const [ovozsiz, setOvozsiz] = useState(false);
  const [tezlik, setTezlik] = useState(1);
  const ovoz = useOvoz();
  const audio = useRef<HTMLAudioElement>(null);
  const s = slaydlar[joy.slayd]!;
  const gaplar = gaplarga(s.matn);
  const oxirgi = joy.slayd === slaydlar.length - 1;
  const [audioXato, setAudioXato] = useState(false);
  const fayl = s.audio && !audioXato ? s.audio : null;
  /** Gap fayl ichida boshlanadigan soniya. Aniq vaqt yozilmagan bo'lsa harf soniga qarab taxmin qilinadi */
  const gapVaqti = (gap: number, davom: number) => s.vaqt?.[gap] ?? (davom * gaplar.slice(0, gap).join(" ").length) / s.matn.length;

  useEffect(() => { if (oxirgi) korildi(); }, [oxirgi]); // eslint-disable-line react-hooks/exhaustive-deps

  const slaydTugadi = () => {
    if (oxirgi) { setOynayapti(false); setTugadi(true); } else setJoy({ slayd: joy.slayd + 1, gap: 0 });
  };

  // Ovoz fayli yo'q bo'lsa gapma-gap o'qiladi
  useEffect(() => {
    if (!oynayapti || fayl) return;
    return gapOqi(gaplar[joy.gap]!, { ovoz, ovozsiz, tezlik }, () => {
      if (joy.gap + 1 < gaplar.length) setJoy({ ...joy, gap: joy.gap + 1 }); else slaydTugadi();
    });
  }, [oynayapti, joy, fayl, ovoz, ovozsiz, tezlik]); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    const a = audio.current;
    if (!a || !fayl) return;
    a.playbackRate = tezlik;
    // Tez-tez bosilganda chiqadigan AbortError xato emas
    if (oynayapti) a.play().catch((e: Error) => { if (e.name !== "AbortError") setAudioXato(true); }); else a.pause();
  }, [oynayapti, fayl, tezlik, joy.slayd]);

  const otish = (slayd: number, gap = 0) => {
    setTugadi(false);
    setJoy({ slayd: Math.min(slaydlar.length - 1, Math.max(0, slayd)), gap });
    const a = audio.current;
    if (a && fayl && slayd === joy.slayd && a.duration) a.currentTime = gapVaqti(gap, a.duration);
  };
  // Fayldan o'qilganda subtitr vaqtga qarab suriladi
  const audioVaqt = (a: HTMLAudioElement) => {
    if (!a.duration) return;
    const gap = gaplar.findLastIndex((_, i) => gapVaqti(i, a.duration) <= a.currentTime + 0.05);
    if (gap >= 0 && gap !== joy.gap) setJoy({ ...joy, gap });
  };
  const bosish = () => {
    if (tugadi) otish(0);
    setOynayapti(!oynayapti);
  };

  const skript = matnOchiq && (
    <ol className="space-y-3 rounded-2xl border bg-card p-4">
      {slaydlar.map((x, i) => (
        <li key={x.sarlavha}>
          <h3 className="font-semibold">{tr(x.sarlavha)}</h3>
          <p className="leading-relaxed text-muted-foreground">
            {gaplarga(x.matn).map((g, j) => (
              <button key={j} type="button" disabled={!!video && !videoXato} onClick={() => otish(i, j)}
                className={`rounded px-0.5 text-left ${i === joy.slayd && j === joy.gap && oynayapti ? "bg-primary/20 text-foreground" : ""}`}>{tr(g)} </button>
            ))}
          </p>
        </li>
      ))}
    </ol>
  );
  const matnTugma = (
    <Button variant="outline" className="h-11" aria-pressed={matnOchiq} onClick={() => setMatnOchiq(!matnOchiq)}>
      <FileText className="h-4 w-4" /> {tr(matnOchiq ? "Matnni yopish" : "Matnini o'qish")}
    </Button>
  );

  if (video && !videoXato) {
    return (
      <div className="space-y-3">
        <video src={video} controls playsInline preload="metadata" className="aspect-video w-full rounded-3xl bg-black" onEnded={korildi} onError={() => setVideoXato(true)} />
        <div className="flex flex-wrap gap-2">{matnTugma}<Button variant="ghost" className="h-11" onClick={korildi}>{tr("Ko'rib bo'ldim")}</Button></div>
        {skript}
      </div>
    );
  }

  return (
    <div className="space-y-3">
      <section aria-label={tr("Ovozli dars")} className="overflow-hidden rounded-3xl bg-[linear-gradient(135deg,#0d2478,#1d4fd0_70%,#2f7be6)] text-white shadow-lg shadow-blue-950/20">
        <div className="flex gap-1.5 px-4 pt-4">
          {slaydlar.map((x, i) => (
            <button key={x.sarlavha} type="button" aria-label={tr(`${i + 1}-qism: ${x.sarlavha}`)} aria-current={i === joy.slayd} onClick={() => otish(i)} className="flex h-8 flex-1 items-center cursor-pointer">
              <span className="h-1.5 w-full overflow-hidden rounded-full bg-white/25">
                <span className="block h-full rounded-full bg-white transition-[width] duration-300"
                  style={{ width: i < joy.slayd || tugadi ? "100%" : i > joy.slayd ? "0%" : `${((joy.gap + (oynayapti ? 1 : 0)) / gaplar.length) * 100}%` }} />
              </span>
            </button>
          ))}
        </div>
        <div key={joy.slayd} className="flex min-h-[21rem] flex-col items-center px-5 pb-4 pt-2 text-center motion-safe:animate-in motion-safe:fade-in motion-safe:duration-500 sm:min-h-80">
          <img src={rasm(s.rasm)} alt="" className={`h-32 w-32 object-contain drop-shadow-[0_12px_14px_rgba(4,12,50,.4)] sm:h-40 sm:w-40 ${oynayapti ? "dars-rasm" : ""}`} />
          <h2 className="mt-3 text-xl font-bold leading-tight">{tr(s.sarlavha)}</h2>
          <p aria-live="off" className="mt-2 flex min-h-20 max-w-prose items-center text-lg leading-snug text-white/95">{tr(gaplar[joy.gap] ?? "")}</p>
        </div>
        <div className="flex items-center justify-between gap-1 bg-black/20 px-3 py-2">
          <button type="button" onClick={() => setTezlik(TEZLIK[(TEZLIK.indexOf(tezlik) + 1) % TEZLIK.length]!)} aria-label={tr(`Tezlik ${tezlik}`)}
            className="h-12 w-14 rounded-xl text-base font-semibold tabular-nums hover:bg-white/15 cursor-pointer">{tezlik}x</button>
          <div className="flex items-center gap-1">
            <Tugma nom={tr("Oldingi qism")} bos={() => otish(joy.slayd - 1)} ochiq={joy.slayd > 0}><SkipBack className="h-5 w-5" /></Tugma>
            <button type="button" onClick={bosish} aria-label={tr(oynayapti ? "To'xtatish" : tugadi ? "Boshidan" : "Eshitish")}
              className="grid h-14 w-14 place-items-center rounded-full bg-white text-blue-800 shadow-lg transition-transform active:scale-95 cursor-pointer">
              {oynayapti ? <Pause className="h-7 w-7 fill-current" /> : tugadi ? <RotateCcw className="h-6 w-6" /> : <Play className="ml-0.5 h-7 w-7 fill-current" />}
            </button>
            <Tugma nom={tr("Keyingi qism")} bos={() => otish(joy.slayd + 1)} ochiq={!oxirgi}><SkipForward className="h-5 w-5" /></Tugma>
          </div>
          <Tugma nom={tr(ovozsiz ? "Ovozni yoqish" : "Ovozni o'chirish")} bos={() => setOvozsiz(!ovozsiz)} ochiq>{ovozsiz ? <VolumeX className="h-6 w-6" /> : <Volume2 className="h-6 w-6" />}</Tugma>
        </div>
        {fayl && <audio ref={audio} src={fayl} muted={ovozsiz} preload="auto" onEnded={slaydTugadi} onError={() => setAudioXato(true)} onTimeUpdate={(e) => audioVaqt(e.currentTarget)} />}
      </section>
      {!fayl && !ovoz && <p className="text-sm text-muted-foreground">{tr("Bu telefonda o'zbekcha ovoz topilmadi. Dars subtitr bilan ko'rsatiladi.")}</p>}
      {matnTugma}
      {skript}
    </div>
  );
}

function Tugma({ nom, bos, ochiq, children }: { nom: string; bos: () => void; ochiq: boolean; children: React.ReactNode }) {
  return <button type="button" aria-label={nom} onClick={bos} disabled={!ochiq} className="grid h-12 w-12 place-items-center rounded-xl hover:bg-white/15 disabled:opacity-35 cursor-pointer">{children}</button>;
}
