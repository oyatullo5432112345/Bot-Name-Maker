// Dars ovozi va uning sozlamalari. Odatda slaydning tayyor ovoz fayli ishlaydi (ayol yoki erkak).
// Telefon ovozi tanlansa yoki fayl ochilmasa qurilma o'zi o'qiydi, unda ham mos ovoz bo'lmasa subtitr qoladi.
import { useEffect, useState } from "react";

export const gaplarga = (matn: string): string[] => matn.match(/[^.!?]+[.!?]*/g)?.map((s) => s.trim()).filter(Boolean) ?? [matn];

/** Gapni ovozsiz o'qishga ketadigan vaqt, ms */
export const oqishVaqti = (gap: string, tezlik: number) => (900 + gap.length * 65) / tezlik;

const sintez = () => (typeof window === "undefined" ? undefined : window.speechSynthesis);

/** O'zbekcha matnni o'qiy oladigan ovozlar: avval o'zbekcha, keyin talaffuzi yaqin turkcha va ozarbayjoncha */
const mosOvozlar = () => {
  const hammasi = sintez()?.getVoices() ?? [];
  return [/^uz/i, /^tr/i, /^az/i].flatMap((til) => hammasi.filter((v) => til.test(v.lang)));
};

export function useTelefonOvozlari(): SpeechSynthesisVoice[] {
  const [ovozlar, setOvozlar] = useState(mosOvozlar);
  useEffect(() => {
    const s = sintez();
    const yangila = () => setOvozlar(mosOvozlar());
    yangila();
    s?.addEventListener?.("voiceschanged", yangila);
    return () => s?.removeEventListener?.("voiceschanged", yangila);
  }, []);
  return ovozlar;
}

export interface OvozSozlama {
  /** Tayyor ovozlar yoki telefonning o'z ovozi */
  kim: "ayol" | "erkak" | "telefon";
  /** Telefon ovozining manzili; bo'sh bo'lsa birinchi mosi */
  telefon: string;
  tezlik: number;
  /** 0 dan 1 gacha */
  balandlik: number;
  /** Faqat telefon ovozi uchun: past yoki ingichka */
  ton: number;
  kattaMatn: boolean;
}
export const TEZLIK = [0.75, 1, 1.25, 1.5];
const KALIT = "talim_kurs_ovoz";
const BOSH: OvozSozlama = { kim: "ayol", telefon: "", tezlik: 1, balandlik: 1, ton: 1, kattaMatn: false };

export function useOvozSozlama() {
  const [s, setS] = useState<OvozSozlama>(() => {
    try { return { ...BOSH, ...(JSON.parse(localStorage.getItem(KALIT) ?? "{}") as Partial<OvozSozlama>) }; } catch { return BOSH; }
  });
  const ozgartir = (y: Partial<OvozSozlama>) => {
    const yangi = { ...s, ...y };
    setS(yangi);
    try { localStorage.setItem(KALIT, JSON.stringify(yangi)); } catch { /* saqlab bo'lmasa ham ishlayveradi */ }
  };
  return [s, ozgartir] as const;
}

/** O'zbekcha matnni turkcha ovoz to'g'ri o'qiydigan qilib yozadi */
const turkcha = (s: string) => s.toLowerCase().replace(/o['‘ʻ’]/g, "ö").replace(/g['‘ʻ’]/g, "ğ").replace(/sh/g, "ş").replace(/ch/g, "ç")
  .replace(/j/g, "c").replace(/q/g, "k").replace(/x/g, "h").replace(/['‘ʻ’]/g, "");

/** Bitta gapni o'qiydi. Tugaganda yoki ovoz ishlamay qolsa `tugadi` bir marta chaqiriladi. To'xtatish funksiyasini qaytaradi */
export function gapOqi(gap: string, o: { ovoz: SpeechSynthesisVoice | null; ovozsiz: boolean; tezlik: number; balandlik: number; ton: number }, tugadi: () => void): () => void {
  let tirik = true;
  let taymer = 0;
  const yakun = () => { if (!tirik) return; tirik = false; clearTimeout(taymer); tugadi(); };
  const vaqt = oqishVaqti(gap, o.tezlik);
  const s = sintez();
  if (!s || !o.ovoz || o.ovozsiz) taymer = window.setTimeout(yakun, vaqt);
  else {
    const u = new SpeechSynthesisUtterance(/^(tr|az)/i.test(o.ovoz.lang) ? turkcha(gap) : gap);
    u.voice = o.ovoz; u.lang = o.ovoz.lang; u.rate = 0.95 * o.tezlik; u.volume = o.balandlik; u.pitch = o.ton;
    u.onend = yakun;
    // Xatoda subtitrni o'qishga vaqt qoladi
    u.onerror = () => { if (tirik) { clearTimeout(taymer); taymer = window.setTimeout(yakun, vaqt); } };
    // Ba'zi telefonlar tugaganini aytmaydi: dars qotib qolmasin
    taymer = window.setTimeout(yakun, vaqt * 2.5 + 3000);
    s.cancel();
    s.speak(u);
  }
  return () => { if (!tirik) return; tirik = false; clearTimeout(taymer); s?.cancel(); };
}
