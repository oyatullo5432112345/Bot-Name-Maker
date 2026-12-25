// Maktab binosining surati. Tuman admini platformadan yuklaydi (modules/admin/surat-oynasi.tsx), 3-maktabning dastlabki surati esa saytning o'zida.
import { useQuery } from "@tanstack/react-query";
import { API_BASE, api } from "./face";
import { tokendagiMaktab } from "./view-school";

export interface Lavha { id: number; nom: string; direktor: string; tatil: boolean; keldi: number; jami: number; rasm: string | null }

export const LAVHA_KALIT = ["maktab-lavhalari"];
const RASM = `${import.meta.env.BASE_URL}imagine/`;
const TAYYOR: Record<number, string> = { 3: `${RASM}foto/maktab-3` };

export const useLavhalar = () => useQuery<Lavha[]>({ queryKey: LAVHA_KALIT, queryFn: () => api("/maktablar/lavha"), refetchInterval: 5 * 60_000 });

/** Yuklangan surat, bo'lmasa saytdagi tayyori, u ham bo'lmasa null. `lavha`: kirish sahifasidagi tor karta uchun kesilgani */
export function maktabSurati(id: number, versiya?: string | null, lavha = false): string | null {
  if (versiya) return `${API_BASE}/maktablar/${id}/rasm?v=${versiya}`;
  const t = TAYYOR[id];
  return t ? `${t}${lavha ? "-lavha" : ""}.webp` : null;
}

/** Bosh sahifa uchun kirgan odamning maktabi: surati bo'lmasa maktab stikeri. Ro'yxat kelguncha null */
export function useMaktabimSurati(): { src: string; stiker: boolean } | null {
  const { data, isPending } = useLavhalar();
  const id = tokendagiMaktab() ?? 3; // Barcha maktablarni ko'rayotgan adminga 3-maktab
  if (isPending) return null;
  const surat = maktabSurati(id, data?.find((m) => m.id === id)?.rasm);
  return surat ? { src: surat, stiker: false } : { src: `${RASM}stiker-maktab.webp`, stiker: true };
}
