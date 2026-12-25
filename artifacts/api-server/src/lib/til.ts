// Rus sinflar: keldi-ketdi xabarlari ruscha, rasmiy xabarlar tepada ruscha, pastda o'zbekcha.
import { query, queryOne } from "./db.js";
import { logger } from "./logger.js";

export type Til = "uz" | "ru";

// migrations/050_sinf_tili.sql bilan bir xil. announcements boshqa joyda yaratiladi, shuning uchun alohida
const qosh = (sql: string) => query(sql).then(() => undefined).catch((err) => logger.error({ err }, "sinf tili ustunini qo'shishda xato"));
export const tilTayyor = Promise.all([
  qosh("ALTER TABLE classes ADD COLUMN IF NOT EXISTS til TEXT"),
  qosh("ALTER TABLE IF EXISTS announcements ADD COLUMN IF NOT EXISTS title_ru TEXT, ADD COLUMN IF NOT EXISTS content_ru TEXT"),
]);

/** Ikki matndan keragini tanlaydi: const L = tilda(til); L("Keldi", "Пришли") */
export const tilda = (til: Til) => (uz: string, ru: string): string => (til === "ru" ? ru : uz);

/** Rus sinfga avval ruscha, keyin o'zbekcha; boshqalarga faqat o'zbekcha. Sig'sa bitta xabarda */
export function ikkiTilda(til: Til, yasa: (til: Til) => string[]): string[] {
  const uz = yasa("uz");
  if (til !== "ru") return uz;
  const ru = yasa("ru");
  return ru.length === 1 && uz.length === 1 && ru[0]!.length + uz[0]!.length < 3900 ? [`${ru[0]}\n\n➖➖➖\n\n${uz[0]}`] : [...ru, ...uz];
}

/** O'quvchining sinfi qaysi tilda */
export async function oquvchiTili(login: string): Promise<Til> {
  await tilTayyor;
  const r = await queryOne<{ til: Til }>("SELECT c.til FROM users u JOIN classes c ON c.name = u.class_name AND c.maktab_id = u.maktab_id WHERE u.login = $1", [login]);
  return r?.til === "ru" ? "ru" : "uz";
}

export async function sinfTili(classId: string): Promise<Til> {
  await tilTayyor;
  return (await queryOne<{ til: Til }>("SELECT til FROM classes WHERE id::text = $1", [classId]))?.til === "ru" ? "ru" : "uz";
}
