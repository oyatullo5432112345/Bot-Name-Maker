// Internet yo'qligida belgilar qurilmada saqlanadi va aloqa tiklangach o'z vaqti bilan yuboriladi.
import { api } from "@/lib/face";

const KEY = "faceid_queue_v2";

/** at — belgilangan payt (server soati, ms): kech yuborilsa ham to'g'ri vaqt yoziladi */
export interface QueueItem { student_login: string; mode: "in" | "out"; distance: number; device: string; at?: number; /** davomat allaqachon yozilgan, faqat o'tish saqlanadi */ faqat_otish?: boolean }

function read(): QueueItem[] {
  try { return JSON.parse(localStorage.getItem(KEY) ?? "[]") as QueueItem[]; } catch { return []; }
}
function write(q: QueueItem[]): void {
  try { localStorage.setItem(KEY, JSON.stringify(q)); } catch { /* joy yo'q yoki yopiq */ }
}

export const queueSize = () => read().length;
export const isQueued = (login: string) => read().some((q) => q.student_login === login);

export function enqueue(item: QueueItem): number {
  const q = [...read(), item];
  write(q);
  return q.length;
}

/** Aloqa, server yoki kirish muddati xatosi — keyin qayta yuborish mumkin; qolgan rad javoblari yakuniy */
export function isRetryable(e: unknown): boolean {
  const status = (e as { status?: number }).status;
  return status === undefined || status >= 500 || status === 401 || status === 429;
}

let flushing = false;

/** Navbatni tartib bilan yuboradi; aloqa yana uzilsa to'xtaydi. Qolganlar sonini qaytaradi. */
export async function flushQueue(): Promise<number> {
  if (flushing) return queueSize();
  flushing = true;
  try {
    for (let item = read()[0]; item; item = read()[0]) {
      try {
        await api("/faceid/scan", { method: "POST", body: JSON.stringify(item) });
      } catch (e) {
        if (isRetryable(e)) break;
      }
      write(read().slice(1)); // yuborilayotganda navbat oxiriga yangi belgi qo'shilgan bo'lishi mumkin
    }
  } finally {
    flushing = false;
  }
  return queueSize();
}
