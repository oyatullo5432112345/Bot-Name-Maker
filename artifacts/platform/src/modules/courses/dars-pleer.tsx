// Ovozli dars pleyeri: ovozli slaydlar, videosi bor modulda avval video turadi (xohlagan odam slaydga o'tadi). Qismlar tartib bilan eshitiladi, to'xtagan joyi eslab qolinadi.
import { useEffect, useRef, useState, type ReactNode } from "react";
import { Clapperboard, FileText, Headphones, Lock, Pause, Play, RotateCcw, SkipBack, SkipForward, SlidersHorizontal, Volume2, VolumeX } from "lucide-react";
import { Button } from "@/components/ui/button";
import { bolimRasmi } from "@/components/bolim-sarlavha";
import { kursSurati, type Slayd } from "./modul-turlari";
import { TEZLIK, gapOqi, gaplarga, useOvozSozlama, useTelefonOvozlari } from "./ovoz";
import { OvozOyna } from "./ovoz-oyna";

interface Props {
  video: string | null;
  slaydlar: Slayd[];
  tr: (s: string) => string;
  /** To'xtagan joy shu kalit bilan saqlanadi */
  kalit: string;
  /** Dars oldin tugatilgan: istalgan qismga o'tish mumkin */
  erkin: boolean;
  korildi: () => void;
  /** Ovoz yangrayaptimi: qatnashish vaqti shunga qarab ham sanaladi */
  yangradi: (ha: boolean) => void;
}

function saqlangan(kalit: string, jami: number): { slayd: number; eshitilgan: number } {
  try {
    const { slayd, eshitilgan } = JSON.parse(localStorage.getItem(kalit) ?? "{}") as { slayd?: number; eshitilgan?: number };
    const chegara = (n: unknown, kop: number) => (Number.isInteger(n) ? Math.min(kop, Math.max(0, n as number)) : 0);
    return { slayd: chegara(slayd, jami - 1), eshitilgan: chegara(eshitilgan, jami) };
  } catch { return { slayd: 0, eshitilgan: 0 }; }
}

