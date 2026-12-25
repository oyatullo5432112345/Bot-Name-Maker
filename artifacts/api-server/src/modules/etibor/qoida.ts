// Kimga e'tibor kerak: faqat hisob-kitob, bazaga murojaat yo'q. Chegaralar shu yerda o'zgartiriladi.
export type Kun = "keldi" | "kech" | "sababli" | "sababsiz";
export interface Baho { fan: string; baho: number; yangi: boolean }
export interface Xulosa { daraja: "qizil" | "sariq"; sabablar: string[] }

const ENG_KAM_KUN = 5; // bundan kam kunda xulosa chiqarilmaydi
const vergul = (n: number) => n.toFixed(1).replace(".", ",");
const ortacha = (b: Baho[]) => b.reduce((s, x) => s + x.baho, 0) / b.length;

/** kunlar: Face ID ishlagan dars kunlari, eng yangisi birinchi. baholar: yangi = oxirgi 30 kun, qolgani undan oldingi 60 kun */
export function xulosa(kunlar: Kun[], baholar: Baho[]): Xulosa | null {
  const sabablar: { matn: string; jiddiy: boolean }[] = [];
  const n = kunlar.length;
  if (n >= ENG_KAM_KUN) {
    const sababsiz = kunlar.filter((k) => k === "sababsiz").length, kech = kunlar.filter((k) => k === "kech").length;
    const birinchi = kunlar.findIndex((k) => k !== "sababsiz"), ketma = birinchi === -1 ? n : birinchi;
    if (ketma >= 3) sabablar.push({ matn: ketma === n ? `Oxirgi ${n} dars kunida kelmadi` : `Ketma-ket ${ketma} kun sababsiz kelmadi`, jiddiy: true });
    // Ketma-ket kunlardan tashqari yana kelmagan bo'lsa yoki ketma-ket bo'lmasa, umumiy soni aytiladi
    if ((ketma < 3 || sababsiz > ketma) && sababsiz >= 3 && sababsiz / n >= 0.25) sabablar.push({ matn: `Oxirgi ${n} dars kunidan ${sababsiz} tasida sababsiz kelmadi`, jiddiy: sababsiz >= 5 || sababsiz / n >= 0.4 });
    if (kech >= 4 && kech / n >= 0.3) sabablar.push({ matn: `Oxirgi ${n} dars kunidan ${kech} tasida kech qoldi`, jiddiy: false });
  }
  const yangi = baholar.filter((b) => b.yangi), eski = baholar.filter((b) => !b.yangi);
  if (yangi.length >= 3 && eski.length >= 3) {
    const y = ortacha(yangi), e = ortacha(eski);
    if (e - y >= 0.7) sabablar.push({ matn: `O'rtacha bahosi ${vergul(e)} dan ${vergul(y)} ga tushdi`, jiddiy: e - y >= 1.2 || y < 3 });
  }
  for (const fan of new Set(yangi.map((b) => b.fan))) {
    const f = yangi.filter((b) => b.fan === fan);
    if (f.length >= 3 && ortacha(f) < 2.8) sabablar.push({ matn: `${fan}: o'rtacha bahosi ${vergul(ortacha(f))}`, jiddiy: false });
  }
  if (!sabablar.length) return null;
  return { daraja: sabablar.length >= 2 || sabablar.some((s) => s.jiddiy) ? "qizil" : "sariq", sabablar: sabablar.map((s) => s.matn) };
}
