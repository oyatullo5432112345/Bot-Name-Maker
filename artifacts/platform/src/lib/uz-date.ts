// Sanalar YYYY-MM-DD ko'rinishida, doim Toshkent vaqti bo'yicha — qurilma soat mintaqasiga bog'liq emas.
export const uzToday = () => new Date().toLocaleDateString("en-CA", { timeZone: "Asia/Tashkent" });

export const addDays = (date: string, days: number) =>
  new Date(Date.parse(date) + days * 86_400_000).toISOString().slice(0, 10);

const MONTHS = ["yanvar", "fevral", "mart", "aprel", "may", "iyun", "iyul", "avgust", "sentabr", "oktabr", "noyabr", "dekabr"];
const WEEKDAYS = ["yakshanba", "dushanba", "seshanba", "chorshanba", "payshanba", "juma", "shanba"];

export const uzWeekday = (date: string) => WEEKDAYS[new Date(date).getUTCDay()];

/** "24-dekabr, payshanba". Brauzerlarning ko'pida o'zbekcha oy nomlari yo'q ("M12"), shuning uchun o'zimizniki. */
export function uzDayText(date = uzToday()): string {
  const d = new Date(date);
  return `${d.getUTCDate()}-${MONTHS[d.getUTCMonth()]}, ${uzWeekday(date)}`;
}

/** "2026-yil 20-dekabr"; sana bo'lmasa "—" */
export function uzSana(iso: string | null): string {
  if (!iso) return "—";
  const d = new Date(iso);
  return `${d.getFullYear()}-yil ${d.getDate()}-${MONTHS[d.getMonth()]}`;
}

/** "24-dekabr" */
export function uzKun(iso: string): string {
  const d = new Date(iso);
  return `${d.getDate()}-${MONTHS[d.getMonth()]}`;
}

/** "25-dekabr 14:20", Toshkent vaqti */
export function uzVaqt(iso: string): string {
  const t = new Date(Date.parse(iso) + 5 * 3_600_000);
  return `${t.getUTCDate()}-${MONTHS[t.getUTCMonth()]} ${t.toISOString().slice(11, 16)}`;
}
