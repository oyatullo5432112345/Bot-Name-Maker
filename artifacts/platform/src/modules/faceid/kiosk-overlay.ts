// Kamera ustidagi chizma: har yuz atrofida 128 chiziqli aylana (yuz izi = 128 son) va tanilgan ism.
import type { Box } from "@/lib/face";
import { RING_SEG, type DrawItem } from "./kiosk-model";

// Ramkani kadrdan kadrga silliq ko'chirish — aylana yuzga tebranmay yopishsin
export function lerpBox(a: Box, b: Box, t: number): Box {
  return {
    x: a.x + (b.x - a.x) * t,
    y: a.y + (b.y - a.y) * t,
    width: a.width + (b.width - a.width) * t,
    height: a.height + (b.height - a.height) * t,
  };
}

// Eski Safari'da ctx.roundRect yo'q — o'zimiz chizamiz
function pill(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

/** Ekrandagi aylana (px) */
export interface Ring { x: number; y: number; r: number }

/** Aylana to'rtburchakka tegib turibdimi */
export const touches = (c: Ring, b: DOMRect): boolean =>
  Math.hypot(c.x - Math.max(b.left, Math.min(c.x, b.right)), c.y - Math.max(b.top, Math.min(c.y, b.bottom))) < c.r;

/** Chizilgan aylanalarni qaytaradi. Video object-cover bo'yicha joylashadi; oldingi kamerada (mirrored) ko'zgu tasviri */
export function drawFaces(canvas: HTMLCanvasElement, video: HTMLVideoElement, items: DrawItem[], mirrored: boolean): Ring[] {
  const dpr = Math.min(window.devicePixelRatio || 1, 2);
  const cw = canvas.clientWidth;
  const ch = canvas.clientHeight;
  const W = Math.round(cw * dpr);
  const H = Math.round(ch * dpr);
  if (canvas.width !== W) canvas.width = W;
  if (canvas.height !== H) canvas.height = H;
  const ctx = canvas.getContext("2d");
  if (!ctx) return [];
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  ctx.clearRect(0, 0, cw, ch);
  if (!video.videoWidth || items.length === 0) return [];
  const rings: Ring[] = [];
  const scale = Math.max(cw / video.videoWidth, ch / video.videoHeight);
  const ox = (cw - video.videoWidth * scale) / 2;
  const oy = (ch - video.videoHeight * scale) / 2;
  ctx.lineCap = "round";
  for (const it of items) {
    let x = it.box.x * scale + ox;
    const y = it.box.y * scale + oy;
    const w = it.box.width * scale;
    const h = it.box.height * scale;
    if (mirrored) x = cw - x - w;
    const cx = x + w / 2;
    const cy = y + h / 2;
    // Aylana butun yuzni ichiga oladi: yarim diagonal — qutining burchaklari shu masofada.
    // Aylana yuzga yopishib turadi — katta emas, ingichka halqa (yuz ichida qoladi)
    const base = Math.max(w, h) * 0.5;
    const inner = base * 1.18;   // ichki chekka — yuzni o'rab turadi
    const outer = base * 1.42;   // tashqi chekka — ortiqcha katta emas
    rings.push({ x: cx, y: cy, r: outer });
    const green = Math.max(0, Math.min(RING_SEG, it.green));
    const GREEN = "#34D399";
    const RED = it.state === "reject" ? "#EF4444" : "#F87171";
    // 128 ta chiziq — o'ng tomondan (0°) soat yo'nalishida (pastga)
    for (let i = 0; i < RING_SEG; i++) {
      const a = (i / RING_SEG) * Math.PI * 2;
      const filled = it.state === "ok" || (it.state === "scan" && i < green);
      ctx.strokeStyle = it.state === "reject" ? RED : filled ? GREEN : RED;
      ctx.lineWidth = filled ? 3.4 : 2.2;
      const ca = Math.cos(a), sa = Math.sin(a);
      ctx.beginPath();
      ctx.moveTo(cx + ca * inner, cy + sa * inner);
      ctx.lineTo(cx + ca * outer, cy + sa * outer);
      ctx.stroke();
    }
    if (it.text) {
      const fs = Math.max(14, Math.min(24, w * 0.14));
      ctx.font = `700 ${fs}px system-ui, -apple-system, Segoe UI, Roboto, sans-serif`;
      const tw = ctx.measureText(it.text).width;
      const ph = fs + 10;
      const pw = tw + 18;
      const px = Math.min(Math.max(4, cx - pw / 2), cw - pw - 4);
      const py = Math.min(ch - ph - 4, cy + outer + 8);
      ctx.fillStyle = it.state === "ok" ? GREEN : "#22D3EE";
      pill(ctx, px, py, pw, ph, ph / 2);
      ctx.fill();
      ctx.fillStyle = "#05070F";
      ctx.textBaseline = "middle";
      ctx.fillText(it.text, px + 9, py + ph / 2 + 1);
    }
  }
  return rings;
}
