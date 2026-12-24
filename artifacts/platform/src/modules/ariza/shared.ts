import { uzKun } from "@/lib/uz-date";

export interface Ariza { id: string; boshi: string; oxiri: string; sabab: string; holat: "kutilmoqda" | "tasdiqlandi" | "rad"; javob: string }
export const kunlar = (a: Pick<Ariza, "boshi" | "oxiri">) => (a.boshi === a.oxiri ? uzKun(a.boshi) : `${uzKun(a.boshi)} – ${uzKun(a.oxiri)}`);
export const HOLAT: Record<Ariza["holat"], { nom: string; rang: string }> = {
  kutilmoqda: { nom: "Ko'rib chiqilmoqda", rang: "text-amber-700 dark:text-amber-300" },
  tasdiqlandi: { nom: "Tasdiqlandi", rang: "text-emerald-700 dark:text-emerald-300" },
  rad: { nom: "Rad etildi", rang: "text-rose-700 dark:text-rose-300" },
};
