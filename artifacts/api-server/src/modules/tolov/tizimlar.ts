// Ulangan to'lov tizimlari. Kalitlar faqat server sozlamasida; karta raqami bizga hech qachon kelmaydi, to'lov Payme sahifasida bo'ladi.
import { siteUrl } from "../../lib/site-url.js";
import type { Buyurtma } from "./hisob.js";

const env = (nom: string) => (process.env[nom] ?? "").trim();
export const PAYME = {
  kassa: env("PAYME_MERCHANT_ID"), kalit: env("PAYME_KEY"),
  sahifa: (env("PAYME_CHECKOUT") || "https://checkout.paycom.uz").replace(/\/+$/, ""),
  // Soliq cheki uchun: xizmatning IKPU kodi va qadoq kodi (tasnif.soliq.uz)
  ikpu: env("PAYME_IKPU"), qadoq: env("PAYME_PACKAGE_CODE"), qqs: Number(env("PAYME_VAT") || 0),
};

export interface Tizim { id: "payme"; nom: string }
export const tizimlar = (): Tizim[] => (PAYME.kassa && PAYME.kalit ? [{ id: "payme", nom: "Payme" }] : []);

export function tolovManzili(_id: Tizim["id"], b: Buyurtma, qayt: "/tolov" | "/ota-ona"): string {
  const m = (til: string) => `m=${PAYME.kassa};ac.order_id=${b.id};a=${b.summa * 100}${til};c=${siteUrl()}${qayt}?b=${b.id}`;
  const kod = (til: string) => Buffer.from(m(til)).toString("base64");
  // Manzildagi "?" ayrim joyda base64'da "/" bo'lib chiqadi va havolani buzadi. Til belgisi tushsa, joyi siljiydi.
  const k = kod(";l=uz");
  return `${PAYME.sahifa}/${k.includes("/") ? kod("") : k}`;
}
