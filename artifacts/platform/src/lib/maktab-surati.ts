// Maktab binosining haqiqiy surati. Yangi maktab surati kelsa: foto/maktab-<id>.webp (960x520) va foto/maktab-<id>-lavha.webp (560x350) qo'yib, raqamini shu yerga qo'shing.
import { tokendagiMaktab } from "./view-school";

const SURATLI = new Set([3]);
const A = `${import.meta.env.BASE_URL}imagine/`;

/** Kirish sahifasidagi lavha uchun; surat bo'lmasa null */
export const lavhaSurati = (id: number): string | null => (SURATLI.has(id) ? `${A}foto/maktab-${id}-lavha.webp` : null);

/** Bosh sahifa uchun kirgan odamning maktabi: surati bo'lmasa maktab stikeri */
export function maktabimSurati(): { src: string; stiker: boolean } {
  const id = tokendagiMaktab() ?? 3; // Barcha maktablarni ko'rayotgan adminga 3-maktab
  return SURATLI.has(id) ? { src: `${A}foto/maktab-${id}.webp`, stiker: false } : { src: `${A}stiker-maktab.webp`, stiker: true };
}
