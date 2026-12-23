// Sabab matnini bir xil ko'rinishga keltiradi: "kasl", "KASAL", " kasal " -> "Kasal".
// Ma'lum sinonimlar birlashtiriladi, qolganlari faqat bosh harf va bo'shliq bo'yicha tozalanadi.
const REASON_SYNONYMS: Record<string, string> = {
  kasal: "Kasal", kasl: "Kasal", kasallik: "Kasal", xasta: "Kasal", "kasal bo'lib": "Kasal",
  sababli: "Sababli", "oilaviy": "Oilaviy sabab",
};
export function normalizeReason(raw: string | null | undefined): string {
  const cleaned = String(raw ?? "").replace(/\s+/g, " ").trim();
  if (!cleaned) return "";
  const key = cleaned.toLowerCase().replace(/[`‘’]/g, "'");
  if (REASON_SYNONYMS[key]) return REASON_SYNONYMS[key]!;
  return cleaned.charAt(0).toUpperCase() + cleaned.slice(1).toLowerCase();
}
