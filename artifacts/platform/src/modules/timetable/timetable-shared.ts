// Dars jadvali sahifalari uchun umumiy: kunlar, fan ranglari, turlar
export const DAYS = [
  { id: 1, name: "Dushanba" },
  { id: 2, name: "Seshanba" },
  { id: 3, name: "Chorshanba" },
  { id: 4, name: "Payshanba" },
  { id: 5, name: "Juma" },
  { id: 6, name: "Shanba" },
];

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
