// "Aql o'yinlari" ro'yxati: nomi, qoidasi va darajalar tavsifi. Qoida matni o'yin kodidagi sonlardan olinadi.
import { Brain, Calculator, Droplets, Grid3x3, Lightbulb, ListOrdered, SpellCheck, type LucideIcon } from "lucide-react";
import sudokuData from "./data/sudoku.json";
import suvData from "./data/suv.json";

export const LEVELS = 10;

/** Savolli o'yinlar: har to'g'ri javobga ball, tez javobga qo'shimcha */
export const POINTS = 10;
export const SPEED_POINTS = 5;
export const QUIZ_COUNT = 6;
export const QUIZ_SECONDS = 30;
export const WORD_COUNT = 6;
export const WORD_SECONDS = 40;

/** Tez hisob: daraja bo'yicha amallar va 1–2–3 yulduz uchun kerakli to'g'ri javoblar */
export const MATH_SECONDS = 60;
export const MATH_LEVELS = [
  { text: "20 gacha qo'shish", stars: [8, 13, 18] },
  { text: "20 gacha ayirish", stars: [8, 13, 18] },
  { text: "100 gacha qo'shish va ayirish", stars: [6, 10, 14] },
  { text: "5 gacha ko'paytirish jadvali", stars: [8, 13, 18] },
  { text: "9 gacha ko'paytirish jadvali", stars: [7, 11, 16] },
  { text: "Jadvaldagi bo'lish", stars: [7, 11, 16] },
  { text: "Ikki xonali sonni bir xonaliga ko'paytirish", stars: [4, 7, 10] },
  { text: "Ikki amalli misollar", stars: [4, 7, 10] },
  { text: "Qavsli misollar", stars: [4, 6, 9] },
  { text: "Hamma amal aralash", stars: [4, 6, 9] },
] as const;

/** Xotira: juftlar soni, vaqt; 6-darajadan juftlar misol va javobdan iborat */
export const MEMORY_LEVELS = [
  { pairs: 4, seconds: 60, math: false }, { pairs: 6, seconds: 60, math: false },
  { pairs: 8, seconds: 90, math: false }, { pairs: 10, seconds: 120, math: false },
  { pairs: 12, seconds: 150, math: false }, { pairs: 6, seconds: 90, math: true },
  { pairs: 8, seconds: 120, math: true }, { pairs: 10, seconds: 150, math: true },
  { pairs: 10, seconds: 120, math: true }, { pairs: 12, seconds: 180, math: true },
] as const;
export const memoryLimits = (pairs: number) => ({ three: Math.ceil(pairs * 1.75), two: Math.ceil(pairs * 2.5) });

/** Suv o'lchash: eng kam harakatdan ko'pi bilan shuncha ortiq bo'lsa 2 yulduz */
export const WATER_TWO_STAR_EXTRA = 2;
/** Javoblar ulushi bo'yicha yulduz (savollar va so'zlar) */
export const starsByCorrect = (ok: number, total: number) => (ok === total ? 3 : ok >= total - 1 ? 2 : ok >= total - 2 ? 1 : 0);
/** Ulgurgan vaqt bo'yicha yulduz (sudoku) */
export const starsByTime = (left: number, total: number) => (left >= total / 2 ? 3 : left >= total / 4 ? 2 : 1);

const QUIZ_STARS = (n: number) => `${n - 2} ta to'g'ri javob — 1 yulduz, ${n - 1} ta — 2 yulduz, ${n} ta — 3 yulduz.`;
const QUIZ_POINTS = `Har to'g'ri javobga ${POINTS} ball, tez javobga yana ${SPEED_POINTS} ballgacha.`;

export type GameId = "hisob" | "sonlar" | "sudoku" | "xotira" | "sozlar" | "suv" | "zukko";
export type GameInfo = {
  id: GameId; title: string; desc: string; icon: LucideIcon; color: string; image?: string;
  rules: string[]; level: (n: number) => string;
};

