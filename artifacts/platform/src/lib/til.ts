// Ilova tili: shu qurilmada saqlanadi. Ruschasi lib/ru/ da.
const KALIT = "talim_til";
export type Til = "uz" | "ru";

/** Hali tanlanmagan bo'lsa null */
export const tanlanganTil = (): Til | null => { try { const t = localStorage.getItem(KALIT); return t === "ru" || t === "uz" ? t : null; } catch { return null; } };
export const ruscha = () => tanlanganTil() === "ru";

export function tilniTanla(til: Til) {
  const eski = ruscha();
  try { localStorage.setItem(KALIT, til); } catch { return; }
  if (eski !== (til === "ru")) location.reload();
}
