// Orolda turgan hamma joylar: o'yinlar, Reyting va Sovg'alar. Tartibi yo'l bo'yicha va ochilish kunlari bilan bir xil.
import { GAMES } from "@/modules/brain/games";
import type { OyinId } from "./oyin-qulfi";

export type JoyId = OyinId | "reyting" | "sovga";
export type OyinJoyi = { id: JoyId; nom: string; izoh: string; href: string; tur: "aql" | "tanga" | "jamoa" | "natija" };

export const JOYLAR: OyinJoyi[] = [
  ...GAMES.map((g): OyinJoyi => ({ id: g.id, nom: g.title, izoh: g.desc, href: `/intellektual/${g.id}`, tur: "aql" })),
  { id: "olam", nom: "Maktab olami", izoh: "Binolar quring, ular har soatda tanga keltiradi", href: "/oyin", tur: "tanga" },
  { id: "hunar", nom: "Milliy hunar", izoh: "Bir xil buyumlarni birlashtirib, milliy xazinani to'ldiring", href: "/oyin/merge", tur: "tanga" },
  { id: "jamoa", nom: "Zukko jamoalar", izoh: "2 yoki 3 jamoa savolli kataklarni ochib, ball yig'adi", href: "/games/board", tur: "jamoa" },
  { id: "charx", nom: "Omadli charxpalak", izoh: "Charxpalak savol yoki o'quvchini tasodifan tanlaydi", href: "/games/wheel", tur: "jamoa" },
  { id: "reyting", nom: "Reyting", izoh: "Tuman, maktab va sinflar reytingi", href: "/reyting", tur: "natija" },
  { id: "sovga", nom: "Sovg'alar", izoh: "Tangangizga sovg'a tanlang", href: "/reyting?tab=sovgalar", tur: "natija" },
];
export const binoRasmi = (id: JoyId) => `${import.meta.env.BASE_URL}orol/${id}.webp?v3`;
