// Vaqtinchalik sinov: server soliq saytidagi chek sahifasini ocha oladimi. Natija faqat jurnalga yoziladi.
import { logger } from "./logger.js";

const CHEKLAR = {
  namuna: "https://ofd.soliq.uz/check?t=UZ170703100597&r=2421&c=20230104121801&s=514343190161",
  yoq: "https://ofd.soliq.uz/check?t=UZ170703100597&r=2422&c=20230104121802&s=514343190162",
};

export async function soliqSinovi(): Promise<void> {
  for (const [nom, url] of Object.entries(CHEKLAR)) {
    try {
      const r = await fetch(url, { signal: AbortSignal.timeout(15_000), redirect: "manual" });
      const html = await r.text();
      const matn = html.replace(/<(script|style)[\s\S]*?<\/\1>/gi, " ").replace(/<[^>]+>/g, " ").replace(/\s+/g, " ").trim();
      logger.info({ nom, status: r.status, uzunlik: html.length, matn: matn.slice(0, 1500) }, "Soliq sinovi");
    } catch (err) { logger.info({ nom, xato: String((err as Error).cause ?? err) }, "Soliq sinovi"); }
  }
}
