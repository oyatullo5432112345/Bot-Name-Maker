// Dars jadvali sahifalari uchun umumiy: kunlar, fan ranglari, turlar
export const DAYS = [
  { id: 1, name: "Dushanba" },
  { id: 2, name: "Seshanba" },
  { id: 3, name: "Chorshanba" },
  { id: 4, name: "Payshanba" },
  { id: 5, name: "Juma" },
  { id: 6, name: "Shanba" },
];

// Fan bo'yicha rang — dars kartalarida chap chiziq uchun
const SUBJECT_COLORS: Record<string, string> = {
  "Matematika": "from-blue-500 to-indigo-500",
  "Ona tili": "from-rose-500 to-pink-500",
  "Adabiyot": "from-fuchsia-500 to-purple-500",
  "Ingliz tili": "from-cyan-500 to-teal-500",
  "Rus tili": "from-sky-500 to-blue-500",
  "Fizika": "from-violet-500 to-indigo-500",
  "Kimyo": "from-emerald-500 to-green-500",
  "Biologiya": "from-lime-500 to-emerald-500",
  "Geografiya": "from-amber-500 to-orange-500",
  "Tarix": "from-yellow-500 to-amber-500",
  "Informatika": "from-slate-500 to-gray-500",
  "Chizmachilik": "from-stone-500 to-neutral-500",
  "Jismoniy tarbiya": "from-red-500 to-rose-500",
  "Musiqa": "from-pink-500 to-rose-500",
  "Texnologiya": "from-teal-500 to-cyan-500",
};
export function subjectColor(subject: string): string {
  return SUBJECT_COLORS[subject] ?? "from-primary to-primary/70";
}

export interface TimetableEntry {
  id: string;
  class_id: string;
  day_of_week: number;
  period: number;
  subject: string;
  teacher_id: string | null;
  teacher_name: string | null;
  class_name: string | null;
  day_name: string;
  period_time: string;
  /** Ikki smenali maktabda 1 yoki 2, bir smenalida 0 */
  smena: number;
}

export interface StaffItem {
  id: string;
  full_name: string;
  role: string;
  can_teach?: boolean;
}

export interface TeacherSubjectItem {
  id: string;
  teacher_id: string;
  class_id: string;
  subject: string;
  class_name: string | null;
}
