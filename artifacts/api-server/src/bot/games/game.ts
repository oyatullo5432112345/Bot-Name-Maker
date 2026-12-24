// Ketayotgan o'yin holati (xotirada) va umumiy hisob-kitob.
import type { Api } from "grammy";
import { esc } from "../../lib/tg-shared.js";
import { MATH_LEVEL_LABEL, type GQ } from "./questions.js";
import type { Src } from "./state.js";

export interface Player {
  id: number;
  name: string;
  login: string | null;
  className: string | null;
  maktabId: number | null;
  score: number;
  roundStart: number; // raund boshidagi ball (raund yakuni jadvalida +delta uchun)
  correct: number;
  answered: number;
  streak: number;
  best: number;
  fastMs: number | null;
}

export type Phase = "lobby" | "question" | "reveal" | "paused" | "finished";

export interface Game {
  api: Api;
  chatId: number;
  className: string;
  classId: string | null;
  teacherId: number;
  teacherName: string;
  teacherLogin: string;
  awards: boolean; // tanga faqat maktab o'qituvchisi boshlagan o'yinda beriladi
  title: string;
  questions: GQ[];
  rounds: number[]; // har bir savolning raundi (1, 2, 3)
  seconds: number;
  idx: number;
  phase: Phase;
  pauseRequested: boolean;
  pollId: string | null;
  pollMsgId: number | null;
  cardMsgId: number | null;
  nextCard: Promise<Buffer | null> | null;
  qStart: number;
  qAnswers: Map<number, { correct: boolean; ms: number }>;
  players: Map<number, Player>;
  timer: ReturnType<typeof setTimeout> | null;
  panelMsgId: number | null;
}

export const games = new Map<number, Game>(); // chatId → o'yin
export const pollToChat = new Map<string, number>(); // pollId → chatId

const MEDALS = ["🥇", "🥈", "🥉"];
export const PRIZES = [15, 10, 5];
export const PARTICIPATION = 2;
export const DAILY_CAP = 30;
export const RATING_PLACE_BONUS = [25, 15, 8];

export const ROUND_NAME: Record<number, string> = { 1: "I RAUND · ISINISH", 2: "II RAUND · ASOSIY", 3: "FINAL" };
export const ROUND_SHORT: Record<number, string> = { 1: "I RAUND", 2: "II RAUND", 3: "FINAL" };

/** Savollarni 3 raundga bo'lish: ~30% isinish (×1), ~40% asosiy (×2), ~30% final (×3) */
export function roundPlan(n: number): number[] {
  const r1 = Math.max(1, Math.round(n * 0.3));
  const r2 = Math.max(r1 + 1, Math.round(n * 0.7));
  return Array.from({ length: n }, (_, i) => (i < r1 ? 1 : i < r2 ? 2 : 3));
}

export function srcLabel(src: Src): string {
  switch (src.kind) {
    case "math": return `Tez hisob · ${MATH_LEVEL_LABEL[src.level]}`;
    case "set": return src.title;
    case "mon": return src.title;
    case "rid": return "Topishmoq va mantiq";
  }
}

export function ranked(g: Game): Player[] {
  return [...g.players.values()].sort(
    (a, b) => b.score - a.score || b.correct - a.correct || (a.fastMs ?? 1e9) - (b.fastMs ?? 1e9)
  );
}

export function shortTop(g: Game, n = 3): string {
  const r = ranked(g).filter((p) => p.score > 0).slice(0, n);
  return r.length ? r.map((p, i) => `${MEDALS[i] ?? ""}${esc(p.name.split(" ")[0])} ${p.score}`).join(" · ") : "—";
}
