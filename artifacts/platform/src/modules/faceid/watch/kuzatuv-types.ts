import { useQuery } from "@tanstack/react-query";
import { api } from "@/lib/face";

export interface Kamera { id: string; nom: string; ptz: boolean; ulangan: boolean; /** Face ID qurilmasi: ro'yxatdagi belgisi (null — hali yozilmagan) */ faceid?: { qurilma: string | null } }
interface FaceId { id: string; qurilma: string | null; nom: string; tur: string; ptz: boolean; ulangan: boolean }
/** kameralar null: maktabga kamera dasturi hali o'rnatilmagan */
export interface MaktabKamera { id: number; nom: string; nomlash: boolean; faceid: FaceId[]; kameralar: Kamera[] | null }

/** "meniki" — direktorning o'z maktabi */
/** Face ID qurilmalari birinchi turadi, keyin kuzatuv kameralari */
export const hammaOynalar = (m: MaktabKamera | undefined): Kamera[] => [
  ...(m?.faceid ?? []).map((f, i, l) => ({ id: f.id, ptz: false, ulangan: f.ulangan, faceid: { qurilma: f.qurilma }, nom: f.nom || `Face ID${l.length > 1 ? ` ${i + 1}` : ""}${f.tur ? ` (${f.tur})` : ""}` })),
  ...(m?.kameralar ?? []),
];

export const useKameralar = (maktab: string, har = 10_000) => useQuery<MaktabKamera>({
  queryKey: ["kuzatuv-kameralar", maktab],
  queryFn: () => api(`/kuzatuv/kameralar${maktab === "meniki" ? "" : `?maktab=${encodeURIComponent(maktab)}`}`),
  refetchInterval: (q) => (maktab !== "meniki" || q.state.data?.kameralar ? har : false), retry: false,
});
