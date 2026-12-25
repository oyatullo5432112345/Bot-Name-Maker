import { uzKun } from "@/lib/uz-date";

export type Tur = "kasal" | "marosim" | "dafn" | "boshqa";
export interface Ariza {
  id: string; boshi: string; oxiri: string; sabab: string; holat: "kutilmoqda" | "tasdiqlandi" | "rad"; javob: string;
  tur: Tur; bosqich: "sinf" | "rahbar"; tekshiruv: "" | "chek" | "takror" | "qr" | "rasm" | "dmed";
}
export const kunlar = (a: Pick<Ariza, "boshi" | "oxiri">) => (a.boshi === a.oxiri ? uzKun(a.boshi) : `${uzKun(a.boshi)} – ${uzKun(a.oxiri)}`);

const SARIQ = "text-amber-700 dark:text-amber-300";
export function holati(a: Pick<Ariza, "holat" | "bosqich">): { nom: string; rang: string } {
  if (a.holat === "tasdiqlandi") return { nom: "Tasdiqlandi", rang: "text-emerald-700 dark:text-emerald-300" };
  if (a.holat === "rad") return { nom: "Rad etildi", rang: "text-rose-700 dark:text-rose-300" };
  return a.bosqich === "sinf" ? { nom: "Sinf rahbarida", rang: SARIQ } : { nom: "Rahbariyatda", rang: SARIQ };
}

/** Chek yoki ma'lumotnoma surati: QR kod o'qiladigan darajada kichraytiriladi */
export async function hujjatRasmi(f: File): Promise<string> {
  const url = URL.createObjectURL(f);
  try {
    const i = new Image();
    i.src = url;
    await i.decode().catch(() => { throw new Error("Bu faylni ochib bo'lmadi. Suratga olib yuklang"); });
    const s = Math.min(1, 2200 / Math.max(i.naturalWidth, i.naturalHeight)), c = document.createElement("canvas");
    c.width = Math.round(i.naturalWidth * s); c.height = Math.round(i.naturalHeight * s);
    const g = c.getContext("2d")!;
    g.imageSmoothingQuality = "high"; g.fillStyle = "#fff"; g.fillRect(0, 0, c.width, c.height); g.drawImage(i, 0, 0, c.width, c.height);
    return c.toDataURL("image/jpeg", 0.85);
  } finally { URL.revokeObjectURL(url); }
}

/** DMED'dan yuklab olingan PDF: o'zgartirilmasdan yuboriladi */
export async function pdfOl(f: File): Promise<string> {
  if (f.type !== "application/pdf" && !/\.pdf$/i.test(f.name)) throw new Error("DMED'dan yuklab olingan PDF faylni tanlang");
  if (f.size > 4_000_000) throw new Error("Fayl juda katta");
  return new Promise((ok, yoq) => { const r = new FileReader(); r.onload = () => ok(String(r.result)); r.onerror = () => yoq(new Error("Faylni ochib bo'lmadi")); r.readAsDataURL(f); });
}
