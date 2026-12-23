// O'zbek lotin alifbosi: eski yozuvni yangi (Ç, Ş, Ö, Ğ) ko'rinishga o'tkazish.
// Ma'lumot bazasiga yozilmaydi — faqat chiqish (Excel, hisobot) uchun ishlatiladi.
const RULES: [RegExp, string][] = [
  [/Ch/g, "Ç"], [/CH/g, "Ç"], [/ch/g, "ç"],
  [/Sh/g, "Ş"], [/SH/g, "Ş"], [/sh/g, "ş"],
  [/O['ʻ’`]/g, "Ö"], [/o['ʻ’`]/g, "ö"],
  [/G['ʻ’`]/g, "Ğ"], [/g['ʻ’`]/g, "ğ"],
];

/** Eski yozuvni yangi alifboga o'tkazadi. "Ch"→"Ç", "Sh"→"Ş", "O'"→"Ö", "G'"→"Ğ". */
export function toNewUzbekAlphabet(text: string | null | undefined): string {
  let out = String(text ?? "");
  for (const [re, to] of RULES) out = out.replace(re, to);
  return out;
}