export function DarsPleer({ video, slaydlar, tr, kalit, erkin, korildi, yangradi }: Props) {
  const [bosh] = useState(() => saqlangan(kalit, slaydlar.length));
  const [videoda, setVideoda] = useState(!!video);
  const korilgan = useRef(0); // videoning ko'rilgan joyi, soniya
  const [matnOchiq, setMatnOchiq] = useState(false);
  const [sozlash, setSozlash] = useState(false);
  const [joy, setJoy] = useState({ slayd: bosh.slayd, gap: 0 });
  const [eshitilgan, setEshitilgan] = useState(bosh.eshitilgan); // boshidan nechta qism to'liq eshitilgan
  const [oynayapti, setOynayapti] = useState(false);
  const [tugadi, setTugadi] = useState(false);
  const [ovozsiz, setOvozsiz] = useState(false);
  const [buzuq, setBuzuq] = useState(""); // ochilmagan ovoz fayli
  const [soz, ozgartir] = useOvozSozlama();
  const telefon = useTelefonOvozlari();
  const audio = useRef<HTMLAudioElement>(null);

  const s = slaydlar[joy.slayd]!;
  const gaplar = gaplarga(s.matn);
  const oxirgi = joy.slayd === slaydlar.length - 1;
  const ovoz = telefon.find((v) => v.voiceURI === soz.telefon) ?? telefon[0] ?? null;
  const tayyor = soz.kim === "telefon" ? undefined : s.ovozlar?.[soz.kim];
  const fayl = tayyor && tayyor.fayl !== buzuq ? tayyor.fayl : null;
  const ochiq = (i: number) => i >= 0 && i < slaydlar.length && (erkin || i <= eshitilgan);
  const foydalaniladi = !videoda;

  useEffect(() => { try { localStorage.setItem(kalit, JSON.stringify({ slayd: joy.slayd, eshitilgan })); } catch { /* saqlanmasa boshidan boshlanadi */ } }, [kalit, joy.slayd, eshitilgan]);
  useEffect(() => { if (foydalaniladi && eshitilgan >= slaydlar.length) korildi(); }, [eshitilgan, foydalaniladi]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { yangradi(oynayapti); return () => yangradi(false); }, [oynayapti]); // eslint-disable-line react-hooks/exhaustive-deps

  const slaydTugadi = () => {
    setEshitilgan((n) => (joy.slayd <= n ? Math.max(n, joy.slayd + 1) : n));
    if (oxirgi) { setOynayapti(false); setTugadi(true); } else setJoy({ slayd: joy.slayd + 1, gap: 0 });
  };

  // Tayyor fayl bo'lmasa gapma-gap o'qiladi
  useEffect(() => {
    if (!oynayapti || fayl) return;
    return gapOqi(gaplar[joy.gap]!, { ...soz, ovoz, ovozsiz }, () => {
      if (joy.gap + 1 < gaplar.length) setJoy({ ...joy, gap: joy.gap + 1 }); else slaydTugadi();
    });
  }, [oynayapti, joy, fayl, ovoz, ovozsiz, soz.tezlik, soz.ton, soz.balandlik]); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => { const a = audio.current; if (a) { a.playbackRate = soz.tezlik; a.volume = soz.balandlik; } }, [fayl, soz.tezlik, soz.balandlik]);
  useEffect(() => {
    const a = audio.current;
    if (!a || !fayl) return;
    // Tez-tez bosilganda chiqadigan AbortError xato emas
    if (oynayapti) a.play().catch((e: Error) => { if (e.name === "NotAllowedError") setOynayapti(false); else if (e.name !== "AbortError") setBuzuq(fayl); }); else a.pause();
  }, [oynayapti, fayl]);

  const otish = (slayd: number, gap = 0) => {
    if (!ochiq(slayd)) return;
    setTugadi(false);
    setJoy({ slayd, gap });
    const a = audio.current;
    if (a && fayl && slayd === joy.slayd) a.currentTime = tayyor?.vaqt[gap] ?? 0;
  };
  // Subtitr fayldagi vaqtga qarab suriladi
  const audioVaqt = (a: HTMLAudioElement) => {
    const gap = (tayyor?.vaqt ?? []).findLastIndex((v) => v <= a.currentTime + 0.05);
    if (gap >= 0 && gap < gaplar.length && gap !== joy.gap) setJoy({ ...joy, gap });
  };
  const bosish = () => {
    if (tugadi) otish(0);
    setOynayapti(!oynayapti);
  };

  const skript = matnOchiq && (
    <ol className="space-y-4 rounded-3xl border bg-card p-5">
      {slaydlar.map((x, i) => (
        <li key={x.sarlavha} className={ochiq(i) ? "" : "opacity-60"}>
          <h3 className="flex items-center gap-2 font-semibold">{i + 1}. {tr(x.sarlavha)}{!ochiq(i) && <Lock className="h-3.5 w-3.5" />}</h3>
          <p className="leading-relaxed text-muted-foreground">
            {gaplarga(x.matn).map((g, j) => (
              <button key={j} type="button" disabled={!foydalaniladi || !ochiq(i)} onClick={() => otish(i, j)}
                className={`inline rounded px-0.5 text-left ${i === joy.slayd && j === joy.gap && oynayapti ? "bg-primary/20 text-foreground" : ""}`}>{tr(g)} </button>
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

  const tanlov = video && (
    <div role="radiogroup" aria-label={tr("Dars turi")} className="grid grid-cols-2 gap-1 rounded-2xl bg-muted p-1 sm:max-w-sm">
      {([[true, "Video", Clapperboard], [false, "Ovozli dars", Headphones]] as const).map(([v, nom, Belgi]) => (
        <button key={nom} type="button" role="radio" aria-checked={videoda === v} onClick={() => { setOynayapti(false); setVideoda(v); }}
          className={`flex h-11 cursor-pointer items-center justify-center gap-2 rounded-xl text-base font-semibold ${videoda === v ? "bg-background shadow-sm" : "text-muted-foreground"}`}>
          <Belgi className="h-5 w-5" /> {tr(nom)}
        </button>
      ))}
    </div>
  );

  if (videoda) {
    return (
      <div className="space-y-3">
        {tanlov}
        <video src={video!} poster={video!.replace(/\.mp4$/, ".webp")} controls controlsList="nodownload" playsInline preload="metadata"
          className="mx-auto block aspect-[96/89] max-h-[60vh] w-full rounded-3xl bg-[#0a1c5c] object-contain"
          onPlay={() => yangradi(true)} onPause={() => yangradi(false)} onEnded={() => { yangradi(false); korildi(); }} onError={() => setVideoda(false)}
          // Birinchi ko'rishda oldinga sakrab bo'lmaydi, orqaga qaytish mumkin
          onTimeUpdate={(e) => { const v = e.currentTarget; if (!v.seeking && v.currentTime < korilgan.current + 2) korilgan.current = Math.max(korilgan.current, v.currentTime); }}
          onSeeking={(e) => { const v = e.currentTarget; if (!erkin && v.currentTime > korilgan.current + 1) v.currentTime = korilgan.current; }} />
        {matnTugma}
        {skript}
      </div>
    );
  }

  return (
    <div className="space-y-3">
      {tanlov}
      <section aria-label={tr("Ovozli dars")} className="overflow-hidden rounded-3xl bg-[radial-gradient(120%_90%_at_50%_0%,#2a62dc,#12309a_55%,#0a1c5c)] text-white shadow-lg shadow-blue-950/30">
        <div className="flex items-center justify-between gap-2 px-4 pt-3">
          <span className="whitespace-nowrap text-sm font-medium tabular-nums text-white/85">{tr(`${joy.slayd + 1}/${slaydlar.length}-qism`)}</span>
          <button type="button" onClick={() => { setOynayapti(false); setSozlash(true); }} className="flex h-11 cursor-pointer items-center gap-2 whitespace-nowrap rounded-full bg-white/15 px-4 text-sm font-semibold hover:bg-white/25">
            <SlidersHorizontal className="h-4 w-4" /> {tr("Ovozni sozlash")}
          </button>
        </div>
        <div key={joy.slayd} className="flex min-h-[17rem] flex-col items-center justify-center px-5 py-2 text-center motion-safe:animate-in motion-safe:fade-in motion-safe:duration-500 md:min-h-[19rem] md:flex-row md:gap-8 md:px-10 md:text-left">
          {s.surat ? <img src={kursSurati(s.surat)} alt="" width={960} height={720} className="aspect-[4/3] w-full max-w-md rounded-2xl object-cover shadow-lg shadow-blue-950/40 md:w-[26rem] md:shrink-0" />
          : <img src={bolimRasmi(s.rasm)} alt="" className={`h-28 w-28 shrink-0 object-contain drop-shadow-[0_12px_14px_rgba(4,12,50,.45)] md:h-52 md:w-52 ${oynayapti ? "dars-rasm" : ""}`} />}
          <div className="min-w-0 md:flex-1">
            <h2 className="mt-3 text-xl font-bold leading-tight md:mt-0 md:text-2xl">{tr(s.sarlavha)}</h2>
            <p aria-live="off" className={`mt-2 flex min-h-20 items-center justify-center leading-snug text-white/95 md:items-start md:justify-start ${soz.kattaMatn ? "text-2xl" : "text-lg md:text-xl"}`}>{tr(gaplar[joy.gap] ?? "")}</p>
          </div>
        </div>
        <div className="flex gap-1 px-4">
          {slaydlar.map((x, i) => (
            <button key={x.sarlavha} type="button" disabled={!ochiq(i)} aria-label={tr(`${i + 1}-qism: ${x.sarlavha}`)} aria-current={i === joy.slayd} onClick={() => otish(i)} className="flex h-8 flex-1 items-center enabled:cursor-pointer">
              <span className="h-1.5 w-full overflow-hidden rounded-full bg-white/25">
                <span className={`block h-full rounded-full transition-[width] duration-300 ${i === joy.slayd ? "bg-amber-300" : "bg-white"}`}
                  style={{ width: i === joy.slayd && !tugadi ? `${((joy.gap + (oynayapti ? 1 : 0)) / gaplar.length) * 100}%` : i < eshitilgan || erkin ? "100%" : "0%" }} />
              </span>
            </button>
          ))}
        </div>
        <div className="flex items-center justify-between gap-1 px-3 pb-3 pt-1">
          <button type="button" onClick={() => ozgartir({ tezlik: TEZLIK[(TEZLIK.indexOf(soz.tezlik) + 1) % TEZLIK.length]! })} aria-label={tr(`Tezlik ${soz.tezlik}`)}
            className="h-12 w-14 cursor-pointer rounded-xl text-base font-semibold tabular-nums hover:bg-white/15">{soz.tezlik}x</button>
          <div className="flex items-center gap-1">
            <Tugma nom={tr("Oldingi qism")} bos={() => otish(joy.slayd - 1)} ochiq={joy.slayd > 0}><SkipBack className="h-5 w-5" /></Tugma>
            <button type="button" onClick={bosish} aria-label={tr(oynayapti ? "To'xtatish" : tugadi ? "Boshidan" : "Eshitish")}
              className="grid h-16 w-16 cursor-pointer place-items-center rounded-full bg-white text-blue-800 shadow-lg transition-transform active:scale-95">
              {oynayapti ? <Pause className="h-7 w-7 fill-current" /> : tugadi ? <RotateCcw className="h-6 w-6" /> : <Play className="ml-0.5 h-7 w-7 fill-current" />}
            </button>
            <Tugma nom={tr("Keyingi qism")} bos={() => otish(joy.slayd + 1)} ochiq={ochiq(joy.slayd + 1)}><SkipForward className="h-5 w-5" /></Tugma>
          </div>
          <Tugma nom={tr(ovozsiz ? "Ovozni yoqish" : "Ovozni o'chirish")} bos={() => setOvozsiz(!ovozsiz)} ochiq>{ovozsiz ? <VolumeX className="h-6 w-6" /> : <Volume2 className="h-6 w-6" />}</Tugma>
        </div>
        {fayl && (
          <audio ref={audio} src={fayl} muted={ovozsiz} preload="auto" onEnded={slaydTugadi} onError={() => setBuzuq(fayl)} onTimeUpdate={(e) => audioVaqt(e.currentTarget)}
            // Ovoz almashtirilganda yoki matndan gap tanlanganda o'sha joydan davom etadi
            onLoadedMetadata={(e) => { const a = e.currentTarget; a.playbackRate = soz.tezlik; a.volume = soz.balandlik; if (joy.gap) a.currentTime = tayyor?.vaqt[joy.gap] ?? 0; }} />
        )}
      </section>
      {!fayl && !ovoz && <p className="text-sm text-muted-foreground">{tr("Bu qurilmada o'zbekcha ovoz topilmadi. Dars subtitr bilan ko'rsatiladi.")}</p>}
      {matnTugma}
      {skript}
      {sozlash && <OvozOyna s={soz} ozgartir={ozgartir} namuna={s} tr={tr} yop={() => setSozlash(false)} />}
    </div>
  );
}

function Tugma({ nom, bos, ochiq, children }: { nom: string; bos: () => void; ochiq: boolean; children: ReactNode }) {
  return <button type="button" aria-label={nom} onClick={bos} disabled={!ochiq} className="grid h-12 w-12 cursor-pointer place-items-center rounded-xl hover:bg-white/15 disabled:cursor-default disabled:opacity-35">{children}</button>;
}
