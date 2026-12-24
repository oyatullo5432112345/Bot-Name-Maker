import { addDays, uzKun, uzToday, uzWeekday } from "@/lib/uz-date";

export interface OquvchiVazifa { id: string; fan: string; matn: string; muddat: string; ustoz: string; bajardi: boolean }
export interface UstozVazifa { id: string; class_name: string; fan: string; matn: string; muddat: string; ustoz: string; jami: number; bajardi: number }

/** "bugun", "ertaga" yoki "28-dekabr, dushanba" */
export function muddatMatni(muddat: string, bugun = uzToday()): string {
  if (muddat === bugun) return "bugun";
  if (muddat === addDays(bugun, 1)) return "ertaga";
  return `${uzKun(muddat)}, ${uzWeekday(muddat)}`;
}
