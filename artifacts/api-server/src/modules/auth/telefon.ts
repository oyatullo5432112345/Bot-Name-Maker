// O'quvchi va xodimning telefon raqamlari (migrations/066). Ikkita alohida raqam bo'lishi mumkin:
//   telefon_ozi: ro'yxatdan o'tishda o'zi yozgan, telefon_tg: Telegram tasdiqlagan raqam.
// users.phone_number (maktab kiritgan, ko'pincha ota-onaniki) bularga aralashtirilmaydi: ota-onani tanish shunga tayanadi.
import { query } from "../../lib/db.js";
import { logger } from "../../lib/logger.js";
import { telefonMatni, telefonRaqami } from "../tuman/rahbarlar.js";

export const telefonTayyor: Promise<unknown> = query(`
ALTER TABLE users ADD COLUMN IF NOT EXISTS telefon_ozi TEXT NOT NULL DEFAULT '', ADD COLUMN IF NOT EXISTS telefon_tg TEXT NOT NULL DEFAULT '';
ALTER TABLE staff ADD COLUMN IF NOT EXISTS telefon_ozi TEXT NOT NULL DEFAULT '', ADD COLUMN IF NOT EXISTS telefon_tg TEXT NOT NULL DEFAULT '';
`).catch((err: unknown) => logger.error({ err }, "telefon ustunlarini qo'shib bo'lmadi"));

export const TELEFON_XATO = "Telefon raqamingizni to'liq yozing. Masalan: 90 123 45 67";
export { telefonRaqami };

/** `tg` bo'sh bo'lsa, ilgari saqlangan Telegram raqami qoladi */
export async function telefonSaqla(jadval: "users" | "staff", id: string, ozi: string, tg: string | null): Promise<void> {
  await telefonTayyor;
  await query(`UPDATE ${jadval} SET telefon_ozi = $2, telefon_tg = COALESCE($3, telefon_tg) WHERE id::text = $1`, [id, ozi, tg]);
}

/** Odam botda o'z kontaktini ulashdi. Hisobi ulanmagan bo'lsa false */
export async function telegramRaqami(tgId: number, raqam: string): Promise<boolean> {
  const tel = telefonRaqami(raqam);
  if (!tel) return false;
  await telefonTayyor;
  const r = await query(`WITH u AS (UPDATE users SET telefon_tg = $2 WHERE telegram_id = $1 RETURNING 1), s AS (UPDATE staff SET telefon_tg = $2 WHERE telegram_id = $1 RETURNING 1)
                         SELECT 1 FROM u UNION ALL SELECT 1 FROM s`, [tgId, tel]);
  return r.length > 0;
}

const oxiri = (t: string): string => t.replace(/\D/g, "").slice(-9);
/** Ko'rsatish uchun: bir xil raqam ikki marta chiqmaydi */
export function telefonlar(maktab: string, ozi: string, tg: string): { nom: "Telefon" | "Telegram raqami"; raqam: string }[] {
  const bor = new Set<string>(), l: { nom: "Telefon" | "Telegram raqami"; raqam: string }[] = [];
  for (const [nom, t] of [["Telefon", ozi && telefonMatni(ozi)], ["Telefon", maktab], ["Telegram raqami", tg && telefonMatni(tg)]] as const) {
    if (oxiri(t).length < 9 || bor.has(oxiri(t))) continue;
    bor.add(oxiri(t)); l.push({ nom, raqam: t });
  }
  return l;
}
