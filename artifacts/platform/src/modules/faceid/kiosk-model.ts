// Kiosk ma'lumot turlari va qoidalari (ekran va kamerasiz).
import type { Box, Person } from "@/lib/face";

export interface Settings {
  late_after: string;
  notify: boolean;
  threshold: number;
  min_stay: number;
  open_from: string;   // "06:00" — Face ID shu vaqtdan ochiladi
  close_after: string; // "14:30" — shu vaqtdan keyin yopiladi
  late_until: string;  // "10:00" — shu vaqtgacha kelsa "kech keldi"
}

export type Mode = "auto" | "in" | "out";
export type Action = "in" | "out" | "already_in" | "already_out";

export interface KPerson extends Person {
  left_ms?: number | null;
  permit?: boolean; // bugun erta ketishiga ruxsat berilgan
}

export interface KioskEvent {
  key: string;
  name: string;
  class_name: string;
  time: string;
  kind: "in" | "late" | "out" | "early";
}

export type ToastKind = "in" | "late" | "out" | "early" | "already_in" | "already_out" | "unknown";
export interface Toast {
  id: number;
  kind: ToastKind;
  login: string;
  name: string;
  cls: string;
  time: string;
  end?: string | null;
  until: number;
  pct?: number; // tanish ishonchi, % (0..99)
}

export interface ScanReply {
  event: Action;
  name: string;
  class_name: string;
  time: string;
  status?: string;
  early?: boolean;
  lessons_end?: string | null;
}

export interface DrawItem {
  box: Box;
  green: number;             // 0..128 — yashil segmentlar soni
  state: "scan" | "ok" | "reject";
  text: string;
}
export interface RingState {
  green: number;             // joriy yashil daraja (0..128)
  cand: string | null;       // to'planayotgan nomzod (login)
  confirmed: string | null;  // tasdiqlangan login
  confirmedName: string;
  rejectUntil: number;       // shu vaqtgacha "Rad etildi" ko'rsatiladi
  sbox: Box | null;          // silliqlangan ramka — aylana yuzga tebranmay yopishadi
  miss: number;              // ketma-ket mos kelmagan kadrlar
  seenAt: number;            // yuz birinchi ko'ringan kadr boshlangan payt (performance.now)
  frames: number;            // shundan beri nechta kadr ko'rildi
}

/** Kadrdagi eng yaqin moslik: ekrandagi "masofa / farq" ko'rsatkichi uchun, tanishga ta'sir qilmaydi */
export interface MatchInfo { dist: number; th: number; gap: number; margin: number }
/** Oxirgi tasdiq: yuz topilgandan tasdiqlangunga qadar */
export interface LastScan { ms: number; frames: number; dist: number }

/** Kadr nega o'tmadi (o'tgan bo'lsa — null) */
export const blockedBy = (m: MatchInfo): string | null =>
  m.dist >= m.th ? "masofa uzoq" : m.gap <= m.margin ? "boshqa odamga ham o'xshash" : null;

export const RING_SEG = 128; // aylana 128 ta chiziqdan iborat

/** /faceid/descriptors javobi */
export interface PeopleReply {
  date: string;
  now: number;
  settings: Settings;
  starts?: Record<string, string>;
  out_from?: Record<string, string> | null;
  people: KPerson[];
}

// ── Aniqlik darajasi (butun maktab miqyosida xato taniyishni kamaytirish) ──
// O'quvchilar soni oshgani sari ikki odamning yuz izi bir-biriga yaqinlashadi.
// Shuning uchun: masofa chegarasi (threshold), 1- va 2-o'rin orasidagi farq (margin)
// va tasdiq uchun kerakli ovozlar (votes) — qanchalik qat'iy bo'lsa, xato shunchalik kam.
export type Precision = "yumshoq" | "standart" | "qattiq";
// inputSize — topuvchining kirish o'lchami: kichik = TEZ, katta = ANIQ.
// Shu bilan "Yumshoq" tez ishlaydi, "Qattiq" eng aniq (yon tomon/uzoqdan).
export interface PrecisionProfile { threshold: number; margin: number; votes: number; inputSize: number; label: string; note: string }
export const PRECISION: Record<Precision, PrecisionProfile> = {
  yumshoq:  { threshold: 0.60, margin: 0.04, votes: 2, inputSize: 320, label: "Yumshoq",  note: "Eng oson taniydi — 1-3 o'quvchi, sinov uchun" },
  standart: { threshold: 0.50, margin: 0.08, votes: 2, inputSize: 320, label: "Standart", note: "Tavsiya — tez va ishonchli (maktab eshigi)" },
  qattiq:   { threshold: 0.44, margin: 0.12, votes: 3, inputSize: 448, label: "Qattiq",   note: "Eng aniq — ko'p o'quvchi, xato taniyishni minimal qiladi" },
};

