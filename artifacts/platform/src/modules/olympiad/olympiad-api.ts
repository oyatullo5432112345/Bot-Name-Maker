// Olimpiada sahifalari uchun umumiy: fanlar, bosqichlar va serverga yozish
import { api } from "@/lib/face";

/** Serverga yozish. Server rad etsa xato tashlaydi, shunda "saqlandi" deb yolg'on xabar chiqmaydi. */
export function send(path: string, method: "POST" | "PATCH" | "DELETE", body?: unknown): Promise<unknown> {
  return api(`/olimpiada${path}`, { method, ...(body === undefined ? {} : { body: JSON.stringify(body) }) });
}

export function failToast(title: string, e: unknown) {
  return { variant: "destructive" as const, title, description: (e as Error).message };
}

export const FANLAR = [
  "Matematika","Fizika","Kimyo","Biologiya","Informatika","Ingliz tili",
  "Rus tili","Ona tili va adabiyot","Tarix","Geografiya","Huquq","Iqtisodiyot",
  "Astronomiya","Chizmachilik","Texnologiya",
];
export const BOSQICHLAR = ["maktab", "tuman", "viloyat", "respublika"];
export const MEDAL = ["🥇", "🥈", "🥉"];
export const MEDAL_BG = [
  "from-yellow-400/20 to-amber-500/20 border-yellow-400/40",
  "from-slate-300/20 to-slate-400/20 border-slate-400/40",
  "from-amber-600/20 to-orange-700/20 border-amber-600/40",
];
