// Dars ovozi. Navbat: slaydning tayyor ovoz fayli, qurilmadagi o'zbekcha ovoz, turkcha ovoz (talaffuzi yaqin), ovozsiz subtitr.
// Boshqa ovoz xizmati ulansa, u slaydga `audio` manzilini beradi: pleyerni o'zgartirish kerak emas.
import { useEffect, useState } from "react";

export const gaplarga = (matn: string): string[] => matn.match(/[^.!?]+[.!?]*/g)?.map((s) => s.trim()).filter(Boolean) ?? [matn];

/** Gapni ovozsiz o'qishga ketadigan vaqt, ms */
export const oqishVaqti = (gap: string, tezlik: number) => (900 + gap.length * 65) / tezlik;

const sintez = () => (typeof window === "undefined" ? undefined : window.speechSynthesis);

function ovozTop(): SpeechSynthesisVoice | null {
  const hammasi = sintez()?.getVoices() ?? [];
  return hammasi.find((v) => /^uz/i.test(v.lang)) ?? hammasi.find((v) => /^tr/i.test(v.lang)) ?? null;
}

export function useOvoz(): SpeechSynthesisVoice | null {
  const [ovoz, setOvoz] = useState(ovozTop);
  useEffect(() => {
    const s = sintez();
    const yangila = () => setOvoz(ovozTop());
    yangila();
    s?.addEventListener?.("voiceschanged", yangila);
    return () => s?.removeEventListener?.("voiceschanged", yangila);
  }, []);
  return ovoz;
}

/** O'zbekcha matnni turkcha ovoz to'g'ri o'qiydigan qilib yozadi */
const turkcha = (s: string) => s.toLowerCase().replace(/o['‘ʻ’]/g, "ö").replace(/g['‘ʻ’]/g, "ğ").replace(/sh/g, "ş").replace(/ch/g, "ç")
  .replace(/j/g, "c").replace(/q/g, "k").replace(/x/g, "h").replace(/['‘ʻ’]/g, "");

/** Bitta gapni o'qiydi. Tugaganda yoki ovoz ishlamay qolsa `tugadi` bir marta chaqiriladi. To'xtatish funksiyasini qaytaradi */
export function gapOqi(gap: string, o: { ovoz: SpeechSynthesisVoice | null; ovozsiz: boolean; tezlik: number }, tugadi: () => void): () => void {
  let tirik = true;
  let taymer = 0;
  const yakun = () => { if (!tirik) return; tirik = false; clearTimeout(taymer); tugadi(); };
  const vaqt = oqishVaqti(gap, o.tezlik);
  const s = sintez();
  if (!s || !o.ovoz || o.ovozsiz) taymer = window.setTimeout(yakun, vaqt);
  else {
    const u = new SpeechSynthesisUtterance(/^tr/i.test(o.ovoz.lang) ? turkcha(gap) : gap);
    u.voice = o.ovoz; u.lang = o.ovoz.lang; u.rate = 0.95 * o.tezlik;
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
