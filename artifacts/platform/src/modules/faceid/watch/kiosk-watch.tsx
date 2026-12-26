// Kioskdagi jonli kuzatuv: tuman yoki direktor so'raganda tasvir yuboradi, chaqiruvda jiringlaydi.
// Mikrofon faqat navbatchi "Javob berish"ni bosgandan keyin ochiladi.
import { useEffect, useRef, useState, type RefObject } from "react";
import { Eye, Loader2, PhoneCall, PhoneOff } from "lucide-react";
import { beep, speak } from "@/lib/face";
import { qurilmaId, turi } from "../kiosk-joyi";
import { audioSender, openLink, openMic, openPeer, stopStream, type Answer, type Link, type Peer } from "./link";
import { startPicture, type Picture } from "./kiosk-picture";

const RETRY_MS = 5000;
const RING_EVERY_MS = 2600;
const MAX_BITRATE = 800_000; // maktab internetini band qilib qo'ymasin

export type Kuzatuvchi = "tuman" | "direktor";
type Call = "yoq" | "jiringlayapti" | "ulanmoqda" | "suhbat";

/** Kuzatuv paytida doim ko'rinib turadi */
export const WatchedNote = ({ kim }: { kim: Kuzatuvchi }) => (
  <div data-testid="kuzatmoqda" className="mx-auto flex w-max items-center gap-2 rounded-full bg-sky-700 px-4 py-2 text-sm font-semibold text-white">
    <Eye className="h-4 w-4" /> {kim === "direktor" ? "Direktor kuzatmoqda" : "Tuman kuzatmoqda"}
  </div>
);

