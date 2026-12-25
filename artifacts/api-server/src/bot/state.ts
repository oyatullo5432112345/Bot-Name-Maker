// Shaxsiy chatdagi yozib tugatilmagan ish (davomat, sinfga xabar) — bazada saqlanadi.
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
    }
  | { type: "cmsg"; classId: string; className: string }
  | { type: "cmsg_confirm"; classId: string; className: string; messageId: number }
  // Ota-ona arizasi: farzand (havola), kunlar, sabab. yozadi — keyingi matn sabab bo'ladi
  | { type: "ariza"; havola: string; boshi?: string; oxiri?: string; sabab?: string; yozadi?: boolean };

const fstates = createSessionStore<FState>("bot_features", { type: "idle" });
void fstates.loadAll();

export function getF(userId: number): FState {
  return fstates.get(userId) ?? { type: "idle" };
}
export function setF(userId: number, s: FState): void {
  fstates.set(userId, s);
}
