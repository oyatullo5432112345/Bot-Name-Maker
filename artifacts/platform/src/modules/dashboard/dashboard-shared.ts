// Bosh sahifa qismlari uchun umumiy
export const API_BASE = import.meta.env.BASE_URL.replace(/\/$/, "") + "/api";
const getToken = () => localStorage.getItem("talim_auth_token");
export const authHeaders = (): HeadersInit => {
  const t = getToken();
  return t ? { Authorization: `Bearer ${t}` } : {};
};

export const DAY_NAMES: Record<number, string> = {
  1: "Dushanba", 2: "Seshanba", 3: "Chorshanba",
  4: "Payshanba", 5: "Juma", 6: "Shanba",
};

export interface TimetableEntry {
  id: string;
  day_of_week: number;
  period: number;
  subject: string;
  period_time: string;
  smena: number;
  teacher_name: string | null;
  class_name?: string | null;
}

export interface TeacherSubjectEntry {
  id: string;
  subject: string;
  class_id: string;
  class_name?: string | null;
}
