// O'zbek lotin alifbosi: eski yozuvni yangi (Ç, Ş, Ö, Ğ) ko'rinishga o'tkazish.
// Ma'lumot bazasiga yozilmaydi — faqat chiqish (Excel, hisobot) uchun ishlatiladi.
const RULES: [RegExp, string][] = [
  [/ch/g, "Ç"], [/Ch/g, "Ç"], [/CH/g, "Ç"],
  [/sh/g, "Ş"], [/Sh/g, "Ş"], [/SH/g, "Ş"],
  [/o['ʻ’`]/g, "Ö"], [/O['ʻ’`]/g, "Ö"],
  [/g['ʻ’`]/g, "Ğ"], [/G['ʻ’`]/g, "Ğ"],
];

/** Eski yozuvni yangi alifboga o'tkazadi. "Ch"→"Ç", "Sh"→"Ş", "O'"→"Ö", "G'"→"Ğ". */
export function toNewUzbekAlphabet(text: string | null | undefined): string {
  let out = String(text ?? "");
  for (const [re, to] of RULES) out = out.replace(re, to);
  return out;
}
