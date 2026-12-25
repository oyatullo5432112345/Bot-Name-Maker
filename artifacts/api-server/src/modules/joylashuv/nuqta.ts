// Xaritadagi nuqta: masofa va Google/Yandex xarita havolasidan koordinata olish.
import { logger } from "../../lib/logger.js";

export interface Nuqta { lat: number; lng: number }

/** O'zbekiston chegarasi: boshqa davlat yoki almashib qolgan koordinata yozilmasin */
export const ichida = ({ lat, lng }: Nuqta) => lat >= 37 && lat <= 45.7 && lng >= 55.9 && lng <= 73.3;
const nuqta = (a: string, b: string): Nuqta | null => {
  const [x, y] = [Number(a), Number(b)];
  // Yandex uzunlikni, Google kenglikni oldin yozadi. O'zbekistonda ikkalasi hech qachon aralashmaydi
  return [{ lat: x, lng: y }, { lat: y, lng: x }].find(ichida) ?? null;
};

/** Ikki nuqta orasi, metr */
export function masofa(a: Nuqta, b: Nuqta): number {
  const r = Math.PI / 180, dy = (b.lat - a.lat) * r, dx = (b.lng - a.lng) * r;
  const h = Math.sin(dy / 2) ** 2 + Math.cos(a.lat * r) * Math.cos(b.lat * r) * Math.sin(dx / 2) ** 2;
  return Math.round(2 * 6_371_000 * Math.asin(Math.sqrt(h)));
}

const S = "(-?\\d{1,3}\\.\\d{2,})";
// Aniq belgilangan joy ekran markazidan oldin qaraladi
const NAMUNALAR = [
  new RegExp(`!3d${S}!4d${S}`), new RegExp(`(?:whatshere\\[point\\]|poi\\[point\\]|[?&](?:pt|q|query|destination|daddr|rtext))=(?:loc:|~)?${S},\\s*\\+?${S}`),
  new RegExp(`[?&]markers=(?:[^&]*\\|)?${S},${S}`), new RegExp(`[?&](?:ll|center|sll)=${S},${S}`), new RegExp(`@${S},${S}`), new RegExp(`^\\s*(?:geo:)?${S}[,;\\s]+${S}(?![\\d.])`),
];
export function matndanNuqta(matn: string): Nuqta | null {
  let t = matn;
  try { t = decodeURIComponent(matn); } catch { /* foiz belgisi buzuq bo'lsa o'zi qoladi */ }
  for (const n of NAMUNALAR) { const m = n.exec(t), p = m && nuqta(m[1]!, m[2]!); if (p) return p; }
  return null;
}

// Faqat xarita saytlari ochiladi: server begona manzilga so'rov yubormasin
const XARITA = /^(maps\.app\.goo\.gl|goo\.gl|(www\.|maps\.)?google\.(com|co\.uz|ru)|(www\.|maps\.)?yandex\.(uz|ru|com|kz))$/;
const havola = (s: string): URL | null => { try { const u = new URL(s); return u.protocol === "https:" && !u.port && XARITA.test(u.hostname) ? u : null; } catch { return null; } };

/** Matn: koordinata, to'liq yoki qisqa havola. Topilmasa null */
export async function havoladanNuqta(matn: string): Promise<Nuqta | null> {
  const oddiy = matndanNuqta(matn);
  if (oddiy) return oddiy;
  let u = havola(/https?:\/\/\S+/.exec(matn)?.[0].replace(/^http:/, "https:") ?? "");
  try {
    for (let i = 0; u && i < 5; i++) {
      const r = await fetch(u, { redirect: "manual", signal: AbortSignal.timeout(6000), headers: { "User-Agent": "Mozilla/5.0", "Accept-Language": "uz,ru;q=0.8" } });
      const keyin = r.headers.get("location");
      if (keyin) {
        void r.body?.cancel();
        const yangi: string = new URL(keyin, u).href;
        const p = matndanNuqta(yangi);
        if (p) return p;
        u = havola(yangi);
        continue;
      }
      // Sahifada koordinata rasm manzilida (staticmap) yoki o'zining havolasida turadi
      const html = (await r.text()).slice(0, 1_500_000).replaceAll("&amp;", "&").replaceAll("\\u0026", "&");
      for (const m of html.matchAll(/https:[^"'\s<>]*(?:staticmap|[?&]ll=|static-maps)[^"'\s<>]*/g)) { const p = matndanNuqta(m[0]); if (p) return p; }
      return null;
    }
  } catch (err) { logger.warn({ err }, "Xarita havolasi ochilmadi"); }
  return null;
}
