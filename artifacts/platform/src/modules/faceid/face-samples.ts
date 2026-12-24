// Ro'yxatga olishda namuna sifatini tekshirish: kerakli burchak, aniqlik va rasm fayllari.
import type { FaceResult } from "@/lib/face";

// 7 ta burchak: to'g'ri, ikki tomonga biroz, ikki tomonga ko'proq (yarim profil), yuqori, past.
// Shunda kioskda yon tomondan (~45° gacha) va boshini egib o'tsa ham taniydi.
// Chap/o'ng kamera tomoniga qarab almashishi mumkin — shuning uchun "qaysi tomonga" emas, "farq" tekshiriladi.
export interface PoseCtx { yaw0: number; pitch0: number; side: number } // side: 1-burilish ishorasi (+1/−1)
export const POSES: { hint: string; ok: (f: FaceResult, c: PoseCtx) => boolean }[] = [
  { hint: "To'g'ri kameraga qarang", ok: (f) => Math.abs(f.yaw) < 0.15 },
  { hint: "Boshni biroz chapga buring", ok: (f, c) => Math.abs(f.yaw - c.yaw0) >= 0.12 },
  { hint: "Endi biroz o'ngga buring", ok: (f, c) => (f.yaw - c.yaw0) * c.side <= -0.12 },
  { hint: "Chapga ko'proq buring (yarim yon)", ok: (f, c) => (f.yaw - c.yaw0) * c.side >= 0.25 },
  { hint: "O'ngga ko'proq buring (yarim yon)", ok: (f, c) => (f.yaw - c.yaw0) * c.side <= -0.25 },
  { hint: "Biroz yuqoriga qarang", ok: (f, c) => f.pitch - c.pitch0 <= -0.04 },
  { hint: "Biroz pastga qarang", ok: (f, c) => f.pitch - c.pitch0 >= 0.04 },
];
export const SAMPLES = POSES.length;
export const POSE_NAMES = ["to'g'ri", "chap", "o'ng", "chap yarim", "o'ng yarim", "yuqori", "past"]; // burchak nomlari (qamrov matni uchun)
export const simPct = (d: number) => Math.round(Math.max(0, Math.min(1, (0.6 - d) / 0.6)) * 99);
export const POSE_WAIT_MS = 2000; // shu vaqt ichida kerakli holat bo'lmasa — bor holatni olamiz (qotib qolmasin)
export const CHAIN_MAX = 0.62; // yangi namuna oldingilaridan biriga shunchalik yaqin bo'lishi kerak (o'sha odam)
export const SHARP_MIN = 55; // #2: yuz tasviri shunchalik aniq (Laplacian-varians) bo'lishi kerak — xira rasmni rad etamiz.
                      // Agar juda qattiq bo'lsa (hech kim tusha olmasa) — bu sonni kamaytiring; xira o'tsa — oshiring.

// Yuz sohasining "aniqligi" (xira emasmi): Laplacian varians. Katta son = aniq, kichik = xira.
export function faceSharpness(src: CanvasImageSource, box: { x: number; y: number; width: number; height: number }): number {
  try {
    const S = 80;
    const c = document.createElement("canvas"); c.width = S; c.height = S;
    const ctx = c.getContext("2d", { willReadFrequently: true });
    if (!ctx || box.width < 4 || box.height < 4) return 999;
    ctx.drawImage(src, Math.max(0, box.x), Math.max(0, box.y), box.width, box.height, 0, 0, S, S);
    const d = ctx.getImageData(0, 0, S, S).data;
    const g = new Float64Array(S * S);
    for (let i = 0; i < S * S; i++) g[i] = 0.299 * d[i * 4]! + 0.587 * d[i * 4 + 1]! + 0.114 * d[i * 4 + 2]!;
    let mean = 0, cnt = 0;
    const lap = new Float64Array(S * S);
    for (let y = 1; y < S - 1; y++) for (let x = 1; x < S - 1; x++) {
      const i = y * S + x;
      const v = 4 * g[i]! - g[i - 1]! - g[i + 1]! - g[i - S]! - g[i + S]!;
      lap[cnt++] = v; mean += v;
    }
    if (cnt === 0) return 999;
    mean /= cnt;
    let varr = 0;
    for (let i = 0; i < cnt; i++) { const dd = lap[i]! - mean; varr += dd * dd; }
    return varr / cnt;
  } catch { return 999; }
}

// Rasmdan ro'yxatga olish uchun: fayldan HTMLImageElement
export function fileToImage(file: File): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error("Rasmni ochib bo'lmadi"));
    img.src = URL.createObjectURL(file);
  });
}
