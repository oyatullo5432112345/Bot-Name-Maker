// Tanlangan maktab kioskini yoki kuzatuv kamerasini jonli ko'rish. Kioskda navbatchi bilan gaplashiladi, PTZ kamera buriladi
import { useOrqaga } from "@/lib/orqaga";
import { useEffect, useRef, useState } from "react";
import { Camera, Loader2, Maximize, Mic, MicOff, MonitorUp, PhoneCall, PhoneOff, Gauge, Sparkles, VideoOff, X, type LucideIcon } from "lucide-react";
import { Button } from "@/components/ui/button";
import { audioSender, openLink, openMic, openPeer, stopStream, type Link, type Peer } from "./link";
import { Pult } from "./pult";

const CONNECT_MS = 20_000;
/** Kuzatuv kamerasi: qurilmada chaqirish yo'q, buriladiganida pult bor */
interface Kam { nom: string; ptz: boolean; aniq: boolean }
export const KAMERA_XATO: Record<string, string> = {
  parol: "Kamera parolni qabul qilmadi. Maktab kompyuteridagi dasturda paroli yangilansin",
  kodek: "Bu brauzer kamera tasvirini ocholmaydi. Kamera sozlamasida video turi H.264 bo'lsin",
  ulanmadi: "Kamera javob bermayapti. Tok va kabelini tekshirish kerak",
};
type Call = "yoq" | "jiringlayapti" | "suhbat";
const ANSWERS = {
  tugma: "Navbatchi qurilma oldida, ovozsiz javob berdi",
  rad: "Navbatchi hozir band",
  javobsiz: "Hech kim javob bermadi",
} as const;

const Almash = ({ qator, tanlangan, tanla }: { qator: [boolean, LucideIcon, string][]; tanlangan: boolean; tanla: (on: boolean) => void }) => (
  <div className="grid grid-cols-2 gap-1 rounded-xl bg-muted p-1" role="group" aria-label="Ko'rinish">
    {qator.map(([on, Icon, label]) => (
      <button key={label} type="button" aria-pressed={tanlangan === on} onClick={() => tanla(on)}
        className={`flex h-11 items-center justify-center gap-2 rounded-lg text-sm font-medium ${tanlangan === on ? "bg-primary text-primary-foreground" : "text-muted-foreground"}`}>
        <Icon className="h-4 w-4" /> {label}
      </button>
    ))}
  </div>
);

/** iPhone'da faqat videoning o'zi to'liq ochiladi */
function toliqEkran(v: (HTMLVideoElement & { webkitEnterFullscreen?: () => void }) | null) {
  // Telefon yonboshlatib ko'rsatadi; buni qo'llamaydigan qurilmada oddiy to'liq ekran qoladi
  const yonbosh = () => (screen.orientation as ScreenOrientation & { lock?: (o: string) => Promise<void> }).lock?.("landscape").catch(() => {});
  if (v?.requestFullscreen) void v.requestFullscreen().then(yonbosh).catch(() => {}); else v?.webkitEnterFullscreen?.();
}

