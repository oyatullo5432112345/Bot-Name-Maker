// Shaxsiy chatdagi yozib tugatilmagan ish (davomat, sinfga xabar) — bazada saqlanadi.
import type { Tur } from "../modules/ota-ona/ariza.js";
import type { Kim } from "../modules/ota-ona/sorov.js";
import { createSessionStore } from "./session-store.js";

export type FState =
  | { type: "idle" }
  | {
      type: "att";
      classId: string;
      className: string;
      date: string;
      logins: string[];
      names: string[];
      marks: Record<string, "a" | "l" | "e">;
      messageId?: number;
      /** Rahbariyat: "sababli" qo'ya oladi. Boshqalar uchun u arizani tasdiqlash orqali qo'yiladi */
      sababli?: boolean;
    }
  | { type: "cmsg"; classId: string; className: string }
  | { type: "cmsg_confirm"; classId: string; className: string; messageId: number }
  // Ota-ona QR orqali ulanyapti: sinf tanlanadi, ism yoziladi, kimligi va telefoni so'raladi. kirish — kanalga a'zo bo'lgach davom etadigan QR
  | { type: "ulash"; kirish?: string; sinf?: string; login?: string; kim?: Kim }
  // Ota-ona arizasi: farzand (havola), kunlar, sabab turi. yozadi — keyingi matn izoh, rasm — keyingi rasm hujjat bo'ladi.
  // qosh — yuborilgan arizaga hujjat qo'shilyapti (ariza raqami)
  | { type: "ariza"; havola: string; boshi?: string; oxiri?: string; tur?: Tur; izoh?: string; yozadi?: boolean; rasm?: boolean; fayl?: string; qosh?: string };

const fstates = createSessionStore<FState>("bot_features", { type: "idle" });
void fstates.loadAll();

export function getF(userId: number): FState {
  return fstates.get(userId) ?? { type: "idle" };
}
export function setF(userId: number, s: FState): void {
  fstates.set(userId, s);
}
