// O'zbek lotin → kirill transliteratsiyasi (kurs matnlari uchun).
// Eslatma: taxminiy qoida. Maxsus so'zlarda yozuvni qo'lda tekshiring.

const DIGRAPHS: Record<string, string> = {
  "o'": "ў",
  "g'": "ғ",
  sh: "ш",
  ch: "ч",
  ng: "нг",
  yo: "ё",
  yu: "ю",
  ya: "я",
  ye: "е",
};

const SINGLE: Record<string, string> = {
  a: "а", b: "б", c: "к", d: "д", e: "е", f: "ф", g: "г", h: "ҳ", i: "и",
  j: "ж", k: "к", l: "л", m: "м", n: "н", o: "о", p: "п", q: "қ", r: "р",
  s: "с", t: "т", u: "у", v: "в", w: "в", x: "х", y: "й", z: "з",
};

function capitalize(s: string): string {
  return s.charAt(0).toUpperCase() + s.slice(1);
}

export function toCyrillic(input: string): string {
  // Turli apostrof belgilarini bir xil ko'rinishga keltiramiz
  const s = input.replace(/[’ʻ`‘]/g, "'");
  let out = "";
  let i = 0;
  while (i < s.length) {
    // Atamalar lotincha qoladi
    const atama = /^(Face ID|ID)(?![A-Z])/.exec(s.slice(i, i + 8))?.[0];
    if (atama) {
      out += atama;
      i += atama.length;
      continue;
    }
    // So'z boshidagi "e" → э (elon → элон)
    if (/e/i.test(s.charAt(i)) && !/[a-zA-Z']/.test(s.charAt(i - 1))) {
      out += s.charAt(i) === "E" ? "Э" : "э";
      i++;
      continue;
    }
    // Tutuq belgisi: ma'lumot → маълумот
    if (s.charAt(i) === "'" && /[a-zA-Z]/.test(s.charAt(i - 1))) {
      out += "ъ";
      i++;
      continue;
    }
    // "yo'" uch harfli birikma: йў (masalan, yo'q → йўқ)
    if (s.slice(i, i + 3).toLowerCase() === "yo'") {
      const upper = s.charAt(i) === "Y";
      out += upper ? "Йў" : "йў";
      i += 3;
      continue;
    }
    const two = s.slice(i, i + 2);
    const d = DIGRAPHS[two.toLowerCase()];
    if (d && two.length === 2 && /[a-zA-Z']/.test(two)) {
      const upper = /[A-Z]/.test(two.charAt(0));
      out += upper ? capitalize(d) : d;
      i += 2;
      continue;
    }
    const ch = s.charAt(i);
    const lo = ch.toLowerCase();
    const m = SINGLE[lo];
    if (m) {
      out += ch !== lo ? m.toUpperCase() : m;
    } else {
      out += ch;
    }
    i++;
  }
  return out;
}
