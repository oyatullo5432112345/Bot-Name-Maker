// Familya, ism va otasining ismi: hamma joyda bir xil yozuv ("Odiljonova Mohlaroy Tursunboy qizi").
const KIRILL: Record<string, string> = {
  а: "a", б: "b", в: "v", г: "g", д: "d", е: "e", ё: "yo", ж: "j", з: "z", и: "i", й: "y", к: "k", л: "l", м: "m", н: "n",
  о: "o", п: "p", р: "r", с: "s", т: "t", у: "u", ф: "f", х: "x", ҳ: "h", ц: "s", ч: "ch", ш: "sh", щ: "sh", ъ: "'", ы: "i", ь: "",
  э: "e", ю: "yu", я: "ya", ў: "o'", қ: "q", ғ: "g'",
  // Turkcha klaviaturadan yozilgani
  ö: "o'", ğ: "g'", ş: "sh", ç: "ch", ı: "i", ü: "u",
};
const UNLI = /[аеёиоуэюяўыъь]/;

/** Kirill va turkcha harflarni o'zbek lotiniga o'giradi. "е" so'z boshida va unlidan keyin "ye" bo'ladi */
export function lotin(s: string): string {
  const h = [...s];
  return h.map((c, i) => {
    const k = c.toLowerCase();
    const l = KIRILL[k];
    if (l === undefined) return c;
    const oldin = (h[i - 1] ?? " ").toLowerCase();
    const x = k === "е" && (!/\p{L}/u.test(oldin) || UNLI.test(oldin)) ? "ye" : l;
    return c === k ? x : x.toUpperCase();
  }).join("");
}

const OGLI = /^(?:o'?g'?li|u'?g'?li|og'?il|o'?gli|o'li)$/, QIZI = /^(?:qizi+|kizi|gizi|qiz)$/;

/** Bitta tartibdagi ism: lotincha, bosh harflar katta, bir xil tutuq belgisi, oxirida o'g'li yoki qizi */
export function ismTozala(xom: unknown): string {
  const sozlar = lotin(String(xom ?? "").normalize("NFC")).toLowerCase().replace(/[`´ʻʼ‘’′"]/g, "'").replace(/'+/g, "'")
    .replace(/[^\p{L}' -]/gu, " ").replace(/\s*-\s*/g, "-").replace(/([og])\s+'/g, "$1'").trim().replace(/ o'\s+(g'?li)$/, " o'$1").split(/\s+/).map((x) => x.replace(/^'|'$/g, "")).filter(Boolean);
  return sozlar.map((x, i) => {
    if (i >= 2 && i === sozlar.length - 1) {
      if (OGLI.test(x)) return "o'g'li";
      if (QIZI.test(x)) return "qizi";
    }
    return x.replace(/(^|-)(\p{L})/gu, (_, a: string, b: string) => a + b.toUpperCase());
  }).join(" ");
}

/** Bir odamning turli yozuvini solishtirish kaliti: x va h, tutuq belgisi, "ye", o'g'li va qizi farq qilmaydi */
export function ismKaliti(ism: string): string[] {
  return ismTozala(ism).toLowerCase().replace(/ (o'g'li|qizi)$/, "").replace(/'/g, "").replace(/kh/g, "h").replace(/x/g, "h").replace(/y(?=e)/g, "").replace(/dj/g, "j").split(" ");
}

/** Kaliti ham mos kelmaganda: "Mo'sinova" va "Mosinova", "Ma'murov" va "Mammurov" bitta. Familya va ism, qolgani farq qilmaydi */
export function ismOzagi(ism: string): string {
  return ismKaliti(ism).slice(0, 2).join(" ").replace(/u/g, "o").replace(/y/g, "").replace(/(\p{L})\1+/gu, "$1");
}
