// 5 bosqichli modullar mazmuni: 1 maqsad, 2 ovozli dars, 3 misol, 4 savollar (o'qitish va realistik), 5 yakuniy tekshiruv.
import { createHash } from "node:crypto";
import type { CourseRole } from "./course.js";
import guruh from "./modullar/guruh.json" with { type: "json" };
import oquvchi from "./modullar/oquvchi.json" with { type: "json" };
import oqituvchi from "./modullar/oqituvchi.json" with { type: "json" };
import sinfRahbari from "./modullar/sinf_rahbari.json" with { type: "json" };
import rahbariyat from "./modullar/rahbariyat.json" with { type: "json" };

export const BOSQICHLAR = 5;
/** Yakuniy tekshiruvda 5 tadan nechtasi to'g'ri bo'lishi kerak. O'quvchilarga yengilroq */
export const otishBali = (rol: CourseRole) => (rol === "oquvchi" ? 3 : 4);
export const KERAK_SONIYA = 600; // sertifikat uchun modulda kamida shuncha soniya qatnashiladi
export const URINISH_SONI = 3; // shuncha marta o'ta olmasa, 1 kun qulflanadi

export interface Variant { matn: string; izoh: string; togri?: boolean }
export interface Savol { id: string; savol: string; variantlar: Variant[] }
export interface Modul {
  id: string; nom: string; rasm: string; daqiqa: number;
  /** Dars videosi (MP4), yonida shu nomli .webp muqova turadi. Bo'lmasa faqat ovozli slaydlar chiqadi */
  video: string | null;
  maqsad: string[];
  /** ovozlar: slaydning tayyor ovoz fayllari, vaqt: har gap boshlanadigan soniya. scripts/kurs-ovozi/yarat.py yozadi */
  slaydlar: { sarlavha: string; matn: string; rasm: string; surat?: string; ovozlar?: Record<"ayol" | "erkak", { fayl: string; vaqt: number[] }> }[];
  /** amal bo'lsa null: 3-bosqichda misol o'rniga ish bajariladi */
  misol: { vaziyat: string; qadamlar: string[]; xato: string; togri: string } | null;
  /** guruh: bot sinf guruhiga ulanmaguncha 3-bosqich ochilmaydi va sertifikat berilmaydi */
  amal?: "guruh";
  oqitish: Savol[];
  keys: { nom: string; holat: string; dalil: string; bosqichlar: Savol[] };
  /** Birinchi javob to'g'ri. U faqat serverda turadi */
  yakuniy: { id: string; savol: string; javoblar: string[]; izoh: string }[];
}

const guruhli = guruh as Modul[];
/** O'qituvchi va sinf rahbarida guruh ulash moduli birinchi: qolganlari undan keyin ochiladi */
export const MODULLAR: Record<CourseRole, Modul[]> = { oquvchi, oqituvchi: [...guruhli, ...oqituvchi], sinf_rahbari: [...guruhli, ...sinfRahbari], rahbariyat };

/** Javoblar tartibi: har odamda har xil, lekin sahifa yangilansa o'zgarmaydi */
export function aralash<T>(xs: T[], matn: (x: T) => string, kalit: string): T[] {
  const h = (x: T) => createHash("sha1").update(`${kalit}|${matn(x)}`).digest("hex");
  return [...xs].sort((a, b) => (h(a) < h(b) ? -1 : 1));
}

export const mashqlar = (m: Modul): Savol[] => [...m.oqitish, ...m.keys.bosqichlar];

/** Savolning o'quvchiga ko'rinadigan qismi: to'g'ri javob va izohlar yuborilmaydi */
export const yopiq = (s: Savol, kalit: string) => (
  { id: s.id, savol: s.savol, variantlar: aralash(s.variantlar, (v) => v.matn, kalit + s.id).map((v) => v.matn) }
);

/** Hamma sertifikatdan oldin olinadigan modul (guruh ulash), bo'lmasa undefined */
export const majburiyModul = (rol: CourseRole): Modul | undefined => MODULLAR[rol].find((m) => m.amal);