// "HH:MM" → daqiqa; vaqt oynasini solishtirish uchun
export function toMin(hm: string): number { const [h, m] = hm.split(":").map(Number); return (h || 0) * 60 + (m || 0); }
// O'zbekiston vaqti (qurilma soat mintaqasi noto'g'ri bo'lsa ham)
export function uzClock(withSeconds = false): string {
  return new Date().toLocaleTimeString("en-GB", {
    timeZone: "Asia/Tashkent",
    hour: "2-digit",
    minute: "2-digit",
    ...(withSeconds ? { second: "2-digit" as const } : {}),
    hour12: false,
  });
}

export function shortName(n: string): string {
  return n.split(" ").slice(0, 2).join(" ");
}

// Masofa (euclidean) → ishonch foizi. 0 masofa = 100%, 0.6 = 0%.
export const confPct = (d: number): number => Math.round(Math.max(0, Math.min(1, (0.6 - d) / 0.6)) * 99);

const LEFT_REPEAT_MS = 10 * 60_000; // KETDI rejimida shu vaqt ichida takror belgilanmaydi

export interface DecisionContext {
  now: number; // server soati bo'yicha
  clock: string; // "HH:MM"
  mode: Mode;
  minStay: number; // daqiqa
  /** 2 smenali maktab: sinf → "ketdi" yoziladigan vaqt; 1 smenali maktabda null */
  outFrom: Record<string, string> | null;
}

/** Keldi yoki ketdi? Yakuniy qaror serverda — bu natijani kutmasdan ko'rsatish uchun. */
export function decide(p: KPerson, c: DecisionContext): Action {
  if (c.outFrom) {
    if (!p.arrived) return "in";
    if (p.left) return "already_out";
    if (p.permit) return "out"; // ketishiga ruxsat berilgan
    return c.clock >= (c.outFrom[p.class_name] ?? c.outFrom["*"] ?? "00:00") ? "out" : "already_in";
  }
  if (c.mode === "in") return p.arrived ? "already_in" : "in";
  if (c.mode === "out") return p.left_ms && c.now - p.left_ms < LEFT_REPEAT_MS ? "already_out" : "out";
  if (!p.arrived) return "in";
  if (p.left) return "already_out";
  if (p.arrived_ms && c.now - p.arrived_ms < c.minStay * 60_000) return "already_in";
  return "out";
}

/**
 * Serverdan kelgan ro'yxatni kioskdagi bilan birlashtiradi. Holat serverniki; faqat hali serverga yetmagan
 * belgilar (`unsynced`) kioskdan olinadi. Yengil yangilashda yuz izlari eskisidan ko'chiriladi,
 * `complete: false` — ro'yxatga yangi odam qo'shilgan, to'liq yuklash kerak.
 */
export function mergePeople(old: KPerson[], fresh: KPerson[], light: boolean, unsynced: (p: KPerson) => boolean): { people: KPerson[]; complete: boolean } {
  const known = new Map(old.map((p) => [p.login, p]));
  const merged = fresh.map((p) => {
    const o = known.get(p.login);
    const next = { ...p, d: light ? o?.d ?? [] : p.d };
    if (!o || !unsynced(o)) return next;
    if (o.arrived && !p.arrived) Object.assign(next, { arrived: o.arrived, arrived_ms: o.arrived_ms });
    if (o.left && !p.left) Object.assign(next, { left: o.left, left_ms: o.left_ms });
    return next;
  });
  const people = merged.filter((p) => p.d.length > 0);
  return { people, complete: people.length === merged.length };
}
