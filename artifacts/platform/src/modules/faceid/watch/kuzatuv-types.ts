import { useQuery } from "@tanstack/react-query";
import { api } from "@/lib/face";

export interface Kamera { id: string; nom: string; ptz: boolean; ulangan: boolean }
/** kameralar null: maktabga kamera dasturi hali o'rnatilmagan */
export interface MaktabKamera { id: number; nom: string; nomlash: boolean; kameralar: Kamera[] | null }

/** "meniki" — direktorning o'z maktabi */
export const useKameralar = (maktab: string, har = 10_000) => useQuery<MaktabKamera>({
  queryKey: ["kuzatuv-kameralar", maktab],
  queryFn: () => api(`/kuzatuv/kameralar${maktab === "meniki" ? "" : `?maktab=${encodeURIComponent(maktab)}`}`),
  refetchInterval: (q) => (q.state.data?.kameralar ? har : false), retry: false,
});
