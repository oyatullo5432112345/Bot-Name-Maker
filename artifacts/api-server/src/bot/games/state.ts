// O'yinni sozlash holati (o'qituvchining shaxsiy chatida) va boshlovchi ma'lumoti.
import { createSessionStore } from "../session-store.js";
import type { MathLevel } from "./questions.js";

export interface GameWho {
  kind: "student" | "staff" | "admin" | "tuman" | "guest"; // guest — platformada yo'q guruh admini
  tgId: number;
  full_name?: string;
  login?: string;
  role?: string;
  maktab_id?: number | null; // null — bosh admin
}

export function isStaff(who: GameWho | null): who is GameWho {
  return !!who && (who.kind === "staff" || who.kind === "admin");
}
export function nameOf(who: GameWho): string {
  return who.kind === "admin" ? "Administrator" : who.full_name ?? "O'qituvchi";
}
export function loginOf(who: GameWho): string {
  return who.kind === "admin" ? "admin" : who.login ?? "";
}

export type Src =
  | { kind: "math"; level: MathLevel }
  | { kind: "set"; id: string; title: string; total: number }
  | { kind: "mon"; id: string; title: string; total: number }
  | { kind: "rid"; total: number };

export type Setup =
  | { type: "idle" }
  | {
      type: "setup";
      chatId: number;
      chatTitle: string;
      className: string;
      classId: string | null;
      src?: Src;
      count: number;
      seconds: number;
      awaiting?: boolean; // o'qituvchi savollarini yozib yuborishini kutyapmiz
      starterName?: string; // o'yinni boshlovchi (guruh admini bo'lsa — Telegram ismi)
      byGroupAdmin?: boolean; // platforma xodimi emas, guruh admini boshlagan
    };

export const setups = createSessionStore<Setup>("bot_games", { type: "idle" });
void setups.loadAll();

export function getS(id: number): Setup {
  return setups.get(id) ?? { type: "idle" };
}

/** Foydalanuvchi boshqa menyu tugmasini bossa — o'yin sozlashini bekor qilamiz */
export function resetGameSetup(userId: number): void {
  if (getS(userId).type !== "idle") setups.set(userId, { type: "idle" });
}