export function KioskWatch({ videoRef, canvasRef, mirrored, camera, onWatched }: {
  videoRef: RefObject<HTMLVideoElement | null>; canvasRef: RefObject<HTMLCanvasElement | null>; mirrored: boolean; camera: boolean;
  onWatched: (kim: Kuzatuvchi | null) => void;
}) {
  const [call, setCall] = useState<Call>("yoq");
  const [direktor, setDirektor] = useState(false);
  const [micOff, setMicOff] = useState(false); // mikrofonsiz: faqat eshitadi
  const link = useRef<Link | null>(null);
  const peer = useRef<Peer | null>(null);
  const picture = useRef<Picture | null>(null);
  const mic = useRef<MediaStream | null>(null);
  const sound = useRef<HTMLAudioElement>(null);
  const live = useRef({ mirrored, camera });
  live.current = { mirrored, camera };

  const endCall = () => {
    setCall("yoq");
    stopStream(mic.current);
    mic.current = null;
    if (peer.current) void audioSender(peer.current.pc)?.replaceTrack(null).catch(() => {});
    if (sound.current) sound.current.muted = true;
  };
  const endWatch = () => {
    endCall();
    picture.current?.stop(); picture.current = null;
    peer.current?.close(); peer.current = null;
    if (sound.current) sound.current.srcObject = null;
    onWatched(null);
  };

  const begin = (ice: RTCIceServer[], direktor: boolean) => {
    endWatch();
    setDirektor(direktor);
    onWatched(direktor ? "direktor" : "tuman");
    const pic = startPicture(videoRef.current!, canvasRef.current!, () => live.current.mirrored);
    const p = openPeer(ice, (m) => link.current?.send(m));
    picture.current = pic; peer.current = p;
    const video = p.pc.addTransceiver(pic.track, { direction: "sendonly" }).sender;
    const params = video.getParameters();
    if (params.encodings?.[0]) { params.encodings[0].maxBitrate = MAX_BITRATE; void video.setParameters(params).catch(() => {}); }
    p.pc.addTransceiver("audio", { direction: "sendrecv" });
    p.pc.ontrack = (e) => { if (e.track.kind === "audio" && sound.current) sound.current.srcObject = new MediaStream([e.track]); };
    p.offer();
  };

  useEffect(() => {
    const id = crypto.randomUUID?.() ?? `${Date.now()}-${Math.random().toString(36).slice(2)}`;
    let retry: ReturnType<typeof setTimeout>;
    let gone = false;
    const connect = () => {
      link.current = openLink(() => ({ t: "kiosk", id, qurilma: qurilmaId(), tur: turi(), kamera: live.current.camera }), (m) => {
        switch (m.t) {
          case "boshla": begin(m.ice, !!m.direktor); break;
          case "signal": peer.current?.receive(m.data); break;
          case "korinish": picture.current?.showScreen(m.ekran); break;
          case "chaqiruv": setMicOff(false); setCall("jiringlayapti"); break;
          case "javob": if (m.tur !== "ovoz") endCall(); break;
          case "tamom": endCall(); break;
          case "tugat": endWatch(); break;
        }
      }, () => {
        endWatch();
        if (!gone) retry = setTimeout(connect, RETRY_MS);
      });
    };
    connect();
    return () => { gone = true; clearTimeout(retry); link.current?.close(); endWatch(); };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => { link.current?.send({ t: "holat", kamera: camera }); }, [camera]);

  useEffect(() => {
    if (call !== "jiringlayapti") return;
    const ring = () => beep("ring");
    ring();
    speak(direktor ? "Direktor chaqiryapti" : "Tuman boshqaruvi chaqiryapti");
    const t = setInterval(ring, RING_EVERY_MS);
    return () => clearInterval(t);
  }, [call, direktor]);

  const answer = async (tur: Answer) => {
    if (tur !== "ovoz") { link.current?.send({ t: "javob", tur }); return; }
    setCall("ulanmoqda");
    // Ovozni bosish paytida ochamiz: aks holda telefon brauzeri uni to'sib qo'yadi
    if (sound.current) { sound.current.muted = false; void sound.current.play().catch(() => {}); }
    const p = peer.current;
    const stream = await openMic();
    if (!p || peer.current !== p) { stopStream(stream); return; } // ruxsat kutilguncha kuzatuv tugagan
    mic.current = stream;
    setMicOff(!stream);
    if (stream) await audioSender(p.pc)?.replaceTrack(stream.getAudioTracks()[0]!).catch(() => {});
    setCall((c) => (c === "ulanmoqda" ? "suhbat" : c));
    link.current?.send({ t: "javob", tur });
  };

  const big = "flex min-h-14 w-full items-center justify-center gap-2 rounded-2xl px-4 text-lg font-bold";
  return (
    <>
      <audio ref={sound} autoPlay muted />
      {call !== "yoq" && (
        <div role="alertdialog" aria-label={direktor ? "Direktordan chaqiruv" : "Tuman boshqaruvidan chaqiruv"} className="absolute inset-0 z-30 grid place-items-center bg-black/70 p-4">
          <div className="w-full max-w-sm space-y-4 rounded-3xl bg-[#0e1726] p-6 text-center text-white">
            <span className={`mx-auto grid h-20 w-20 place-items-center rounded-full bg-emerald-500 ${call === "jiringlayapti" ? "animate-pulse" : ""}`}>
              {call === "ulanmoqda" ? <Loader2 className="h-9 w-9 animate-spin" /> : <PhoneCall className="h-9 w-9" />}
            </span>
            <div>
              <h2 className="text-2xl font-extrabold">{direktor ? "Direktor" : "Tuman boshqaruvi"}</h2>
              <p className="mt-1 text-white/75">
                {call === "jiringlayapti" ? "Navbatchini chaqiryapti"
                  : call === "ulanmoqda" ? "Mikrofonga ruxsat bering"
                  : micOff ? "Mikrofon ochilmadi: siz eshitasiz, ovozingiz bormaydi" : "Suhbat ketyapti, gapiring"}
              </p>
            </div>
            {call === "jiringlayapti" ? (
              <div className="space-y-2.5">
                <button type="button" className={`${big} bg-emerald-500 text-black`} onClick={() => void answer("ovoz")}><PhoneCall className="h-5 w-5" /> Javob berish</button>
                <button type="button" className={`${big} bg-white/15`} onClick={() => void answer("tugma")}>Shu yerdaman, ovozsiz</button>
                <button type="button" className={`${big} text-rose-300`} onClick={() => void answer("rad")}>Hozir bandman</button>
              </div>
            ) : (
              <button type="button" className={`${big} bg-rose-600`} onClick={() => { link.current?.send({ t: "tamom" }); endCall(); }}><PhoneOff className="h-5 w-5" /> Tugatish</button>
            )}
          </div>
        </div>
      )}
    </>
  );
}
