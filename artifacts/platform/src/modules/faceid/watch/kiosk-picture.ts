// Kuzatuvchiga yuboriladigan tasvir. Faqat kuzatuv paytida chiziladi, kamera oqimi va tanishga tegmaydi.
const FPS = 10;
const MAX_SIDE = 960;

export interface Picture { track: MediaStreamTrack; showScreen: (on: boolean) => void; stop: () => void }

/** Odatda faqat kamera; "Ekran" so'ralsa, kioskda ko'rinib turgandek yuz ramkasi va ismlar bilan */
export function startPicture(video: HTMLVideoElement, overlay: HTMLCanvasElement, mirrored: () => boolean): Picture {
  const canvas = document.createElement("canvas");
  canvas.width = 640; canvas.height = 480;
  const ctx = canvas.getContext("2d")!;
  let screen = false;
  const paint = () => {
    const vw = video.videoWidth, vh = video.videoHeight;
    if (!vw || !vh || video.readyState < 2) return;
    const w = screen ? overlay.clientWidth : vw, h = screen ? overlay.clientHeight : vh;
    if (!w || !h) return;
    const k = Math.min(1, MAX_SIDE / Math.max(w, h));
    const W = 2 * Math.round((w * k) / 2), H = 2 * Math.round((h * k) / 2);
    if (canvas.width !== W) canvas.width = W;
    if (canvas.height !== H) canvas.height = H;
    if (!screen) { ctx.drawImage(video, 0, 0, W, H); return; }
    const s = Math.max(W / vw, H / vh); // object-cover
    ctx.save();
    if (mirrored()) { ctx.translate(W, 0); ctx.scale(-1, 1); }
    ctx.drawImage(video, (W - vw * s) / 2, (H - vh * s) / 2, vw * s, vh * s);
    ctx.restore();
    if (overlay.width && overlay.height) ctx.drawImage(overlay, 0, 0, W, H);
  };
  paint();
  const timer = setInterval(paint, 1000 / FPS);
  const track = canvas.captureStream(FPS).getVideoTracks()[0]!;
  return {
    track,
    showScreen: (on) => { screen = on; paint(); },
    stop: () => { clearInterval(timer); track.stop(); },
  };
}
