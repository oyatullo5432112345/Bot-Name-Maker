// Jonli kuzatuv uchun ulanish: server bilan xabar almashish va brauzerlar orasidagi WebRTC yo'li.
import { API_BASE } from "@/lib/face";

export type Answer = "ovoz" | "tugma" | "rad" | "javobsiz";
type Signal = { sdp: RTCSessionDescriptionInit } | { ice: RTCIceCandidateInit };
export type ServerMsg =
  | { t: "ulandi"; kamera: boolean; navbatchi: string | null; ice: RTCIceServer[]; /** Faqat kuzatuv kamerasida */ nom?: string; ptz?: boolean; aniq?: boolean }
  | { t: "boshla"; ice: RTCIceServer[]; direktor?: boolean }
  | { t: "signal"; data: Signal }
  | { t: "holat"; kamera: boolean; sabab?: string }
  | { t: "korinish"; ekran: boolean }
  | { t: "jiringlayapti"; telegram: boolean }
  | { t: "javob"; tur: Answer }
  | { t: "xato"; matn: string }
  | { t: "chaqiruv" } | { t: "tamom" } | { t: "tugat" };

export interface Link { send: (msg: object) => void; close: () => void }

/** Token manzilga yozilmaydi (server loglarida qolmasin), birinchi xabar bo'lib ketadi */
export function openLink(hello: () => object, on: (m: ServerMsg) => void, closed: () => void): Link {
  const url = new URL(`${API_BASE}/kuzatuv/ws`, window.location.href);
  url.protocol = url.protocol === "https:" ? "wss:" : "ws:";
  const ws = new WebSocket(url);
  ws.onopen = () => ws.send(JSON.stringify({ ...hello(), token: localStorage.getItem("talim_auth_token") ?? "" }));
  ws.onmessage = (e) => { try { on(JSON.parse(String(e.data)) as ServerMsg); } catch { /* buzuq xabar */ } };
  ws.onclose = closed;
  return {
    send: (msg) => { if (ws.readyState === WebSocket.OPEN) ws.send(JSON.stringify(msg)); },
    close: () => { ws.onclose = null; ws.onmessage = null; ws.close(); },
  };
}

export interface Peer { pc: RTCPeerConnection; receive: (s: Signal) => void; offer: () => void; close: () => void }

/** Ikkala tomonda ham bir xil: taklif, javob va yo'l nomzodlarini navbati bilan qo'llaydi */
export function openPeer(ice: RTCIceServer[], send: (msg: object) => void): Peer {
  const pc = new RTCPeerConnection({ iceServers: ice });
  const early: RTCIceCandidateInit[] = []; // taklifdan oldin kelib qolgan nomzodlar
  const signal = (data: Signal) => send({ t: "signal", data });
  let queue: Promise<unknown> = Promise.resolve();
  const next = (job: () => Promise<unknown>) => { queue = queue.then(job).catch(() => { /* ulanish yopilgan */ }); };
  pc.onicecandidate = (e) => { if (e.candidate) signal({ ice: e.candidate.toJSON() }); };
  return {
    pc,
    offer: () => next(async () => {
      await pc.setLocalDescription(await pc.createOffer());
      signal({ sdp: pc.localDescription!.toJSON() as RTCSessionDescriptionInit });
    }),
    receive: (s) => next(async () => {
      if ("ice" in s) {
        if (pc.remoteDescription) await pc.addIceCandidate(s.ice); else early.push(s.ice);
        return;
      }
      await pc.setRemoteDescription(s.sdp);
      for (const c of early.splice(0)) await pc.addIceCandidate(c);
      if (s.sdp.type !== "offer") return;
      for (const t of pc.getTransceivers()) if (t.receiver.track.kind === "audio") t.direction = "sendrecv";
      await pc.setLocalDescription(await pc.createAnswer());
      signal({ sdp: pc.localDescription!.toJSON() as RTCSessionDescriptionInit });
    }),
    close: () => { pc.onicecandidate = null; pc.onconnectionstatechange = null; pc.ontrack = null; pc.close(); },
  };
}

export const audioSender = (pc: RTCPeerConnection) =>
  pc.getTransceivers().find((t) => t.receiver.track.kind === "audio")?.sender;

export const openMic = async (): Promise<MediaStream | null> => {
  try {
    return await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true }, video: false });
  } catch { return null; } // mikrofon yo'q yoki ruxsat berilmagan: tugma bilan javob beriladi
};
export const stopStream = (s: MediaStream | null) => s?.getTracks().forEach((t) => t.stop());
