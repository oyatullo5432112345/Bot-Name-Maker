// Sanalar YYYY-MM-DD ko'rinishida, doim Toshkent vaqti bo'yicha — qurilma soat mintaqasiga bog'liq emas.
export const uzToday = () => new Date().toLocaleDateString("en-CA", { timeZone: "Asia/Tashkent" });

export const addDays = (date: string, days: number) =>
  new Date(Date.parse(date) + days * 86_400_000).toISOString().slice(0, 10);

const MONTHS = ["yanvar", "fevral", "mart", "aprel", "may", "iyun", "iyul", "avgust", "sentabr", "oktabr", "noyabr", "dekabr"];
const WEEKDAYS = ["yakshanba", "dushanba", "seshanba", "chorshanba", "payshanba", "juma", "shanba"];

/** "24-dekabr, payshanba". Brauzerlarning ko'pida o'zbekcha oy nomlari yo'q ("M12"), shuning uchun o'zimizniki. */
export function uzDayText(date = uzToday()): string {
  const d = new Date(date);
  return `${d.getUTCDate()}-${MONTHS[d.getUTCMonth()]}, ${WEEKDAYS[d.getUTCDay()]}`;
}
