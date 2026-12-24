// Maktab smenalari: nechta va qachon boshlanib, qachon tugaydi (maktab sozlamasidan).
import { useQuery } from "@tanstack/react-query";
import { api } from "@/lib/face";

export interface Shift { start: string; end: string | null }
export interface SchoolShifts { two: boolean; first: Shift; second: Shift | null }

export const useSchoolShifts = () => useQuery<SchoolShifts>({
  queryKey: ["maktab-smena"],
  queryFn: () => api<SchoolShifts>("/maktab-smena"),
  staleTime: 5 * 60_000,
});

/** "13:00 – 18:00"; tugashi belgilanmagan bo'lsa "13:00 dan" */
export const shiftTime = (s: Shift) => (s.end ? `${s.start} – ${s.end}` : `${s.start} dan`);

export const shiftOf = (s: SchoolShifts | undefined, n: number): Shift | null | undefined => (n === 2 ? s?.second : s?.first);
