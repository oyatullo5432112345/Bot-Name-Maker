// Savolni tahlil qilish: harflar bir xil shaklga keltiriladi, so'zlar mavzular namunasi bilan solishtiriladi. Tashqi xizmatga hech narsa yuborilmaydi.
import type { Til } from "../../lib/til.js";
import { BILIM, RAHMAT, SALOM, TOPILMADI, XAVFLI, XAVF_SOZLARI, type Kim, type Mavzu } from "./bilim.js";

const KIRILL: Record<string, string> = {
  а: "a", б: "b", в: "v", г: "g", д: "d", е: "e", ё: "yo", ж: "j", з: "z", и: "i", й: "y", к: "k", л: "l", м: "m", н: "n", о: "o", п: "p", р: "r", с: "s", т: "t",
  у: "u", ф: "f", х: "h", ц: "ts", ч: "ch", ш: "sh", щ: "sh", ъ: "", ы: "i", ь: "", э: "e", ю: "yu", я: "ya", ў: "o", қ: "q", ғ: "g", ҳ: "h",
};
/** "Yo'q", "yoʻq", "yöq", "йўқ" — hammasi "yoq" */
export function soddalashtir(matn: string): string {
  return matn.toLowerCase().replace(/[а-яёўқғҳ]/g, (h) => KIRILL[h] ?? h).normalize("NFD").replace(/\p{M}/gu, "").replace(/ı/g, "i")
    .replace(/['ʻʼ‘’`´"]/g, "").replace(/x/g, "h").replace(/([a-z])\1{2,}/g, "$1").replace(/[^a-z0-9]+/g, " ").trim();
}

/** Bitta harf farqi (almashgan, tushib qolgan yoki ortiqcha) */
function bittaFarq(a: string, b: string): boolean {
  if (a === b) return true;
  if (Math.abs(a.length - b.length) > 1) return false;
  let i = 0;
  while (i < a.length && a[i] === b[i]) i++;
  const [x, y] = [a.slice(i), b.slice(i)];
  return x.slice(1) === y.slice(1) || x.slice(1) === y || x === y.slice(1);
}
function mos(soz: string, ildiz: string): boolean {
  if (ildiz[0] === "=") return soz === ildiz.slice(1);
  if (soz.startsWith(ildiz)) return true;
  // Uzun so'zda bitta xato harf kechiriladi: "parool", "davmat". Birinchi harfi to'g'ri bo'lishi shart
  return ildiz.length >= 6 && soz[0] === ildiz[0] && [-1, 0, 1].some((f) => bittaFarq(soz.slice(0, ildiz.length + f), ildiz));
}

interface Namuna { mavzu: Mavzu; qismlar: string[][] }
const NAMUNALAR: Namuna[] = BILIM.flatMap((mavzu) => mavzu.savol.map((s) => ({ mavzu, qismlar: s.split(" ").map((q) => q.split("|")) })));

export const kimligi = (rol: string): Kim => rol === "student" ? "o" : rol === "teacher" ? "u" : ["sinf_rahbari", "boshlangich_oqituvchi"].includes(rol) ? "s"
  : ["admin", "director", "zam_direktor", "zavuch", "mudir", "tuman_rahbari"].includes(rol) ? "r" : rol === "guest" ? "m" : "u";

/** Eng ko'p so'zi mos kelgan mavzu. Uzun gapda bitta so'zga qarab javob berilmaydi */
export function mavzuTop(matn: string, kim: Kim): Mavzu | null {
  const sozlar = soddalashtir(matn).split(" ").filter(Boolean);
  let eng: Mavzu | null = null, ball = sozlar.length > 12 ? 1 : 0;
  for (const { mavzu, qismlar } of NAMUNALAR) {
    if (qismlar.length <= ball || !mavzu.kim.includes(kim)) continue;
    // Har qismga alohida so'z kerak: "id ... id" bitta so'z bilan ikkala qismni yopmaydi
    const band = new Set<number>();
    const hammasi = qismlar.every((q) => { const i = sozlar.findIndex((s, n) => !band.has(n) && q.some((ild) => mos(s, ild))); return i >= 0 && !!band.add(i); });
    if (hammasi) { eng = mavzu; ball = qismlar.length; }
  }
  return eng;
}

const ruscha = (m: string) => /[а-яё]/i.test(m) && !/[ўқғҳ]/i.test(m) && (/[ыщ]/i.test(m) || /(^|[^а-яё])(я|не|нет|как|где|что|мой|моя|мои|мне|у|почему|когда|можно|пароль|привет|здравствуйте|спасибо|оценк|урок|школ)/i.test(m));
const SALOMLAR = /^(assalomu? ?)?(aleykum|alaykum|alaykom|salom|assalom|salomlar|privet|zdravstvuyte|qale|qalesan|qalaysiz|yahshimisiz|nima gap|salom nima gap)( .{0,12})?$/;
const RAHMATLAR = /^(katta |bolshoe )?(rahmat|raxmat|spasibo|tushunarli|tushundim|ok|okey|hop|hop boladi|boldi|mayli|ponyatno)( katta| sizga)?$/;
const xavf = XAVF_SOZLARI.split("|").map((s) => s.split(" "));

export interface Topildi { mavzu: string; matn: string; til: Til; yol?: string; /** Tayyor javob emas, darrov admin ko'rishi kerak */ xavfli?: boolean }
export function savolgaJavob(savol: string, rol: string, sinfTili: Til = "uz"): Topildi {
  const til: Til = ruscha(savol) ? "ru" : /[a-z]/i.test(savol) && !/[а-я]/i.test(savol) && sinfTili !== "ru" ? "uz" : sinfTili;
  const t = soddalashtir(savol), sozlar = t.split(" ");
  if (xavf.some((q) => q.every((ild) => sozlar.some((s) => s.startsWith(ild))))) return { mavzu: "xavfli", matn: XAVFLI[til], til, xavfli: true };
  if (RAHMATLAR.test(t)) return { mavzu: "rahmat", matn: RAHMAT[til], til };
  if (SALOMLAR.test(t)) return { mavzu: "salom", matn: SALOM[til], til };
  const m = mavzuTop(savol, kimligi(rol));
  return m ? { mavzu: m.id, matn: m[til], til, ...(m.yol && rol !== "guest" ? { yol: m.yol } : {}) } : { mavzu: "topilmadi", matn: TOPILMADI[til], til };
}

export const mavzuYoli = (id: string): string | undefined => BILIM.find((m) => m.id === id)?.yol;
