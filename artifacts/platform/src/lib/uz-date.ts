// Sanalar YYYY-MM-DD ko'rinishida, doim Toshkent vaqti bo'yicha — qurilma soat mintaqasiga bog'liq emas.
export const uzToday = () => new Date().toLocaleDateString("en-CA", { timeZone: "Asia/Tashkent" });

export const addDays = (date: string, days: number) =>
  new Date(Date.parse(date) + days * 86_400_000).toISOString().slice(0, 10);
