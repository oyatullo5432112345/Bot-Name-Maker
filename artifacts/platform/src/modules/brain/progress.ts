// Yutuqlar faqat shu qurilmada saqlanadi (bazaga yozilmaydi), har foydalanuvchiga alohida
import { LEVELS, type GameId, type Result } from "./games";

export type Best = { stars: number; score: number };
type Saved = Partial<Record<GameId, Record<string, Best>>>;

const key = (login: string) => `aql-oyinlari:${login}`;

export function loadProgress(login: string): Saved {
  try {
    const v: unknown = JSON.parse(localStorage.getItem(key(login)) ?? "{}");
    return v && typeof v === "object" ? v as Saved : {};
  } catch { return {}; }
}

/** Yaxshiroq natija bo'lsagina yozadi; ball yangi rekord bo'lsa true */
export function saveResult(login: string, game: GameId, level: number, r: Result): boolean {
  if (r.stars < 1) return false;
  const all = loadProgress(login), old = all[game]?.[level];
  const best = { stars: Math.max(r.stars, old?.stars ?? 0), score: Math.max(r.score, old?.score ?? 0) };
  try { localStorage.setItem(key(login), JSON.stringify({ ...all, [game]: { ...all[game], [level]: best } })); } catch { /* xotira yopiq: o'yin baribir ishlaydi */ }
  return r.score > (old?.score ?? 0);
}

export function summary(saved: Saved, game: GameId) {
  const levels = saved[game] ?? {};
  let opened = 1;
  while (opened < LEVELS && (levels[opened]?.stars ?? 0) >= 1) opened++;
  const list = Object.values(levels);
  return { levels, opened, passed: list.filter((l) => l.stars >= 1).length, stars: list.reduce((s, l) => s + l.stars, 0) };
}
