// Tez-tez so'raladigan savollar: bot o'zi javob beradi. Shubhali bo'lsa javob bermaydi — savol odamga boradi.
interface Faq { id: string; match: RegExp[]; answer: string }

const FAQS: Faq[] = [
  {
    id: "id",
    match: [/\bid\b.*(yo'q|bilma|qayerdan|qanday ol|unut|berilma|topolma)/, /(qayerdan|qanday).*\bid\b/],
    answer: "ID ni maktabingiz beradi. O'quvchi sinf rahbaridan, xodim maktab ma'muriyatidan so'raydi.",
  },
  {
    id: "parol",
    match: [/parol.*(unut|esimda yo'q|esdan|ishlama|xato|noto'g'ri|tikla|yangila)/, /unut.*parol/],
    answer: "Parolni maktabingiz yangilab beradi. O'quvchi sinf rahbariga, xodim maktab ma'muriyatiga murojaat qiladi.",
  },
  {
    id: "ulash",
    match: [/(telegram|bot).*\bula(sh|n|y|b)/, /\bula(sh|n|y).*(telegram|bot)/],
    answer: "1. Botga /start yuboring\n2. \"Boshlash\" tugmasini bosing\n3. Saytga ID bilan kiring\n4. So'ralganda Telegramni ulang",
  },
  {
    id: "baho",
    match: [/baho.*(ko'rinma|chiqma|kelma|noto'g'ri|xato)/],
    answer: "Bahoni fan o'qituvchisi qo'yadi. U hali qo'ymagan yoki xato qo'ygan bo'lishi mumkin, avval undan so'rang.",
  },
  {
    id: "davomat",
    match: [/davomat.*(noto'g'ri|xato|yanglish)/, /(darsda edim|kelgan edim|keldim).*(kelma|yo'q)/],
    answer: "Davomatni sinf rahbaringiz to'g'rilaydi. Unga sanasini ayting.",
  },
];

const normalize = (text: string): string => text.toLowerCase().replace(/[ʻʼ‘’`´]/g, "'").replace(/\s+/g, " ");

/** Uzun xabarda odatda bir nechta gap bo'ladi — unga tayyor javob bermaymiz */
export function findFaq(text: string): Faq | null {
  if (text.length > 150) return null;
  const t = normalize(text);
  return FAQS.find((f) => f.match.some((re) => re.test(t))) ?? null;
}