export function WatchView({ school, kiosk, nom, onClose }: { school: { id: number; nom: string }; kiosk: string; /** Face ID qurilmasining nomi */ nom?: string; onClose: () => void }) {
  useOrqaga(onClose);
  const [error, setError] = useState("");
  const [blocked, setBlocked] = useState(false); // video yo'li ochilmadi, chaqiruv baribir ishlaydi
  const [live, setLive] = useState(false);
  const [camera, setCamera] = useState(true);
  const [screen, setScreen] = useState(false);
  const [duty, setDuty] = useState<string | null>(null);
  const [joined, setJoined] = useState(false);
  const [call, setCall] = useState<Call>("yoq");
  const [micOff, setMicOff] = useState(false);
  const [note, setNote] = useState("");
  const [kam, setKam] = useState<Kam | null>(null);
  const [sabab, setSabab] = useState("");
  const link = useRef<Link | null>(null);
  const peer = useRef<Peer | null>(null);
  const mic = useRef<MediaStream | null>(null);
  const video = useRef<HTMLVideoElement>(null);
  const sound = useRef<HTMLAudioElement>(null);

  // Tugma pastda bosilgan bo'lishi mumkin: tasvir to'liq ko'rinadigan joyga suriladi
  const quti = useRef<HTMLElement>(null);
  useEffect(() => { void quti.current?.scrollIntoView({ block: "start", behavior: "smooth" }); }, []); // yangi Chrome Promise qaytaradi

  const endCall = () => {
    setCall("yoq");
    stopStream(mic.current);
    mic.current = null;
    if (peer.current) void audioSender(peer.current.pc)?.replaceTrack(null).catch(() => {});
  };

  useEffect(() => {
    let slow: ReturnType<typeof setTimeout>;
    const begin = (ice: RTCIceServer[]) => {
      const p = openPeer(ice, (m) => link.current?.send(m));
      peer.current = p;
      p.pc.ontrack = (e) => {
        const el = e.track.kind === "video" ? video.current : sound.current;
        if (el) el.srcObject = new MediaStream([e.track]);
      };
      slow = setTimeout(() => setBlocked(true), CONNECT_MS);
      p.pc.onconnectionstatechange = () => {
        const s = p.pc.connectionState;
        if (s === "connected") { clearTimeout(slow); setBlocked(false); setLive(true); }
        if (s === "failed") { setBlocked(true); setLive(false); }
      };
    };
    const end = () => { clearTimeout(slow); endCall(); peer.current?.close(); peer.current = null; setLive(false); setJoined(false); };
    link.current = openLink(() => ({ t: "kor", maktab_id: school.id, kiosk }), (m) => {
      switch (m.t) {
        case "ulandi": setJoined(true); setKam(m.nom ? { nom: m.nom, ptz: !!m.ptz, aniq: !!m.aniq } : null); setCamera(m.kamera); setDuty(m.navbatchi); begin(m.ice); break;
        case "signal": peer.current?.receive(m.data); break;
        case "holat": setCamera(m.kamera); setSabab(m.sabab ?? ""); break;
        case "jiringlayapti": setNote(m.telegram ? "Navbatchiga Telegram xabar ham ketdi" : "Telegram xabar bormadi, faqat qurilmada jiringlayapti"); break;
        case "javob":
          if (m.tur !== "ovoz") { setNote(ANSWERS[m.tur]); endCall(); break; }
          setNote(""); setCall("suhbat");
          // Mikrofon faqat navbatchi javob bergandan keyin ulanadi
          if (mic.current && peer.current) void audioSender(peer.current.pc)?.replaceTrack(mic.current.getAudioTracks()[0]!).catch(() => {});
          break;
        case "tamom": endCall(); break;
        case "xato": setError(m.matn); end(); break;
      }
    }, () => { setError((e) => e || "Server bilan aloqa uzildi"); end(); });
    return () => { link.current?.close(); end(); };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [school.id, kiosk]);

  const show = (on: boolean) => { setScreen(on); link.current?.send({ t: "korinish", ekran: on }); };
  const ring = async () => {
    setNote("");
    setCall("jiringlayapti");
    const l = link.current;
    l?.send({ t: "chaqir" });
    const stream = await openMic();
    if (link.current !== l || !peer.current) { stopStream(stream); return; }
    mic.current = stream;
    setMicOff(!stream);
    // Ruxsat so'ralguncha navbatchi javob berib bo'lgan bo'lishi mumkin
    setCall((c) => {
      if (c === "yoq") { stopStream(stream); mic.current = null; }
      if (c === "suhbat" && stream && peer.current) void audioSender(peer.current.pc)?.replaceTrack(stream.getAudioTracks()[0]!).catch(() => {});
      return c;
    });
  };

  const placeholder = error ? null
    : kam && !camera ? KAMERA_XATO[sabab] ?? KAMERA_XATO["ulanmadi"]
    : blocked && kam ? "Maktab tarmog'i jonli tasvirni o'tkazmayapti"
    : blocked ? "Maktab tarmog'i jonli tasvirni o'tkazmayapti. Chaqiruv signali baribir ishlaydi."
    : !live ? "Ulanmoqda…" : !camera ? "Kioskda kamera hali yoqilmagan" : null;

  return (
    <section ref={quti} className="scroll-mt-20 overflow-hidden rounded-2xl border bg-card" aria-label={`${school.nom}: jonli ko'rish`}>
      <header className="flex items-center gap-3 p-3 pl-4">
        <div className="min-w-0 flex-1">
          <h2 className="truncate text-lg font-bold">{kam?.nom ?? nom ?? school.nom}</h2>
          <p className="truncate text-sm text-muted-foreground">{kam ? school.nom : joined ? `Navbatchi: ${duty ?? "belgilanmagan"}` : " "}</p>
        </div>
        <Button variant="outline" className="h-11 shrink-0" onClick={onClose}><X className="h-4 w-4" /> Yopish</Button>
      </header>
      <div className="relative grid min-h-60 place-items-center bg-black text-white">
        <video ref={video} autoPlay playsInline muted className={`${kam ? "max-h-[78dvh]" : "max-h-[60vh]"} w-full object-contain ${live && camera ? "" : "invisible absolute"}`} />
        {placeholder && (
          <div className="grid justify-items-center gap-3 p-6 text-center">
            {live || blocked || (kam && !camera) ? <VideoOff className="h-8 w-8 opacity-70" /> : <Loader2 className="h-8 w-8 animate-spin opacity-70" />}
            <p className="max-w-xs text-sm">{placeholder}</p>
          </div>
        )}
        {error && <p role="alert" className="max-w-xs p-6 text-center">{error}</p>}
        {kam && live && camera && !error && (
          <button type="button" aria-label="To'liq ekran" onClick={() => toliqEkran(video.current)} className="absolute bottom-2 right-2 grid h-11 w-11 place-items-center rounded-xl bg-black/55 hover:bg-black/75"><Maximize className="h-5 w-5" /></button>
        )}
      </div>
      <audio ref={sound} autoPlay />
      {joined && kam && (kam.ptz || kam.aniq) && (
        <div className="space-y-4 p-4">
          {kam.aniq && <Almash tanlangan={screen} tanla={show} qator={[[false, Gauge, "Tez"], [true, Sparkles, "Tiniq"]]} />}
          {kam.ptz && <Pult ochiq={live && camera} bur={(x, y, z) => link.current?.send({ t: "bur", x, y, z })} />}
        </div>
      )}
      {joined && !kam && (
        <div className="space-y-3 p-4">
          <Almash tanlangan={screen} tanla={show} qator={[[false, Camera, "Kamera"], [true, MonitorUp, "Ekran"]]} />
          {call === "yoq" ? (
            <Button className="h-12 w-full text-base" onClick={() => void ring()}><PhoneCall className="h-5 w-5" /> Chaqirish</Button>
          ) : (
            <>
              <p className="flex items-center justify-center gap-2 text-sm font-medium">
                {call === "jiringlayapti" ? <Loader2 className="h-4 w-4 animate-spin" /> : micOff ? <MicOff className="h-4 w-4" /> : <Mic className="h-4 w-4 text-emerald-500" />}
                {call === "jiringlayapti" ? "Jiringlayapti…" : micOff ? "Suhbat: mikrofoningiz yopiq, faqat eshitasiz" : "Suhbat ketyapti"}
              </p>
              <Button variant="destructive" className="h-12 w-full text-base" onClick={() => { link.current?.send({ t: "tamom" }); endCall(); }}><PhoneOff className="h-5 w-5" /> Tugatish</Button>
            </>
          )}
          {note && <p role="status" className="text-center text-sm text-muted-foreground">{note}</p>}
          {screen && <p className="text-center text-xs text-muted-foreground">Ekranda yuz ramkasi va ismlar ko'rinadi</p>}
        </div>
      )}
    </section>
  );
}