export const GAMES: GameInfo[] = [
  {
    id: "hisob", title: "Tez hisob", desc: "Bir daqiqada iloji boricha ko'p misol yeching", icon: Calculator, color: "#38bdf8",
    rules: [
      `Vaqt: ${MATH_SECONDS} soniya. Javobni raqamli tugmalar bilan yozib, ✓ ni bosing.`,
      `Har to'g'ri javobga ${POINTS} ball. Xato javobda ball ayrilmaydi, keyingi misol chiqadi.`,
      "Yulduz to'g'ri javoblar soniga qarab beriladi, kerakli son har darajada yozilgan.",
    ],
    level: (n) => { const m = MATH_LEVELS[n - 1]!; return `${m.text}. Yulduzlar: ${m.stars.join(", ")} ta javob`; },
  },
  {
    id: "sonlar", title: "Sonlar siri", desc: "Qatordagi qoidani topib, keyingi sonni ayting", icon: ListOrdered, color: "#a78bfa",
    rules: [`${QUIZ_COUNT} ta qator, har biriga ${QUIZ_SECONDS} soniya.`, QUIZ_POINTS, QUIZ_STARS(QUIZ_COUNT)],
    level: (n) => ["Bir xil son qo'shiladi", "Bir xil son ayriladi", "Ko'paytirish", "Navbat bilan qo'shish va ayirish", "O'sib boruvchi farq",
      "Kvadrat sonlar", "Ko'paytirish va qo'shish", "Oldingi ikki son yig'indisi", "Ikki qator aralash", "Navbat bilan ikki amal"][n - 1]!,
  },
  {
    id: "sudoku", title: "Mini sudoku", desc: "Sonlar qator, ustun va blokda takrorlanmasin", icon: Grid3x3, color: "#34d399",
    rules: [
      "Har qator, har ustun va har blokda har son faqat bir marta bo'ladi.",
      "Takrorlangan son qizil rangda ko'rinadi. Boshida berilgan sonlar o'zgarmaydi.",
      "To'g'ri yechimga 50 ball, qolgan vaqtga yana 50 ballgacha. Vaqtning yarmi qolsa 3 yulduz, choragi qolsa 2 yulduz.",
    ],
    level: (n) => { const d = sudokuData[n - 1]!; return `${d.olcham}×${d.olcham}, ${d.jumboqlar[0]!.boshlangich.filter((x) => !x).length} ta bo'sh katak, ${d.daqiqa} daqiqa`; },
  },
  {
    id: "xotira", title: "Xotira kartalari", desc: "Kartalarni ochib, juftlarini toping", icon: Brain, color: "#f472b6",
    rules: [
      "Bir yurishda ikkita karta ochiladi. Juft bo'lsa ochiq qoladi, bo'lmasa yopiladi.",
      "1–5-darajada bir xil rasmlar, 6-darajadan misol va uning javobi juft bo'ladi.",
      "Har juftga 10 ball, har ortiqcha yurishga 2 ball kamayadi. Yulduz yurishlar soniga qarab beriladi.",
    ],
    level: (n) => { const m = MEMORY_LEVELS[n - 1]!, l = memoryLimits(m.pairs); return `${m.pairs} juft, ${m.seconds} soniya. 3 yulduz: ${l.three} yurishgacha, 2 yulduz: ${l.two} gacha`; },
  },
  {
    id: "sozlar", title: "So'z ustasi", desc: "Aralash harflardan to'g'ri so'z tuzing", icon: SpellCheck, color: "#fbbf24",
    rules: [
      `${WORD_COUNT} ta so'z, har biriga ${WORD_SECONDS} soniya. Rasm so'zning ma'nosini bildiradi.`,
      "sh, ch, o' va g' bitta harf hisoblanadi. Xato tuzilsa, vaqt tugaguncha qayta urinish mumkin.",
      QUIZ_POINTS, QUIZ_STARS(WORD_COUNT),
    ],
    level: (n) => ["3 harfli so'zlar", "4 harfli so'zlar", "4–5 harfli so'zlar", "5 harfli so'zlar", "5–6 harfli so'zlar", "6 harfli so'zlar",
      "7–8 harfli so'zlar", "7–8 harfli so'zlar", "8–9 harfli so'zlar", "9–10 harfli so'zlar"][n - 1]!,
  },
  {
    id: "suv", title: "Suv o'lchash", desc: "Idishlar yordamida aniq miqdorda suv o'lchang", icon: Droplets, color: "#22d3ee", image: "suv-karta",
    rules: [
      "Idishni to'ldiring, bo'shating yoki suvini boshqasiga quying. Quyganda idish to'lguncha quyiladi.",
      "Vaqt cheklanmagan, lekin har harakat sanaladi. Bitta idishda kerakli miqdor bo'lsa, daraja tugaydi.",
      `Eng kam harakatga 100 ball va 3 yulduz. Har ortiqcha harakat 10 ball kamaytiradi, ${WATER_TWO_STAR_EXTRA} tagacha ortiqchasi 2 yulduz.`,
    ],
    level: (n) => { const p = suvData[n - 1]!; return `${p.idish.join(", ")} litrli idishlar bilan ${p.maqsad} litr. Eng kami ${p.engKam} harakat${p.jomrak ? "" : ", jo'mraksiz"}`; },
  },
  {
    id: "zukko", title: "Zukko savollar", desc: "Topishmoq va mantiqiy masalalar", icon: Lightbulb, color: "#fb923c",
    rules: [`${QUIZ_COUNT} ta savol, har biriga ${QUIZ_SECONDS} soniya.`, QUIZ_POINTS, QUIZ_STARS(QUIZ_COUNT)],
    level: (n) => (n <= 3 ? "Topishmoqlar va yengil masalalar" : n <= 6 ? "O'rta masalalar" : "Murakkab masalalar"),
  },
];

/** O'yin tugagach natija ekraniga beriladigan ma'lumot */
export type Result = { stars: number; score: number; facts: [string, string][]; note?: string };
export type PlayProps = { level: number; onDone: (r: Result) => void };

export const mmss = (sec: number) => { const s = Math.ceil(sec); return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`; };
export const shuffle = <T,>(list: readonly T[]): T[] => {
  const a = [...list];
  for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j]!, a[i]!]; }
  return a;
};
